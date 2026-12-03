// Test der Livegang-Prüfung (scripts/check-livegang.mjs): Sie muss falsche Sicherheits-Header (Cloudflare _headers bzw.
// nginx-Vorlage), einen Build, der
// nicht an die Pages Function /api/anfrage sendet, und eine fehlende oder unsichere Function erkennen und die richtige
// Kombination durchlassen. Baut dazu drei Testfassungen. Aufruf: npm run test:livegang
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'livegang-'));
const baue = (ordner, url) => {
  const env = { ...process.env, ASTRO_OUT_DIR: ordner };
  if (url === undefined) delete env.PUBLIC_ANFRAGE_WEBHOOK_URL;
  else env.PUBLIC_ANFRAGE_WEBHOOK_URL = url;
  execFileSync('npx', ['astro', 'build'], { stdio: 'ignore', env });
};
console.log('Baue drei Testfassungen (Standard /api/anfrage, alte n8n-Adresse, ohne Versand) …');
const STANDARD = 'dist-livegang-test';
const EXTERN = 'dist-livegang-test/extern';
const OHNE = 'dist-livegang-test/ohne';
baue(STANDARD, undefined);
baue(path.join(tmp, 'extern'), 'https://n8n.tpm-bau.de/webhook/anfrage');
baue(path.join(tmp, 'ohne'), '');
fs.cpSync(path.join(tmp, 'extern'), EXTERN, { recursive: true });
fs.cpSync(path.join(tmp, 'ohne'), OHNE, { recursive: true });

// Function-Varianten
const echt = fs.readFileSync('functions/api/anfrage.js', 'utf8');
const fnOrdner = (name, inhalt) => {
  const d = path.join(tmp, 'fn-' + name);
  fs.mkdirSync(path.join(d, 'api'), { recursive: true });
  if (inhalt !== null) fs.writeFileSync(path.join(d, 'api/anfrage.js'), inhalt);
  return d;
};
const FN = 'functions';
const FN_FEHLT = fnOrdner('fehlt', null);
const FN_PASSWORT = fnOrdner('passwort', echt.replace("const passwort = env.SMTP_PASSWORT || '';", "const SMTP_PASSWORT = 'geheim123'; const passwort = SMTP_PASSWORT;"));
const FN_ABSENDER = fnOrdner('absender', echt.replace("ABSENDER = 'ballout@tpm-bau.de'", "ABSENDER = 'info@tpm-bau.de'"));

