// Test des Anfrageversands über die Pages Function (functions/api/anfrage.js) ohne echtes Postfach:
// Ein lokaler Test-Mailserver spricht SMTP; die Socket-Schnittstelle der Cloudflare-Laufzeit (cloudflare:sockets)
// wird mit Node nachgebildet. Teil 1 prüft die Function direkt, Teil 2 den ganzen Weg im Browser (Formular →
// /api/anfrage → Mailserver) einschließlich „Anfrage gesendet erst nach Annahme durch den Mailserver“.
// Aufruf: npm run test:versand   (Teil 2 baut die Seite nach dist-versand-test/)
import net from 'node:net';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { Duplex } from 'node:stream';
import { execSync } from 'node:child_process';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { CHROME } from './chrome.mjs';
import { verarbeite, onRequest, begrenzungErlaubt } from '../functions/api/anfrage.js';

let ok = 0;
let fail = 0;
const check = (c, m) => {
  c ? ok++ : fail++;
  console.log(`  ${c ? '✓' : '✗'} ${m}`);
};

/* ── Test-Mailserver ─────────────────────────────────────────────────────────────────────── */
const SMTP_PORT = 2526;
let modus = 'ok'; // ok | anmeldung | ablehnen | stumm | nur-login
let verzoegerung = 0; // ms bis zur Annahme der Nachricht
let verbindungen = 0;
const post = [];
const smtp = net.createServer((s) => {
  verbindungen++;
  const sitzung = { befehle: [], auth: null, von: null, an: [], daten: null, angenommenUm: null };
  let puffer = '';
  let imData = false;
  let loginSchritt = 0;
  const sag = (z) => s.write(z + '\r\n');
  if (modus !== 'stumm') sag('220 test.smtp ESMTP');
  s.on('data', (chunk) => {
    puffer += chunk.toString('latin1');
    for (;;) {
      if (imData) {
        const ende = puffer.indexOf('\r\n.\r\n');
        if (ende < 0) return;
        const roh = puffer.slice(0, ende + 2);
        puffer = puffer.slice(ende + 5);
        imData = false;
        sitzung.daten = Buffer.from(roh.replace(/(^|\r\n)\.\./g, '$1.'), 'latin1').toString('utf8');
        if (modus === 'ablehnen') {
          sag('550 5.7.1 Nachricht abgelehnt');
          continue;
        }
        setTimeout(() => {
          sitzung.angenommenUm = Date.now();
          post.push(sitzung);
          sag('250 2.0.0 Ok: queued');
        }, verzoegerung);
        continue;
      }
      const i = puffer.indexOf('\r\n');
      if (i < 0) return;
      const zeile = puffer.slice(0, i);
      puffer = puffer.slice(i + 2);
      sitzung.befehle.push(zeile.startsWith('AUTH') ? zeile.split(' ').slice(0, 2).join(' ') : zeile);
      if (loginSchritt === 1) {
        sitzung.auth = { benutzer: Buffer.from(zeile, 'base64').toString() };
        loginSchritt = 2;
        sag('334 UGFzc3dvcmQ6');
        continue;
      }
      if (loginSchritt === 2) {
        sitzung.auth.passwort = Buffer.from(zeile, 'base64').toString();
        loginSchritt = 0;
        sag(modus === 'anmeldung' ? '535 5.7.8 Authentication failed' : '235 2.7.0 Authentication successful');
        continue;
      }
      const cmd = zeile.split(' ')[0].toUpperCase();
      if (cmd === 'EHLO') {
        s.write('250-test.smtp\r\n250-SIZE 52428800\r\n' + (modus === 'nur-login' ? '250 AUTH LOGIN\r\n' : '250 AUTH PLAIN LOGIN\r\n'));
      } else if (cmd === 'AUTH' && /PLAIN/i.test(zeile)) {
        const [, benutzer, passwort] = Buffer.from(zeile.split(' ')[2], 'base64').toString().split('\u0000');
        sitzung.auth = { benutzer, passwort };
        sag(modus === 'anmeldung' ? '535 5.7.8 Authentication failed' : '235 2.7.0 Authentication successful');
      } else if (cmd === 'AUTH' && /LOGIN/i.test(zeile)) {
        loginSchritt = 1;
        sag('334 VXNlcm5hbWU6');
      } else if (cmd === 'MAIL') {
        sitzung.von = zeile;
        sag('250 2.1.0 Ok');
      } else if (cmd === 'RCPT') {
        sitzung.an.push(zeile);
        sag('250 2.1.5 Ok');
      } else if (cmd === 'DATA') {
        imData = true;
        sag('354 End data with <CR><LF>.<CR><LF>');
      } else if (cmd === 'QUIT') {
        sag('221 2.0.0 Bye');
        s.end();
      } else sag('502 5.5.2 Error');
    }
  });
  s.on('error', () => {});
});
await new Promise((r) => smtp.listen(SMTP_PORT, '127.0.0.1', r));

