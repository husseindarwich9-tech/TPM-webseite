// Livegang-Prüfung: Darf dieser Build öffentlich gehen? Prüft den fertigen Build in dist/ (inkl. Sicherheits-Header in
// _headers für Cloudflare Pages) und die Pages Function für den Anfrage-Versand (functions/api/anfrage.js).
// Mit --nginx <datei> statt der Cloudflare-Header eine nginx-Konfiguration (Vorlage deploy/nginx.conf).
// Bricht mit Fehlercode 1 ab, solange etwas fehlt (fehlender Anfrage-Versand, Platzhalter, Beispiel-Domain …).
// Aufruf: npm run build && npm run check:livegang [-- --url https://bereitgestellte-seite]
// (Tests: --dist <ordner> --nginx <datei> --functions <ordner>; PRUEF_AUTH=benutzer:passwort für eine geschützte Vorschau)
import fs from 'node:fs';
import path from 'node:path';

// Ordner für Tests überschreibbar: --dist anderer-ordner
const DIST = process.argv.includes('--dist') ? process.argv[process.argv.indexOf('--dist') + 1] : 'dist';
const blocker = [];
const hinweise = [];

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('Kein Build gefunden. Zuerst „npm run build“ ausführen.');
  process.exit(1);
}

const seiten = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith('.html')) seiten.push(p);
  }
})(DIST);
const route = (f) => '/' + path.relative(DIST, f).replace(/\\/g, '/').replace(/index\.html$/, '');

/* ── 1 · Sicherheits-Header ── */
// Betrieb auf Cloudflare Pages (Standard): Die Header stehen in der Datei _headers des Builds (public/_headers).
// Mit --nginx <datei> wird stattdessen eine nginx-Konfiguration geprüft (Vorlage deploy/nginx.conf, eigener Server).
const NGINX = process.argv.includes('--nginx');
const nginxPfad = NGINX ? process.argv[process.argv.indexOf('--nginx') + 1] : 'deploy/nginx.conf';
const ZIEL = NGINX ? 'nginx' : 'Cloudflare';
const conf = NGINX ? ohneKommentare(fs.readFileSync(nginxPfad, 'utf8')) : '';
// Alle CSP-Header, jeweils mit dem Bereich (nginx: location-Block, Cloudflare: Pfadregel), in dem sie stehen
let cspHeader = [];
if (NGINX) {
  cspHeader = [...conf.matchAll(/add_header\s+Content-Security-Policy\s+(?:"([^"]*)"|'([^']*)')/gi)].map((m) => ({
    wert: m[1] ?? m[2],
    location: locationVon(conf, m.index),
  }));
} else {
  const hPfad = path.join(DIST, '_headers');
  if (!fs.existsSync(hPfad)) {
    blocker.push('Cloudflare: Der Build enthält keine Datei _headers (Sicherheits-Header aus public/_headers).');
  } else {
    // Format: Pfadregel ohne Einrückung, darunter eingerückt „Name: Wert“
    const regeln = [];
    for (const zeile of fs.readFileSync(hPfad, 'utf8').split('\n')) {
      if (!zeile.trim() || zeile.trim().startsWith('#')) continue;
      if (!/^\s/.test(zeile)) regeln.push({ pfad: zeile.trim(), kopf: {} });
      else if (regeln.length) {
        const i = zeile.indexOf(':');
        if (i > 0) regeln.at(-1).kopf[zeile.slice(0, i).trim().toLowerCase()] = zeile.slice(i + 1).trim();
      }
    }
    cspHeader = regeln.filter((r) => r.kopf['content-security-policy']).map((r) => ({ wert: r.kopf['content-security-policy'], location: r.pfad }));
    const alle = regeln.find((r) => r.pfad === '/*')?.kopf || {};
    if (alle['x-content-type-options'] !== 'nosniff') blocker.push('Cloudflare: _headers setzt für /* kein „X-Content-Type-Options: nosniff“.');
    if (!alle['x-frame-options'] && !/frame-ancestors/.test(alle['content-security-policy'] || ''))
      blocker.push('Cloudflare: _headers schützt nicht vor dem Einbetten in fremde Seiten (X-Frame-Options bzw. frame-ancestors).');
    if (!/max-age=\d{7,}/.test(alle['strict-transport-security'] || '')) blocker.push('Cloudflare: _headers setzt für /* kein Strict-Transport-Security (HSTS).');
    if (regeln.some((r) => /noindex/i.test(r.kopf['x-robots-tag'] || '')))
      blocker.push('Cloudflare: _headers sperrt Seiten für Suchmaschinen (X-Robots-Tag: noindex) – das gehört nur in die Vorschau.');
  }
}
// Bereich, über den die Seiten ausgeliefert werden: nginx „location /“, Cloudflare „/*“
const SEITEN = NGINX ? '/' : '/*';
const cspFuer = (wert) =>
  Object.fromEntries(
    wert
      .split(';')
      .map((d) => d.trim().split(/\s+/))
      .filter((t) => t[0])
      .map(([name, ...quellen]) => [name.toLowerCase(), quellen]),
  );
