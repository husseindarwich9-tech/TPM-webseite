// Cloudflare Pages Function: POST /api/anfrage
// Nimmt eine Anfrage aus dem Anfrage-Assistenten an (JSON, Fotos als JPEG-data:-URL), prüft sie und verschickt sie
// samt Fotos per SMTP über das one.com-Postfach an ballout@tpm-bau.de. Kein n8n, kein weiterer Dienst.
//
// Antwort {"ok": true} (Status 200) gibt es erst, wenn der Mailserver die Nachricht angenommen hat (SMTP 250 nach
// dem Ende der Nachricht). Erst dann zeigt die Website „Anfrage gesendet“. Jede andere Antwort ist ein Fehler.
//
// Zugangsdaten ausschließlich als Cloudflare-Secrets des Pages-Projekts (nie im Code, nie im Repository):
//   SMTP_BENUTZER  = ballout@tpm-bau.de   (Anmeldename bei one.com = vollständige E-Mail-Adresse)
//   SMTP_PASSWORT  = Passwort des Postfachs
// Absender und Empfänger sind fest. Reply-To ist die geprüfte E-Mail-Adresse des Kunden.
// GET /api/anfrage zeigt nur, ob der Zugang hinterlegt ist (ohne Werte).
// Details und Einrichtung: docs/ANFRAGE-VERSAND.md

export const ABSENDER = 'ballout@tpm-bau.de';
export const EMPFAENGER = 'ballout@tpm-bau.de';
const SMTP_HOST = 'send.one.com';
const SMTP_PORT = 465; // SMTPS: TLS ab dem ersten Byte
const MAX_RUMPF = 12 * 1024 * 1024; // Zeichen (6 Fotos à max. 1600 px als JPEG liegen deutlich darunter)
const MAX_FOTOS = 6;
const MAX_FOTO_BYTES = 4 * 1024 * 1024;
const MIN_SEKUNDEN = 5;
const FRIST_MS = 25000; // unter den 30 s, nach denen der Assistent selbst abbricht

// Schutz vor automatisiertem Massenversand, ohne weiteren Dienst und ohne gespeicherte Daten: Je Cloudflare-Instanz
// höchstens MAX_JE_IP gültige Anfragen je IP-Adresse und MAX_GESAMT insgesamt in FENSTER_MS. Gezählt wird nur im
// Arbeitsspeicher; nach Ablauf des Zeitfensters ist alles vergessen. Grenze: Verteilte Angriffe über viele Adressen
// und Instanzen hält das nicht vollständig auf (dafür wäre eine Cloudflare-Ratenbegrenzung bzw. Turnstile nötig).
const FENSTER_MS = 10 * 60 * 1000;
const MAX_JE_IP = 5;
const MAX_GESAMT = 30;
const zeitenJeIp = new Map();
let zeitenGesamt = [];
export function begrenzungErlaubt(ip, jetzt = Date.now()) {
  const grenze = jetzt - FENSTER_MS;
  zeitenGesamt = zeitenGesamt.filter((t) => t > grenze);
  for (const [k, z] of zeitenJeIp) {
    const frisch = z.filter((t) => t > grenze);
    if (frisch.length) zeitenJeIp.set(k, frisch);
    else zeitenJeIp.delete(k);
  }
  const eigene = zeitenJeIp.get(ip) || [];
  if (eigene.length >= MAX_JE_IP || zeitenGesamt.length >= MAX_GESAMT) return false;
  eigene.push(jetzt);
  zeitenJeIp.set(ip, eigene);
  zeitenGesamt.push(jetzt);
  return true;
}

const LEISTUNG = /^[a-z0-9-]{1,60}$/;
const EMAIL = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'POST') {
    const { connect } = await import('cloudflare:sockets');
    return verarbeite(request, env, connect);
  }
  if (request.method === 'GET' || request.method === 'HEAD') {
    return antwort(200, { versand: env.SMTP_BENUTZER && env.SMTP_PASSWORT ? 'Zugang hinterlegt' : 'Zugang fehlt', empfaenger: EMPFAENGER });
  }
  return antwort(405, { ok: false, fehler: 'Methode nicht erlaubt' }, { Allow: 'GET, POST' });
}

/**
 * Prüft die Anfrage und versendet sie. `connect` ist die Socket-Funktion der Laufzeit (cloudflare:sockets).
 * `optionen` nur für automatische Tests (anderer Server, ohne TLS, kürzere Frist); in der Function nie gesetzt.
 */