// cloudflare:sockets connect() mit Node nachgebildet (nur, was die Function nutzt)
function connect({ hostname, port }) {
  const sock = net.connect({ host: hostname, port });
  sock.on('error', () => {});
  const { readable, writable } = Duplex.toWeb(sock);
  return { readable, writable, close: async () => sock.destroy() };
}
// Begrenzung (Massenversand-Schutz) hier aus; sie wird in Abschnitt 4b eigens geprüft
const TEST = { host: '127.0.0.1', port: SMTP_PORT, ohneTls: true, frist: 4000, begrenzung: false };
const ENV = { SMTP_BENUTZER: 'ballout@tpm-bau.de', SMTP_PASSWORT: 'test-passwort' };

/* ── Testdaten ───────────────────────────────────────────────────────────────────────────── */
const jpg1 = await sharp({ create: { width: 64, height: 48, channels: 3, background: '#1a63b0' } }).jpeg().toBuffer();
const jpg2 = await sharp({ create: { width: 48, height: 64, channels: 3, background: '#6faad6' } }).jpeg().toBuffer();
const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#000' } }).png().toBuffer();
const dataUrl = (b, t = 'image/jpeg') => `data:${t};base64,${b.toString('base64')}`;
const anfrage = (aenderung = {}) => {
  const d = {
    typ: 'anfrage',
    version: 1,
    kundentyp: 'privat',
    leistungen: [{ slug: 'malerarbeiten', label: 'Malerarbeiten' }, { slug: 'kleinreparaturen', label: 'Kleinreparaturen' }],
    details: { beschreibung: 'Flur streichen, Tür nachstellen.\n.Zeile mit Punkt am Anfang\nÄußerst wichtig: Größe ß', objektart: 'Wohnung', flaeche: 45, plz: '10829', ort: 'Berlin-Schöneberg', dringlichkeit: 'zeitnah' },
    termin: { wunschtermin: '2026-12-15', zeitfenster: 'vormittags', flexibel: true },
    kontakt: { name: 'Jörg Müller', firma: '', email: 'joerg.mueller@example.org', telefon: '030 123 456 78', bevorzugterKontaktweg: 'telefon', datenschutzZugestimmt: true },
    fotos: [
      { name: 'Flur.jpg', type: 'image/jpeg', size: jpg1.length, width: 64, height: 48, dataUrl: dataUrl(jpg1) },
      { name: 'Tür.jpg', type: 'image/jpeg', size: jpg2.length, width: 48, height: 64, dataUrl: dataUrl(jpg2) },
    ],
    meta: { quelle: 'https://www.tpm-bau.de/anfrage/', sprache: 'de-DE', ausfuellzeitSekunden: 60 },
  };
  return typeof aenderung === 'function' ? (aenderung(d), d) : { ...d, ...aenderung };
};
const req = (body, kopf = {}) =>
  new Request('https://www.tpm-bau.de/api/anfrage', {
    method: 'POST',
    headers: { Origin: 'https://www.tpm-bau.de', 'Content-Type': 'application/json', ...kopf },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const senden = async (body, { env = ENV, kopf, opt = TEST } = {}) => {
  const res = await verarbeite(req(body, kopf), env, connect, opt);
  return { status: res.status, json: await res.json() };
};

// MIME-Nachricht zerlegen
const kopfWert = (mime, name) => (mime.match(new RegExp(`^${name}: (.*)$`, 'mi')) || [])[1];
// Kodierte Wörter (RFC 2047) entschlüsseln, Anführungszeichen um den Anzeigenamen weglassen
const dekodiere = (t) => (t || '').replace(/=\?UTF-8\?B\?([^?]+)\?=/g, (_, b) => Buffer.from(b, 'base64').toString('utf8')).replace(/^"([^"]*)" </, '$1 <');
const teile = (mime) => {
  const grenze = mime.match(/boundary="([^"]+)"/)[1];
  return mime.split(`--${grenze}`).slice(1, -1).map((t) => {
    const [kopf, ...rest] = t.replace(/^\r\n/, '').split('\r\n\r\n');
    return { kopf, inhalt: Buffer.from(rest.join('\r\n\r\n').replace(/\s+/g, ''), 'base64') };
  });
};