if (!cspHeader.length) blocker.push(`${ZIEL}: ${NGINX ? nginxPfad : '_headers'} setzt keine Content-Security-Policy.`);
// Seiten werden über „location /“ ausgeliefert: Dort muss die Richtlinie stehen (add_header wird nicht vererbt)
if (cspHeader.length && !cspHeader.some((h) => h.location === SEITEN))
  blocker.push(`${ZIEL}: Im Bereich „${SEITEN}“ (dort werden die Seiten ausgeliefert) fehlt die Content-Security-Policy.`);
for (const h of cspHeader) {
  const d = cspFuer(h.wert);
  const wo = `CSP in „${NGINX ? 'location ' : ''}${h.location ?? '(server)'}“`;
  if (!d['default-src']) blocker.push(`${ZIEL}: ${wo}: default-src fehlt.`);
  for (const name of ['script-src', 'connect-src', 'default-src']) {
    const zuWeit = (d[name] || []).filter((q) => q === '*' || /^(https?|data|blob):?$/i.test(q) || q.includes('*'));
    if (zuWeit.length) blocker.push(`${ZIEL}: ${wo}: ${name} erlaubt zu viel (${zuWeit.join(' ')}).`);
  }
  if ((d['script-src'] || d['default-src'] || []).includes("'unsafe-eval'")) blocker.push(`${ZIEL}: ${wo}: 'unsafe-eval' ist nicht nötig und unsicher.`);
}
if (NGINX && /automation\.example\.de/.test(conf))
  blocker.push(`nginx: ${nginxPfad} enthält noch die Beispiel-Domain „automation.example.de“ (connect-src).`);
// Der Versand läuft über dieselbe Domain (/api/anfrage): connect-src muss 'self' erlauben, eine fremde Domain ist nicht nötig
for (const h of cspHeader) {
  const d = cspFuer(h.wert);
  if (!(d['connect-src'] || d['default-src'] || []).includes("'self'"))
    blocker.push(`${ZIEL}: CSP in „${NGINX ? 'location ' : ''}${h.location ?? '(server)'}“: connect-src erlaubt 'self' nicht. Sonst blockiert der Browser den Versand an /api/anfrage.`);
}

/* ── 2 · Anfrage-Versand: Cloudflare Pages Function /api/anfrage → one.com-Postfach ── */
const ENDPUNKT = '/api/anfrage';
const FUNCTION = process.argv.includes('--functions') ? process.argv[process.argv.indexOf('--functions') + 1] : 'functions';
const gesetzt = process.env.PUBLIC_ANFRAGE_WEBHOOK_URL ?? leseEnv('PUBLIC_ANFRAGE_WEBHOOK_URL');
const anfrage = fs.readFileSync(path.join(DIST, 'anfrage/index.html'), 'utf8');
const skripte = fs
  .readdirSync(path.join(DIST, '_astro'))
  .filter((f) => f.endsWith('.js'))
  .map((f) => fs.readFileSync(path.join(DIST, '_astro', f), 'utf8'))
  .join('\n');