export async function verarbeite(request, env, connect, optionen = {}) {
  // Nur Aufrufe von der eigenen Website (gleiche Herkunft); die Vorschau-Einzeldatei („null“) fällt auf E-Mail zurück
  const herkunft = request.headers.get('Origin');
  if (!herkunft || herkunft !== new URL(request.url).origin) return antwort(403, { ok: false, fehler: 'Herkunft nicht erlaubt' });
  if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json'))
    return antwort(415, { ok: false, fehler: 'JSON erwartet' });
  if (Number(request.headers.get('Content-Length') || 0) > MAX_RUMPF) return antwort(413, { ok: false, fehler: 'Anfrage zu groß' });

  const text = await request.text();
  if (text.length > MAX_RUMPF) return antwort(413, { ok: false, fehler: 'Anfrage zu groß' });
  let roh;
  try {
    roh = JSON.parse(text);
  } catch {
    return antwort(400, { ok: false, fehler: 'Ungültige Daten' });
  }
  const geprueft = pruefe(roh);
  if (geprueft.fehler) return antwort(400, { ok: false, fehler: geprueft.fehler });

  const benutzer = (env.SMTP_BENUTZER || '').trim();
  const passwort = env.SMTP_PASSWORT || '';
  if (!benutzer || !passwort) {
    console.error('Anfrage-Versand: Zugang fehlt (Secrets SMTP_BENUTZER / SMTP_PASSWORT)');
    return antwort(503, { ok: false, fehler: 'Versand nicht eingerichtet' });
  }

  if (optionen.begrenzung !== false && !begrenzungErlaubt(request.headers.get('CF-Connecting-IP') || 'unbekannt')) {
    console.error('Anfrage-Versand: Begrenzung erreicht (zu viele Anfragen in 10 Minuten)');
    return antwort(429, { ok: false, fehler: 'Zu viele Anfragen, bitte später erneut versuchen' }, { 'Retry-After': '600' });
  }

  const nachricht = baueNachricht(geprueft.daten);
  const server = {
    host: optionen.host || SMTP_HOST,
    port: optionen.port || SMTP_PORT,
    tls: optionen.ohneTls ? 'off' : 'on',
    frist: optionen.frist || FRIST_MS,
  };
  try {
    await sendeSmtp(connect, server, { benutzer, passwort }, nachricht);
  } catch (e) {
    // Nur Schritt und Code protokollieren, keine Kunden- oder Zugangsdaten
    console.error(`Anfrage-Versand fehlgeschlagen: ${e && e.schritt ? e.schritt + ' ' : ''}${e && e.code ? e.code : e && e.message}`);
    const zeit = e && e.zeitueberschreitung;
    return antwort(zeit ? 504 : 502, { ok: false, fehler: zeit ? 'Mailserver antwortet nicht' : 'Mailserver hat die Nachricht nicht angenommen' });
  }
  return antwort(200, { ok: true });
}

function antwort(status, daten, kopf = {}) {
  return new Response(JSON.stringify(daten), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...kopf },
  });
}

/* ── Prüfung ───────────────────────────────────────────────────────────────────────────────── */

// Text ohne Steuerzeichen (Zeilenumbrüche nur, wo erlaubt), gekürzt
function sauber(wert, max, mehrzeilig = false) {
  if (wert === undefined || wert === null) return '';
  if (typeof wert !== 'string' && typeof wert !== 'number') return null;
  let s = String(wert).replace(/\r\n?/g, '\n');
  s = mehrzeilig ? s.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '') : s.replace(/[\u0000-\u001F\u007F]/g, ' ');
  s = s.trim();
  return s.length > max ? null : s;
}