/* ── Teil 1: Function direkt ─────────────────────────────────────────────────────────────── */
console.log('\n1 · Versand über die Function (Test-Mailserver)');
{
  post.length = 0;
  const r = await senden(anfrage());
  check(r.status === 200 && r.json.ok === true, `Gültige Anfrage: Status ${r.status}, {"ok": true}`);
  const m = post[0];
  check(!!m, 'Test-Mailserver hat genau eine Nachricht angenommen');
  if (m) {
    check(m.auth && m.auth.benutzer === 'ballout@tpm-bau.de' && m.auth.passwort === 'test-passwort', 'Anmeldung mit den Zugangsdaten aus den Secrets');
    check(m.von === 'MAIL FROM:<ballout@tpm-bau.de>' && m.an.length === 1 && m.an[0] === 'RCPT TO:<ballout@tpm-bau.de>', 'Absender und einziger Empfänger: ballout@tpm-bau.de');
    const mime = m.daten;
    check(/<ballout@tpm-bau\.de>/.test(kopfWert(mime, 'From')) && kopfWert(mime, 'To') === '<ballout@tpm-bau.de>', 'Kopfzeilen From und To: ballout@tpm-bau.de');
    check(dekodiere(kopfWert(mime, 'Reply-To')) === 'Jörg Müller <joerg.mueller@example.org>', `Reply-To: ${dekodiere(kopfWert(mime, 'Reply-To'))}`);
    check(dekodiere(kopfWert(mime, 'Subject')) === 'Anfrage: Malerarbeiten, Kleinreparaturen – Jörg Müller (10829)', `Betreff: ${dekodiere(kopfWert(mime, 'Subject'))}`);
    const [text, ...anh] = teile(mime);
    const t = text.inhalt.toString('utf8');
    check(['Malerarbeiten, Kleinreparaturen', 'Flur streichen', '.Zeile mit Punkt am Anfang', 'Äußerst wichtig: Größe ß', 'Wohnung, 45 m²', '10829 Berlin-Schöneberg', 'Zeitnah', '15.12.2026, Vormittags, zeitlich flexibel', 'Jörg Müller', 'joerg.mueller@example.org', '030 123 456 78', 'Kontakt per:    Telefon', 'Datenschutzhinweis zugestimmt'].every((x) => t.includes(x)), 'Text enthält alle Angaben (auch Umlaute und eine Zeile mit Punkt am Anfang)');
    check(anh.length === 2 && anh[0].inhalt.equals(jpg1) && anh[1].inhalt.equals(jpg2), 'Beide Fotos als Anhang, bytegleich mit den gesendeten');
    check(anh.every((a) => /Content-Type: image\/jpeg/.test(a.kopf) && /filename="foto-\d\.jpg"/.test(a.kopf)), 'Anhänge: image/jpeg mit sicherem Dateinamen');
    check(!/^Bcc:/mi.test(mime) && !/\r\n\r\n[\s\S]*^Cc:/m.test(mime.split('\r\n\r\n')[0]), 'Keine zusätzlichen Empfänger-Kopfzeilen');
  }
}
{
  post.length = 0;
  const r = await senden(anfrage((d) => (d.fotos = [])));
  check(r.status === 200 && post.length === 1 && teile(post[0].daten).length === 1, 'Ohne Fotos: Versand ohne Anhang');
}
{
  post.length = 0;
  modus = 'nur-login';
  const r = await senden(anfrage());
  check(r.status === 200 && post.length === 1 && post[0].befehle.includes('AUTH LOGIN'), 'Server bietet nur AUTH LOGIN: Anmeldung klappt ebenfalls');
  modus = 'ok';
}