if (anfrage.includes('data-wz-ohne-versand')) {
  blocker.push('Anfrage-Versand: Der Build hat keinen Online-Versand (PUBLIC_ANFRAGE_WEBHOOK_URL ist leer gesetzt). Variable entfernen und neu bauen.');
} else if (![`"${ENDPUNKT}"`, `'${ENDPUNKT}'`, '`' + ENDPUNKT + '`'].some((q) => skripte.includes(q))) {
  blocker.push(`Anfrage-Versand: Der Build sendet nicht an ${ENDPUNKT}, sondern an eine andere Adresse${gesetzt ? ` („${gesetzt}“)` : ''}. PUBLIC_ANFRAGE_WEBHOOK_URL entfernen und neu bauen (docs/ANFRAGE-VERSAND.md).`);
}
const fnPfad = path.join(FUNCTION, 'api/anfrage.js');
if (!fs.existsSync(fnPfad)) {
  blocker.push(`Anfrage-Versand: Die Pages Function ${fnPfad} fehlt.`);
} else {
  const fn = fs.readFileSync(fnPfad, 'utf8');
  if (!/export\s+(async\s+)?function\s+onRequest\b/.test(fn)) blocker.push(`Anfrage-Versand: ${fnPfad} exportiert kein onRequest.`);
  if (!/ABSENDER = 'ballout@tpm-bau\.de'/.test(fn) || !/EMPFAENGER = 'ballout@tpm-bau\.de'/.test(fn))
    blocker.push('Anfrage-Versand: Absender und Empfänger in der Function sind nicht fest ballout@tpm-bau.de.');
  if (!/env\.SMTP_BENUTZER/.test(fn) || !/env\.SMTP_PASSWORT/.test(fn) || /SMTP_PASSWORT\s*[:=]\s*['"`]/.test(fn))
    blocker.push('Anfrage-Versand: Der Zugang muss aus den Cloudflare-Secrets SMTP_BENUTZER und SMTP_PASSWORT kommen, nicht aus dem Code.');
}
// Bereitgestellte Seite (z. B. die Vorschau oder das Pages-Projekt vor der Domain-Umstellung): Zugang hinterlegt?
const urlArg = process.argv.includes('--url') ? process.argv[process.argv.indexOf('--url') + 1] : '';
if (urlArg) {
  try {
    const r = await fetch(new URL(ENDPUNKT, urlArg), { headers: process.env.PRUEF_AUTH ? { Authorization: `Basic ${Buffer.from(process.env.PRUEF_AUTH).toString('base64')}` } : {} });
    const j = await r.json().catch(() => ({}));
    if (j.versand !== 'Zugang hinterlegt')
      blocker.push(`Anfrage-Versand: ${new URL(ENDPUNKT, urlArg).href} meldet „${j.versand || 'HTTP ' + r.status}“. Secrets SMTP_BENUTZER und SMTP_PASSWORT im Pages-Projekt hinterlegen und neu bereitstellen.`);
  } catch (e) {
    blocker.push(`Anfrage-Versand: ${urlArg} nicht erreichbar (${e.message}).`);
  }
} else {
  hinweise.push('Anfrage-Versand: Im Cloudflare-Pages-Projekt die Secrets SMTP_BENUTZER und SMTP_PASSWORT hinterlegen; prüfen mit „npm run check:livegang -- --url https://…“ (meldet, ob der Zugang hinterlegt ist).');
}
hinweise.push('Anfrage-Versand: Vor der Domain-Umstellung eine Testanfrage mit Foto senden und den Eingang im Postfach ballout@tpm-bau.de bestätigen.');

/* ── 3 · Platzhalter in den Seiten ── */
let anzahl = 0;
for (const f of seiten.sort()) {
  const html = fs.readFileSync(f, 'utf8');
  const main = (html.match(/<main[^>]*>([\s\S]*?)<\/main>/) || [, html])[1];
  const treffer = [...main.matchAll(/\[PLATZHALTER:\s*([^\]]*)\]/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
  if (!treffer.length) continue;
  anzahl += treffer.length;
  const pflicht = /impressum|datenschutz/.test(f);
  const text = `${route(f)}: ${treffer.length} Platzhalter – ${[...new Set(treffer)].slice(0, 3).join('; ').slice(0, 160)}`;
  // Rechtstexte sind Pflicht; die übrigen Platzhalter sind sichtbar und wirken unfertig
  blocker.push((pflicht ? 'Rechtstext ' : 'Inhalt ') + text);
}

/* ── 4 · Sonstiges ── */
const impressum = fs.readFileSync(path.join(DIST, 'impressum/index.html'), 'utf8');
if (!/HRB\s*\d/.test(impressum)) blocker.push('Impressum: Keine HRB-Nummer gefunden (Handelsregister).');
if (!/DE\s?\d{9}/.test(impressum)) hinweise.push('Impressum: Keine USt-IdNr. gefunden (Pflicht, sofern vorhanden).');
const robots = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');
if (/Disallow:\s*\/\s*$/m.test(robots)) blocker.push('robots.txt sperrt die ganze Seite für Suchmaschinen.');
hinweise.push('Vor dem Livegang auf echten Geräten testen: iPhone (Safari), Android (Chrome), Foto-Upload aus der Kamera (HEIC).');

/* ── Ausgabe ── */
console.log(`Livegang-Prüfung (${seiten.length} Seiten, ${anzahl} Platzhalter)\n`);
if (blocker.length) {
  console.log(`✗ ${blocker.length} Punkt(e) verhindern den Livegang:`);
  blocker.forEach((b) => console.log('   –', b));
} else console.log('✓ Keine Hindernisse gefunden.');
if (hinweise.length) {
  console.log('\nBitte zusätzlich von Hand prüfen:');
  hinweise.forEach((h) => console.log('   –', h));
}
process.exit(blocker.length ? 1 : 0);

function leseEnv(name) {
  for (const f of ['.env.production', '.env']) {
    if (!fs.existsSync(f)) continue;
    const m = fs.readFileSync(f, 'utf8').match(new RegExp(`^\\s*${name}\\s*=\\s*(.*)$`, 'm'));
    if (m) return m[1].replace(/^["']|["']$/g, '');
  }
  return '';
}

/** nginx-Konfiguration ohne Kommentare (# bis Zeilenende, außer in Anführungszeichen) */
function ohneKommentare(text) {
  return text
    .split('\n')
    .map((zeile) => {
      let inS = null;
      for (let i = 0; i < zeile.length; i++) {
        const c = zeile[i];
        if (inS) { if (c === inS && zeile[i - 1] !== '\\') inS = null; }
        else if (c === '"' || c === "'") inS = c;
        else if (c === '#') return zeile.slice(0, i);
      }
      return zeile;
    })
    .join('\n');
}

/** In welchem location-Block steht die Stelle? (null = direkt im server-Block) */
function locationVon(text, index) {
  let tiefe = 0;
  const offen = [];
  const re = /location\s+([^{]+?)\s*\{|\{|\}/g;
  let m;
  while ((m = re.exec(text)) && m.index < index) {
    if (m[0] === '}') { const o = offen.pop(); if (o) tiefe--; }
    else if (m[1]) { offen.push(m[1].replace(/^=\s*/, '').trim()); tiefe++; }
    else offen.push(null);
  }
  for (let k = offen.length - 1; k >= 0; k--) if (offen[k]) return offen[k];
  return null;
}