export function pruefe(d) {
  const f = (fehler) => ({ fehler });
  if (!d || typeof d !== 'object' || d.typ !== 'anfrage') return f('Ungültige Daten');
  if (!['privat', 'gewerbe'].includes(d.kundentyp)) return f('Kundentyp fehlt');
  if (!Array.isArray(d.leistungen) || d.leistungen.length < 1 || d.leistungen.length > 20) return f('Leistung fehlt');
  const leistungen = [];
  for (const l of d.leistungen) {
    if (!l || !LEISTUNG.test(String(l.slug || ''))) return f('Ungültige Leistung');
    const label = sauber(l.label, 80);
    if (!label) return f('Ungültige Leistung');
    leistungen.push(label);
  }
  const det = d.details || {};
  const beschreibung = sauber(det.beschreibung, 5000, true);
  if (!beschreibung || beschreibung.length < 15) return f('Beschreibung fehlt');
  const plz = sauber(det.plz, 5);
  if (!plz || !/^\d{5}$/.test(plz)) return f('Postleitzahl ungültig');
  const ort = sauber(det.ort, 120);
  const objektart = sauber(det.objektart, 80);
  if (ort === null || objektart === null) return f('Ungültige Angaben');
  const flaeche = det.flaeche === null || det.flaeche === undefined || det.flaeche === '' ? null : Number(det.flaeche);
  if (flaeche !== null && !(Number.isFinite(flaeche) && flaeche >= 1 && flaeche <= 100000)) return f('Fläche ungültig');
  if (!['akut', 'zeitnah', 'flexibel'].includes(det.dringlichkeit)) return f('Dringlichkeit fehlt');

  const t = d.termin || {};
  const wunschtermin = t.wunschtermin ? sauber(t.wunschtermin, 10) : '';
  if (wunschtermin === null || (wunschtermin && !/^\d{4}-\d{2}-\d{2}$/.test(wunschtermin))) return f('Wunschtermin ungültig');
  const zeitfenster = ['vormittags', 'nachmittags', 'egal'].includes(t.zeitfenster) ? t.zeitfenster : 'egal';

  const k = d.kontakt || {};
  const name = sauber(k.name, 120);
  if (!name || name.length < 2) return f('Name fehlt');
  const firma = sauber(k.firma, 160);
  if (firma === null) return f('Firma ungültig');
  if (d.kundentyp === 'gewerbe' && !firma) return f('Firma fehlt');
  const email = typeof k.email === 'string' ? k.email.trim() : '';
  if (email.length > 160 || !EMAIL.test(email)) return f('E-Mail-Adresse ungültig');
  const telefon = sauber(k.telefon, 40);
  if (telefon === null) return f('Telefonnummer ungültig');
  const kontaktweg = ['email', 'telefon', 'egal'].includes(k.bevorzugterKontaktweg) ? k.bevorzugterKontaktweg : 'email';
  if (k.datenschutzZugestimmt !== true) return f('Einwilligung fehlt');

  const fotos = [];
  if (d.fotos !== undefined && !Array.isArray(d.fotos)) return f('Fotos ungültig');
  if ((d.fotos || []).length > MAX_FOTOS) return f('Zu viele Fotos');
  for (const [i, foto] of (d.fotos || []).entries()) {
    const url = foto && typeof foto.dataUrl === 'string' ? foto.dataUrl : '';
    const praefix = 'data:image/jpeg;base64,';
    if (!url.startsWith(praefix)) return f('Foto ungültig');
    const b64 = url.slice(praefix.length);
    // Nur Base64-Zeichen (insbesondere keine Zeilenumbrüche), Gleichheitszeichen nur am Ende
    if (b64.length % 4 !== 0 || /[^A-Za-z0-9+/=]/.test(b64) || /=[^=]/.test(b64.slice(-3))) return f('Foto ungültig');
    if ((b64.length * 3) / 4 > MAX_FOTO_BYTES) return f('Foto zu groß');
    // JPEG beginnt mit FF D8 FF → in Base64 „/9j/“
    if (!b64.startsWith('/9j/')) return f('Foto ist kein JPEG');
    const original = sauber(foto.name, 120) || `foto-${i + 1}.jpg`;
    fotos.push({ b64, original, datei: `foto-${i + 1}.jpg` });
  }

  const sekunden = Number(d.meta && d.meta.ausfuellzeitSekunden);
  if (!(sekunden >= MIN_SEKUNDEN)) return f('Ungültige Daten');
  const quelle = d.meta && typeof d.meta.quelle === 'string' ? sauber(d.meta.quelle, 300) || '' : '';

  return {
    daten: {
      kundentyp: d.kundentyp,
      leistungen,
      beschreibung,
      objektart,
      flaeche,
      plz,
      ort,
      dringlichkeit: det.dringlichkeit,
      wunschtermin,
      zeitfenster,
      flexibel: t.flexibel === true,
      name,
      firma,
      email,
      telefon,
      kontaktweg,
      fotos,
      quelle,
      sekunden: Math.round(sekunden),
    },
  };
}

/* ── Nachricht (MIME) ──────────────────────────────────────────────────────────────────────── */