console.log('\n2 · Abgelehnte Anfragen (es wird keine Verbindung zum Mailserver aufgebaut)');
const ohneVerbindung = async (name, body, opts, erwartet) => {
  const vorher = verbindungen;
  const r = await senden(body, opts);
  check(r.status === erwartet && r.json.ok === false && verbindungen === vorher, `${name}: Status ${r.status}${r.json.fehler ? ' („' + r.json.fehler + '“)' : ''}`);
};
await ohneVerbindung('Fremde Herkunft', anfrage(), { kopf: { Origin: 'https://boese.example' } }, 403);
await ohneVerbindung('Herkunft „null“ (Vorschau-Einzeldatei)', anfrage(), { kopf: { Origin: 'null' } }, 403);
await ohneVerbindung('Kein JSON', 'name=x', { kopf: { 'Content-Type': 'text/plain' } }, 415);
await ohneVerbindung('Kaputtes JSON', '{"typ":', {}, 400);
await ohneVerbindung('E-Mail mit eingeschleuster Kopfzeile', anfrage((d) => (d.kontakt.email = 'a@b.de\r\nBcc: opfer@example.org')), {}, 400);
await ohneVerbindung('E-Mail ungültig', anfrage((d) => (d.kontakt.email = 'kein-at-zeichen')), {}, 400);
await ohneVerbindung('Einwilligung fehlt', anfrage((d) => (d.kontakt.datenschutzZugestimmt = false)), {}, 400);
await ohneVerbindung('Zu schnell ausgefüllt (Spamschutz)', anfrage((d) => (d.meta.ausfuellzeitSekunden = 2)), {}, 400);
await ohneVerbindung('PLZ ungültig', anfrage((d) => (d.details.plz = '108')), {}, 400);
await ohneVerbindung('Gewerbe ohne Firma', anfrage((d) => (d.kundentyp = 'gewerbe')), {}, 400);
await ohneVerbindung('Sieben Fotos', anfrage((d) => (d.fotos = Array(7).fill(d.fotos[0]))), {}, 400);
await ohneVerbindung('Foto kein JPEG', anfrage((d) => (d.fotos[0].dataUrl = dataUrl(png, 'image/png'))), {}, 400);
await ohneVerbindung('Foto mit falschem Inhalt', anfrage((d) => (d.fotos[0].dataUrl = 'data:image/jpeg;base64,' + Buffer.from('<script>').toString('base64'))), {}, 400);
await ohneVerbindung('Zugang nicht hinterlegt', anfrage(), { env: {} }, 503);
{
  post.length = 0;
  const r = await senden(anfrage((d) => (d.kontakt.name = 'Max\r\nBcc: opfer@example.org')));
  const kopf = post[0] ? post[0].daten.split('\r\n\r\n')[0] : '';
  check(r.status === 200 && !/^Bcc:/mi.test(kopf) && post[0].an.length === 1, 'Name mit Zeilenumbruch: wird bereinigt, keine eingeschleuste Kopfzeile');
}

console.log('\n3 · Mailserver-Fehler: kein {"ok": true}');
for (const [m, name, status] of [['anmeldung', 'Anmeldung abgelehnt (535)', 502], ['ablehnen', 'Nachricht abgelehnt (550)', 502], ['stumm', 'Server antwortet nicht', 504]]) {
  modus = m;
  post.length = 0;
  const start = Date.now();
  const r = await senden(anfrage(), { opt: { ...TEST, frist: 1500 } });
  check(r.status === status && r.json.ok === false && post.length === 0, `${name}: Status ${r.status} nach ${Date.now() - start} ms, nichts zugestellt`);
}
modus = 'ok';
{
  const r = await senden(anfrage(), { opt: { ...TEST, port: 2599 } });
  check(r.status === 502 && r.json.ok === false, `Mailserver nicht erreichbar: Status ${r.status}`);
}