const vorlage = fs.readFileSync('deploy/nginx.conf', 'utf8');
const csp = (alt, neu) => vorlage.replace(alt, neu);
const faelle = [
  // [Name, nginx, Build, Function-Ordner, soll durchgehen?]
  ['richtig (Vorlage, /api/anfrage, Function)', vorlage, STANDARD, FN, true],
  ['Build mit alter n8n-Adresse', vorlage, EXTERN, FN, false],
  ['Build ohne Online-Versand', vorlage, OHNE, FN, false],
  ['Function fehlt', vorlage, STANDARD, FN_FEHLT, false],
  ['Passwort im Code statt Secret', vorlage, STANDARD, FN_PASSWORT, false],
  ['Absender nicht ballout@tpm-bau.de', vorlage, STANDARD, FN_ABSENDER, false],
  ["connect-src ohne 'self'", csp("connect-src 'self';", 'connect-src https://tpm-bau.de;'), STANDARD, FN, false],
  ['Platzhalter *', csp("connect-src 'self';", 'connect-src *;'), STANDARD, FN, false],
  ['Beispiel-Domain', csp("connect-src 'self';", "connect-src 'self' https://automation.example.de;"), STANDARD, FN, false],
  ["'unsafe-eval'", vorlage.replace("script-src 'self' 'unsafe-inline'", "script-src 'self' 'unsafe-inline' 'unsafe-eval'"), STANDARD, FN, false],
  ['CSP nur im Kommentar', vorlage.replace(/\n(\s*)add_header Content-Security-Policy/g, '\n$1# add_header Content-Security-Policy'), STANDARD, FN, false],
  ['CSP fehlt in location /', vorlage.replace(/(location \/ \{[\s\S]*?)\n\s*add_header Content-Security-Policy[^\n]*/, '$1'), STANDARD, FN, false],
];

let ok = 0;
let fail = 0;
for (const [name, conf, dist, fn, sollOk] of faelle) {
  const datei = path.join(tmp, name.replace(/\W+/g, '_') + '.conf');
  fs.writeFileSync(datei, conf);
  const env = { ...process.env };
  delete env.PUBLIC_ANFRAGE_WEBHOOK_URL;
  const r = spawnSync('node', ['scripts/check-livegang.mjs', '--dist', dist, '--nginx', datei, '--functions', fn], { env, encoding: 'utf8' });
  // Platzhalter (Fotos) verhindern den Livegang immer; hier zählen nur Versand und nginx
  // nur der Abschnitt mit den Hindernissen, nicht die Hinweise „Bitte zusätzlich von Hand prüfen“
  const hindernisse = r.stdout.split('Bitte zusätzlich von Hand prüfen')[0];
  const zeilen = hindernisse.split('\n').filter((z) => /–\s+(nginx|Anfrage-Versand)/.test(z));
  const bestanden = sollOk ? zeilen.length === 0 : zeilen.length > 0;
  bestanden ? ok++ : fail++;
  console.log(`  ${bestanden ? '✓' : '✗'} ${name.padEnd(42)} ${sollOk ? 'durchgelassen' : 'abgelehnt'}${zeilen[0] ? ': ' + zeilen[0].replace(/^\s*–\s*/, '').slice(0, 90) : ''}`);
}
// Cloudflare-Betrieb (Standard, ohne --nginx): Sicherheits-Header aus _headers im Build
const kopfVorlage = fs.readFileSync(path.join(STANDARD, '_headers'), 'utf8');
const cfFaelle = [
  ['Cloudflare: _headers wie im Projekt', kopfVorlage, true],
  ['Cloudflare: _headers fehlt', null, false],
  ['Cloudflare: CSP erlaubt *', kopfVorlage.replace("connect-src 'self'", 'connect-src *'), false],
  ['Cloudflare: ohne nosniff', kopfVorlage.replace(/^\s*X-Content-Type-Options:.*\n/m, ''), false],
  ['Cloudflare: noindex in Produktion', kopfVorlage.replace('/*\n', '/*\n  X-Robots-Tag: noindex, nofollow\n'), false],
  ['Cloudflare: CSP nicht für alle Seiten', kopfVorlage.replace(/^\s*Content-Security-Policy:.*\n/m, '') + '\n/impressum/*\n  Content-Security-Policy: default-src \'self\'\n', false],
];
for (const [name, inhalt, sollOk] of cfFaelle) {
  const d = path.join(tmp, 'cf-' + name.replace(/\W+/g, '_'));
  fs.cpSync(STANDARD, d, { recursive: true, filter: (q) => !q.includes('/extern') && !q.includes('/ohne') });
  if (inhalt === null) fs.rmSync(path.join(d, '_headers'));
  else fs.writeFileSync(path.join(d, '_headers'), inhalt);
  const env = { ...process.env };
  delete env.PUBLIC_ANFRAGE_WEBHOOK_URL;
  const r = spawnSync('node', ['scripts/check-livegang.mjs', '--dist', d, '--functions', FN], { env, encoding: 'utf8' });
  const zeilen = r.stdout.split('Bitte zusätzlich von Hand prüfen')[0].split('\n').filter((z) => /–\s+(Cloudflare|Anfrage-Versand)/.test(z));
  const bestanden = sollOk ? zeilen.length === 0 : zeilen.length > 0;
  bestanden ? ok++ : fail++;
  console.log(`  ${bestanden ? '✓' : '✗'} ${name.padEnd(42)} ${sollOk ? 'durchgelassen' : 'abgelehnt'}${zeilen[0] ? ': ' + zeilen[0].replace(/^\s*–\s*/, '').slice(0, 90) : ''}`);
}
fs.rmSync(STANDARD, { recursive: true, force: true });
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nErgebnis: ${ok} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