const enc = new TextEncoder();
function base64Utf8(text) {
  const bytes = enc.encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
// Base64 in Zeilen zu 76 Zeichen, jede mit CRLF abgeschlossen
function umbrechen(b64) {
  const zeilen = [];
  for (let i = 0; i < b64.length; i += 76) zeilen.push(b64.slice(i, i + 76));
  return zeilen.join('\r\n') + '\r\n';
}
// Dasselbe für große Anhänge direkt als Bytes (Speicherblöcke kopieren statt Hunderttausender Strings): spart
// Rechenzeit, die bei Cloudflare pro Aufruf begrenzt ist. Der Inhalt ist geprüftes Base64 (ASCII, kein Punkt).
function umbrechenBytes(b64) {
  const ein = enc.encode(b64);
  const aus = new Uint8Array(ein.length + Math.ceil(ein.length / 76) * 2);
  let o = 0;
  for (let i = 0; i < ein.length; i += 76) {
    const stueck = ein.subarray(i, i + 76);
    aus.set(stueck, o);
    o += stueck.length;
    aus[o++] = 13;
    aus[o++] = 10;
  }
  return aus;
}
// Kopfzeilen-Text nach RFC 2047, falls nötig (keine Zeilenumbrüche möglich: alles ist vorher bereinigt)
const kopfText = (t) => (/^[\x20-\x7E]*$/.test(t) ? t : `=?UTF-8?B?${base64Utf8(t)}?=`);
const anzeigeName = (t) => (/^[A-Za-z0-9 .-]*$/.test(t) ? `"${t}"` : kopfText(t));

const DRINGLICHKEIT = { akut: 'Akut / Notfall', zeitnah: 'Zeitnah', flexibel: 'Flexibel' };
const ZEITFENSTER = { vormittags: 'Vormittags', nachmittags: 'Nachmittags', egal: 'Egal' };
const KONTAKTWEG = { email: 'E-Mail', telefon: 'Telefon', egal: 'Egal' };

export function baueNachricht(d, jetzt = new Date()) {
  const zeilen = [
    'Neue Anfrage über tpm-bau.de',
    '',
    `Kunde:          ${d.kundentyp === 'gewerbe' ? 'Gewerbe / Hausverwaltung' : 'Privat'}`,
    `Leistungen:     ${d.leistungen.join(', ')}`,
    '',
    'Vorhaben:',
    d.beschreibung,
    '',
    `Objekt:         ${[d.objektart, d.flaeche ? `${d.flaeche} m²` : ''].filter(Boolean).join(', ') || '–'}`,
    `Ort:            ${d.plz}${d.ort ? ' ' + d.ort : ''}`,
    `Dringlichkeit:  ${DRINGLICHKEIT[d.dringlichkeit]}`,
    `Wunschtermin:   ${d.wunschtermin ? d.wunschtermin.split('-').reverse().join('.') : 'kein bestimmter'}, ${ZEITFENSTER[d.zeitfenster]}${d.flexibel ? ', zeitlich flexibel' : ''}`,
    '',
    `Name:           ${d.name}`,
    d.firma ? `Firma:          ${d.firma}` : '',
    `E-Mail:         ${d.email}`,
    `Telefon:        ${d.telefon || '–'}`,
    `Kontakt per:    ${KONTAKTWEG[d.kontaktweg]}`,
    `Einwilligung:   Datenschutzhinweis zugestimmt`,
    '',
    d.fotos.length ? `Fotos (${d.fotos.length}, im Anhang): ${d.fotos.map((f) => `${f.datei} (${f.original})`).join(', ')}` : 'Fotos: keine',
    '',
    `Gesendet am ${jetzt.toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })} von ${d.quelle || 'tpm-bau.de'}`,
    'Antworten geht direkt an den Kunden (Reply-To).',
  ].filter((z, i, a) => z !== '' || a[i - 1] !== '');

  const grenze = `tpm-${crypto.randomUUID()}`;
  const betreff = `Anfrage: ${d.leistungen.join(', ')} – ${d.name} (${d.plz})`.slice(0, 160);
  const teile = [
    `From: ${anzeigeName('Website TPM Bau')} <${ABSENDER}>`,
    `To: <${EMPFAENGER}>`,
    `Reply-To: ${anzeigeName(d.name)} <${d.email}>`,
    `Subject: ${kopfText(betreff)}`,
    `Date: ${jetzt.toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${crypto.randomUUID()}@tpm-bau.de>`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${grenze}"`,
    '',
    `--${grenze}`,
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    umbrechen(base64Utf8(zeilen.join('\r\n'))),
  ];
  // Nachricht als Folge von Teilen: Text (Kopfzeilen, Textteil) und Bytes (Anhänge)
  const folge = [teile.join('\r\n')];
  for (const foto of d.fotos) {
    folge.push(
      [`--${grenze}`, `Content-Type: image/jpeg; name="${foto.datei}"`, `Content-Disposition: attachment; filename="${foto.datei}"`, 'Content-Transfer-Encoding: base64', '', ''].join('\r\n'),
      umbrechenBytes(foto.b64),
    );
  }
  folge.push(`--${grenze}--\r\n`);
  return { teile: folge, betreff };
}

/** Ganze Nachricht als Text (für Tests und Fehlersuche) */
export const alsText = (nachricht) => nachricht.teile.map((t) => (typeof t === 'string' ? t : new TextDecoder().decode(t))).join('');

/* ── SMTP ──────────────────────────────────────────────────────────────────────────────────── */

class SmtpFehler extends Error {
  constructor(schritt, code, text) {
    super(`${schritt}: ${code} ${text || ''}`.trim());
    this.schritt = schritt;
    this.code = code;
  }
}

export async function sendeSmtp(connect, server, zugang, nachricht) {
  const socket = connect({ hostname: server.host, port: server.port }, { secureTransport: server.tls, allowHalfOpen: false });
  const schreiber = socket.writable.getWriter();
  const leser = socket.readable.getReader();
  const dec = new TextDecoder();
  let puffer = '';
  let fristTimer;
  const frist = new Promise((_, nein) => {
    fristTimer = setTimeout(() => {
      const e = new SmtpFehler('Zeit', 'Zeitüberschreitung');
      e.zeitueberschreitung = true;
      nein(e);
    }, server.frist);
  });

  // Eine (ggf. mehrzeilige) Antwort lesen: „250-…“ … „250 …“
  async function lies() {
    for (;;) {
      const zeilen = puffer.split('\r\n');
      for (let i = 0; i < zeilen.length - 1; i++) {
        if (/^\d{3} /.test(zeilen[i]) || /^\d{3}$/.test(zeilen[i])) {
          const text = zeilen.slice(0, i + 1);
          puffer = zeilen.slice(i + 1).join('\r\n');
          return { code: Number(zeilen[i].slice(0, 3)), zeilen: text };
        }
      }
      const { value, done } = await leser.read();
      if (done) throw new SmtpFehler('Verbindung', 'getrennt');
      puffer += dec.decode(value, { stream: true });
    }
  }
  const schreib = (s) => schreiber.write(enc.encode(s));
  async function befehl(schritt, zeile, erwartet) {
    if (zeile !== null) await schreib(zeile + '\r\n');
    const a = await lies();
    if (!erwartet.includes(a.code)) throw new SmtpFehler(schritt, a.code);
    return a;
  }

  const ablauf = (async () => {
    await befehl('Begrüßung', null, [220]);
    const ehlo = await befehl('EHLO', 'EHLO tpm-bau.de', [250]);
    const auth = ehlo.zeilen.find((z) => /^250[- ]AUTH\b/i.test(z)) || '';
    if (/\bPLAIN\b/i.test(auth) || !/\bLOGIN\b/i.test(auth)) {
      await befehl('Anmeldung', `AUTH PLAIN ${base64Utf8(`\u0000${zugang.benutzer}\u0000${zugang.passwort}`)}`, [235]);
    } else {
      await befehl('Anmeldung', 'AUTH LOGIN', [334]);
      await befehl('Anmeldung', base64Utf8(zugang.benutzer), [334]);
      await befehl('Anmeldung', base64Utf8(zugang.passwort), [235]);
    }
    await befehl('Absender', `MAIL FROM:<${ABSENDER}>`, [250]);
    await befehl('Empfänger', `RCPT TO:<${EMPFAENGER}>`, [250, 251]);
    await befehl('DATA', 'DATA', [354]);
    // Nachricht in Stücken senden. Textteile: Zeilen, die mit „.“ beginnen, verdoppeln (Punkt-Maskierung); Anhänge
    // sind geprüftes Base64 und enthalten keinen Punkt.
    let zeilenAnfang = true;
    for (const teil of nachricht.teile) {
      if (typeof teil === 'string') {
        let t = teil.replace(/\r\n\./g, '\r\n..');
        if (zeilenAnfang && t.startsWith('.')) t = '.' + t;
        for (let i = 0; i < t.length; i += 65536) await schreib(t.slice(i, i + 65536));
        zeilenAnfang = t.endsWith('\r\n');
      } else {
        for (let i = 0; i < teil.length; i += 65536) await schreiber.write(teil.subarray(i, i + 65536));
        zeilenAnfang = true;
      }
    }
    // 250 hier = der Mailserver hat die Nachricht angenommen
    await befehl('Annahme', '.', [250]); // die Nachricht endet bereits mit CRLF
    try {
      await schreib('QUIT\r\n');
    } catch {}
  })();

  try {
    await Promise.race([ablauf, frist]);
  } finally {
    clearTimeout(fristTimer);
    ablauf.catch(() => {});
    try {
      leser.releaseLock();
      schreiber.releaseLock();
    } catch {}
    try {
      await socket.close();
    } catch {}
  }
}