console.log('\n4b · Schutz vor Massenversand (Begrenzung je IP-Adresse)');
{
  post.length = 0;
  const vorher = verbindungen;
  const mitBegrenzung = { ...TEST, begrenzung: true };
  const ip = { 'CF-Connecting-IP': '203.0.113.7' };
  const status = [];
  for (let i = 0; i < 6; i++) status.push((await senden(anfrage(), { kopf: ip, opt: mitBegrenzung })).status);
  check(status.slice(0, 5).every((x) => x === 200) && status[5] === 429 && post.length === 5 && verbindungen - vorher === 5, `Dieselbe Adresse: Anfragen 1–5 gesendet, die 6. abgewiesen (Status ${status.join(', ')}), ohne Verbindung zum Mailserver`);
  const andere = await senden(anfrage(), { kopf: { 'CF-Connecting-IP': '198.51.100.9' }, opt: mitBegrenzung });
  check(andere.status === 200, `Andere Adresse: weiterhin gesendet (Status ${andere.status})`);
  check(begrenzungErlaubt('203.0.113.7', Date.now() + 11 * 60 * 1000), 'Nach 10 Minuten ist dieselbe Adresse wieder frei');
}

console.log('\n4 · Weitere Methoden');
{
  const g = await onRequest({ request: new Request('https://www.tpm-bau.de/api/anfrage'), env: ENV });
  const g2 = await onRequest({ request: new Request('https://www.tpm-bau.de/api/anfrage'), env: {} });
  const gj = await g.json();
  const g2j = await g2.json();
  check(g.status === 200 && gj.versand === 'Zugang hinterlegt' && g2j.versand === 'Zugang fehlt' && !JSON.stringify(gj).includes('test-passwort'), 'GET zeigt nur, ob der Zugang hinterlegt ist (ohne Werte)');
  const p = await onRequest({ request: new Request('https://www.tpm-bau.de/api/anfrage', { method: 'PUT' }), env: ENV });
  check(p.status === 405, 'PUT: 405');
}

/* ── Teil 2: ganzer Weg im Browser ───────────────────────────────────────────────────────── */
console.log('\n5 · Im Browser: Formular → /api/anfrage → Mailserver');
const OUT = 'dist-versand-test';
const SITE_PORT = 8791;
const umgebung = { ...process.env, ASTRO_OUT_DIR: OUT };
delete umgebung.PUBLIC_ANFRAGE_WEBHOOK_URL; // Standardweg: /api/anfrage
execSync('npx astro build', { stdio: 'ignore', env: umgebung });
let siteEnv = ENV;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const site = http.createServer(async (rq, rs) => {
  const url = new URL(rq.url, `http://localhost:${SITE_PORT}`);
  if (url.pathname === '/api/anfrage') {
    const teileBody = [];
    for await (const c of rq) teileBody.push(c);
    const r = await verarbeite(
      new Request(url, { method: rq.method, headers: rq.headers, body: rq.method === 'POST' ? Buffer.concat(teileBody) : undefined }),
      siteEnv,
      connect,
      { ...TEST, frist: 8000 },
    );
    rs.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
    return;
  }
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(OUT, p);
  if (!fs.existsSync(f)) return rs.writeHead(404).end();
  rs.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
});
await new Promise((r) => site.listen(SITE_PORT, r));
const browser = await chromium.launch({ executablePath: CHROME });
const foto = await sharp({ create: { width: 2400, height: 1600, channels: 3, background: '#6faad6' } }).jpeg().toBuffer();

async function ausfuellen() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => check(false, 'JS-Fehler: ' + e.message));
  await page.goto(`http://localhost:${SITE_PORT}/anfrage/`, { waitUntil: 'networkidle' });
  const weiter = () => page.click('[data-wz-next]');
  const waehle = (sel) => page.click(`label:has(${sel})`);
  check(!(await page.isVisible('[data-wz-ohne-versand]')), 'Build sendet an /api/anfrage (kein Hinweis „nicht eingerichtet“)');
  await waehle('input[name="kundentyp"][value="privat"]');
  await weiter();
  await waehle('input[name="leistungen"][value="malerarbeiten"]');
  await weiter();
  await page.fill('#wz-beschreibung', 'TESTANFRAGE: Wohnzimmer streichen, ca. 30 m², bitte Rückruf.');
  await page.fill('#wz-plz', '10829');
  await waehle('input[name="dringlichkeit"][value="zeitnah"]');
  await weiter();
  await page.setInputFiles('#wz-fotos', [{ name: 'wand.jpg', mimeType: 'image/jpeg', buffer: foto }]);
  await page.waitForFunction(() => document.querySelectorAll('.wz-thumbs img').length === 1, null, { timeout: 15000 });
  await weiter();
  await weiter();
  await page.fill('#wz-name', 'Erika Testkundin');
  await page.fill('#wz-email', 'erika@example.org');
  await page.click('label.wz-check:has(input[name="datenschutz"]) .wz-check__box');
  await page.waitForTimeout(5200);
  return page;
}
{
  post.length = 0;
  verzoegerung = 3000; // Mailserver bestätigt erst nach 3 s
  const page = await ausfuellen();
  const start = Date.now();
  await page.click('[data-wz-submit]');
  await page.waitForTimeout(1500);
  check(!(await page.isVisible('[data-wz-done]')) && (await page.textContent('[data-wz-submit-label]')).includes('Wird gesendet'), 'Während der Mailserver noch nicht bestätigt hat: keine Erfolgsmeldung, „Wird gesendet …“');
  await page.waitForSelector('[data-wz-done]:not([hidden])', { timeout: 15000 });
  const sichtbar = Date.now();
  check(post.length === 1 && sichtbar >= post[0].angenommenUm, `„Anfrage gesendet“ erst nach der Annahme durch den Mailserver (${sichtbar - start} ms nach dem Absenden)`);
  const m = post[0];
  if (m) {
    const [text, ...anh] = teile(m.daten);
    check(dekodiere(kopfWert(m.daten, 'Reply-To')) === 'Erika Testkundin <erika@example.org>' && text.inhalt.toString('utf8').includes('TESTANFRAGE: Wohnzimmer streichen'), 'Zugestellte Nachricht: Reply-To und Angaben aus dem Formular');
    const meta = anh[0] ? await sharp(anh[0].inhalt).metadata() : {};
    check(anh.length === 1 && meta.format === 'jpeg' && Math.max(meta.width, meta.height) === 1600, `Foto im Anhang (${meta.width}×${meta.height}, im Browser verkleinert)`);
  }
  verzoegerung = 0;
  await page.close();
}
{
  post.length = 0;
  verzoegerung = 1500;
  const page = await ausfuellen();
  await page.dblclick('[data-wz-submit]');
  await page.click('[data-wz-submit]', { force: true }).catch(() => null);
  await page.waitForSelector('[data-wz-done]:not([hidden])', { timeout: 15000 });
  await page.waitForTimeout(2500);
  check(post.length === 1, `Doppelklick (und dritter Klick) auf „Senden“: genau ${post.length} Nachricht beim Mailserver`);
  verzoegerung = 0;
  await page.close();
}
for (const [m, env, name] of [['ablehnen', ENV, 'Mailserver lehnt ab'], ['ok', {}, 'Zugang nicht hinterlegt']]) {
  modus = m;
  siteEnv = env;
  post.length = 0;
  const page = await ausfuellen();
  await page.click('[data-wz-submit]');
  await page.waitForSelector('[data-wz-send-error]:not([hidden])', { timeout: 15000 });
  check(!(await page.isVisible('[data-wz-done]')) && post.length === 0, `${name}: keine Erfolgsmeldung, Fehlerhinweis mit Alternativen`);
  check((await page.inputValue('#wz-name')) === 'Erika Testkundin' && (await page.inputValue('#wz-email')) === 'erika@example.org', `${name}: Eingaben bleiben erhalten`);
  check((await page.getAttribute('[data-wz-mailto]', 'href')).startsWith('mailto:ballout@tpm-bau.de'), `${name}: „Per E-Mail senden“ an ballout@tpm-bau.de vorbereitet`);
  await page.close();
}
modus = 'ok';
siteEnv = ENV;

await browser.close();
site.close();
smtp.close();
fs.rmSync(OUT, { recursive: true, force: true });
console.log(`\nErgebnis: ${ok} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
