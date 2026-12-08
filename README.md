# TPM Bau GmbH – Webseite

Neue Webseite der TPM Bau GmbH (Berlin), Version 4. Statisch generiert mit [Astro](https://astro.build), Animationen
mit GSAP (nur Raum-Animation der Leistungsseiten) und einzelnen Komponenten aus [React Bits](https://github.com/DavidHDev/react-bits).
Keine Cookies, kein Tracking, Schriften lokal. Anfragen verschickt eine Cloudflare Pages Function über das one.com-Postfach.

- **Designidee:** [`docs/PLAN.md`](docs/PLAN.md)
- **Offene Punkte / Platzhalter:** [`docs/OFFENE-PUNKTE.md`](docs/OFFENE-PUNKTE.md)
- **Bildquellen und Lizenzen:** [`docs/BILDQUELLEN.md`](docs/BILDQUELLEN.md)
- **Anfrage-Assistent und Versand:** [`docs/ANFRAGE-VERSAND.md`](docs/ANFRAGE-VERSAND.md)
- **Lighthouse-Ergebnisse:** [`docs/lighthouse/ERGEBNIS.md`](docs/lighthouse/ERGEBNIS.md)
- **Prüfbericht zur Vorschau und Antwort:** [`docs/PRUEFBERICHT-ANTWORT.md`](docs/PRUEFBERICHT-ANTWORT.md)

## Schnellstart

```bash
npm install
npm run dev                 # Entwicklung: http://localhost:4321
npm run build               # fertige Seite nach dist/
npm run preview             # gebaute Seite ansehen: http://localhost:4321
```

Voraussetzung: Node.js 22.22 oder neuer (Astro 7).

**Vorschau ohne Server:** `npm run vorschau` erzeugt `vorschau/TPM-Bau-Vorschau.html` (aus einer eigenen Fassung ohne
Online-Versand; der Assistent bietet dort „Per E-Mail senden“ an): die komplette Seite mit allen
Unterseiten in **einer** Datei, mit eingebetteten Schriften, Stilen und Skripten. Sie lässt sich per Doppelklick im
Browser öffnen. Jede Seite wird darin als frisches Dokument in einen Rahmen geladen, „Zurück“ führt an die vorherige
Stelle. Manche Handy-Apps zeigen HTML-Dateien nur als Text an; zum Testen auf dem Handy die Seite auf einen Server legen.

**Zum Zuschicken ohne Code:** `npm run build && npm run praesentation` erzeugt in `vorschau/praesentation/` ein PDF
mit Bildern der wichtigsten Seiten (Rechner und Handy) und zwei Videos vom Durchklicken (Rechner, Handy). Alles trägt
den Hinweis „Entwurf“; es gibt keine Datei, mit der sich die Webseite betreiben ließe.

**Passwortgeschützte Vorschau-Adresse:** `node scripts/vorschau-online.mjs --bis JJJJ-MM-TT --deploy` (nach
`npm run paket:vorschau`) legt die Vorschau auf Cloudflare Pages (`tpm-bau-vorschau.pages.dev`). Benutzername und
Passwort werden auf dem Server geprüft, bevor irgendeine Datei ausgeliefert wird; nach dem Datum antwortet die
Adresse nur noch „Vorschau abgelaufen“. Das Passwort wird bei jedem Aufruf neu erzeugt und nie gespeichert.

**Vorschau auf eigenem Server (z. B. Hetzner Cloud):** `deploy/vorschau-einrichten.sh` richtet auf Ubuntu/Debian nginx
mit Benutzername/Passwort, Let's-Encrypt-Zertifikat und Ablaufdatum ein (ZIP aus `npm run paket:vorschau` nach `/root/`,
dann `bash vorschau-einrichten.sh vorschau.domain.de BENUTZER JJJJ-MM-TT`). Bricht ohne Änderung ab, wenn Port 80/443
schon belegt ist. Erneut ausführen verlängert das Datum und setzt das Passwort neu.

**Vorschau im Internet (auch fürs Handy):** `npm run build && npm run paket:vorschau` erzeugt `vorschau/webseite/` und
`vorschau/TPM-Bau-Webseite.zip`: den fertigen Build, für Suchmaschinen gesperrt (`robots.txt`, `noindex` in jeder
Seite, `X-Robots-Tag`), mit `.htaccess` (Apache/LiteSpeed, z. B. Hostinger) und `_headers` (Netlify, Cloudflare Pages).
Den Inhalt im Hauptverzeichnis einer (Sub-)Domain ablegen, z. B. `vorschau.tpm-bau.de`. Mit
`npm run paket:vorschau -- --bis JJJJ-MM-TT` leitet die `.htaccess` nach diesem Tag nur noch auf „Vorschau nicht mehr
verfügbar“ (Apache/LiteSpeed). Passwortschutz bei Hostinger: hPanel → Erweitert → Verzeichnisse mit Passwort schützen
(ergänzt die `.htaccess` um Basic Auth; mit Apache 2.4 getestet).

## Seiten

| Pfad | Inhalt |
|---|---|
| `/` | Startseite |
| `/leistungen/` | Leistungsverzeichnis, nach Bauphasen geordnet |
| `/leistungen/<slug>/` | 12 Leistungsseiten (z. B. `/leistungen/trockenbau/` für „Trockenbau Berlin“) |
| `/gewerbe/` | Gewerbekunden & Hausverwaltungen |
| `/ueber-uns/`, `/partner/`, `/karriere/`, `/faq/`, `/kontakt/` | Unternehmen |
| `/anfrage/` | Anfrage-Assistent (auch auf `/kontakt/` eingebettet) |
| `/impressum/`, `/datenschutz/` | Rechtliches |
| `/404.html` | Fehlerseite |

## Inhalte ändern

Fast alle Inhalte liegen als Daten vor. Die Seiten passen sich automatisch an.

| Datei | Inhalt |
|---|---|
| `src/data/firma.ts` | Firmendaten, Kontakt, Werte, Auftraggeber, Zulieferer, Kundenstimmen, Social-Media-Links, Navigation |
| `src/data/leistungen.ts` | Die 12 Leistungen (Texte, Umfang, SEO-Beschreibung) und Bauphasen |
| `src/data/faq.ts` | Häufige Fragen |
| `src/data/bilder.ts` | **Zentrale Bildliste**: welches Foto wo erscheint |

### Fotos einsetzen

1. Foto in `bilder-vom-kunden/` legen (z. B. `startfoto.jpg`).
2. In `src/data/bilder.ts` beim passenden Eintrag den Dateinamen unter `datei` eintragen (bei `startfoto.jpg` schon erledigt).
3. `npm run build`.

Die Fotos werden nicht beschnitten. Der Build erzeugt automatisch AVIF/WebP in mehreren Größen. Projektfotos je
Leistung erscheinen automatisch, wenn sie `leistung-<slug>.jpg` heißen.

## Veröffentlichen (Cloudflare Pages)

> **Erst veröffentlichen, wenn `npm run check:livegang` ohne Hindernisse durchläuft** und eine Testanfrage im Postfach
> ballout@tpm-bau.de angekommen ist. Offene Punkte: [`docs/OFFENE-PUNKTE.md`](docs/OFFENE-PUNKTE.md).

Die Seite besteht nach `npm run build` aus statischen Dateien in `dist/` und der Pages Function
`functions/api/anfrage.js` für den Anfrage-Versand. Beides zusammen auf Cloudflare Pages bereitstellen (aus dem
Projektordner, damit Wrangler den Ordner `functions/` mitnimmt):

```bash
npm ci
npm run build
npx wrangler@4.154.0 pages deploy dist --project-name <projekt>
```

Im Pages-Projekt einmalig die Secrets `SMTP_BENUTZER` und `SMTP_PASSWORT` hinterlegen
([`docs/ANFRAGE-VERSAND.md`](docs/ANFRAGE-VERSAND.md)). Auf einem reinen Webserver (z. B. nginx mit
[`deploy/nginx.conf`](deploy/nginx.conf)) läuft die Seite auch, der Online-Versand aber nicht: Dort bietet der
Assistent nur „Per E-Mail senden“ an.

## Qualitätssicherung

| Befehl | Zweck |
|---|---|
| `npm run check` | Typprüfung des gesamten Codes (`astro check`), muss ohne Fehler durchlaufen |
| `npm run check:livegang` | **Vor jedem Livegang** (nach `npm run build`): bricht ab, solange der Versand über `/api/anfrage` nicht stimmt, die Function fehlt, die Sicherheits-Header für Cloudflare (`public/_headers`) fehlen oder zu weit sind oder Platzhalter fehlen; mit `-- --url https://…` zusätzlich: Zugang im Pages-Projekt hinterlegt? (`-- --nginx deploy/nginx.conf` prüft stattdessen die nginx-Vorlage) |
| `npm run test:anfrage` | End-to-End-Test des Anfrage-Assistenten mit Test-Endpunkt (Prüfungen inkl. Fehlerfällen) |
| `npm run test:versand` | Pages Function mit lokalem Test-Mailserver und der ganze Weg im Browser: „Anfrage gesendet“ erst nach Annahme durch den Mailserver |
| `npm run test:anfrage:handy` | Derselbe Test als Handy mit Touchscreen (Auswahl per Fingertipp) |
| `npm run test:handy` | Handy-Test (`npm run serve` muss laufen): alle Seiten auf fünf Handygrößen, Menü (auch nach dem Scrollen), Leiste, Wischen bei gedrosselter CPU, Drehen, Hoch-/Runterwischen, „Zurück“ |
| `npm run test:vorschau` | Test der Vorschau-Datei (nach `npm run vorschau`): eingeschleuster Code, fremde Nachrichten, Adressen, Datenschutzfenster (Fokus, Escape), Formularentwurf |
| `npm run test:livegang` | Test der Livegang-Prüfung: Sie muss 16 falsche Kombinationen (Build, Function, Cloudflare-Header, nginx) ablehnen und die richtigen durchlassen |
| `npm run check:overflow` | Prüft alle Seiten bei 320/375/768 px auf horizontales Überlaufen und JS-Fehler |
| `npm run screenshots` | Screenshots aller Seiten und aller Assistenten-Schritte nach `docs/screenshots/` (Vorschau muss laufen) |
| `npm run lighthouse` | Lighthouse (Handy-Profil) für die wichtigsten Seiten, mit gzip-Auslieferung wie in Produktion |
| `npm run serve` | Gebaute Seite mit gzip und Cache-Headern ausliefern (wie nginx), Port 4322 |
| `npm run icons` | Favicons, Logo-PNG und Social-Media-Vorschaubild neu erzeugen |

Die Test-Skripte brauchen Chromium. Lokal einmalig `npx playwright install chromium` ausführen oder `CHROME_PATH`
setzen.

## Technik

- **Astro 7**, rein statische Ausgabe, `trailingSlash: always`, Sitemap über `@astrojs/sitemap`
- **React-Inseln** (`@astrojs/react`): Nur einzelne Bausteine sind React, der Rest ist statisches HTML.
  Aus React Bits (`src/react-bits/`, Lizenz liegt bei): `LogoLoop` (Auftraggeber-Laufband), `SpotlightCard`
  (Lichtschein-Karten), `Magnet` (Anfrage-Knopf). `SpotlightCard` und `Magnet` werden nur auf Geräten mit Maus
  geladen (`client:media`), das Laufband im Leerlauf nach dem Laden (`client:idle`, nicht erst beim Hereinscrollen).
- **Wechselndes Gewerk im Einstieg** (`src/components/WortWechsel.astro`, `src/scripts/wortwechsel.ts`): Nachbau des
  Effekts von React Bits `RotatingText` ohne React und Motion, als Web-Animation im Grafikprozess.
- **Raum-Illustration** (`src/components/BauRaum.astro`): Auf jeder Leistungsseite zeigt der isometrische Raum den
  Zustand vor dem Gewerk und spielt dieses Gewerk in Schleife (`src/scripts/bauraum.ts`, `src/scripts/raum.ts`).
- **GSAP 3**: nur für die Raum-Animationen, nur auf den Leistungsseiten geladen (über `BauRaum.astro`). Sichtbarkeit
  per IntersectionObserver statt ScrollTrigger (keine Dauerschleife im Hintergrund).
- **Leistung:** Dauerhaft laufende Bewegungen (Laufbänder, wechselndes Wort) laufen als CSS- bzw. Web-Animation im
  Grafikprozess, nicht Bild für Bild im JavaScript. Messwerte und Ursachen: `docs/PERFORMANCE.md`.
- **Natives Scrollen:** Kein weiches Nachgleiten (Lenis), keine gestapelten Karten und keine Bilder oder Linien,
  die sich erst beim Hinscrollen aufdecken. Das wirkte beim Präsentieren wie Hängen; die Seite scrollt jetzt so
  direkt wie der Browser selbst. Die Ablauf-Karten der Startseite kippen beim Scrollen hoch und werden beim
  Hinausgehen kleiner: reines CSS (scroll-driven animations), läuft neben dem Scrollen her und hält nichts an.
- **Bewusst ohne Einblenden beim Scrollen:** Texte, Listen und Überschriften sind sofort sichtbar. Animiert ist nur
  der Seitenkopf, und zwar mit reinem CSS: Er startet mit dem ersten Bild der Seite, unabhängig vom Laden der Skripte.
- **Ausfallsicher:** Lädt ein Skript nicht, bleibt alles lesbar und bedienbar. `prefers-reduced-motion`: alles
  statisch (keine Animationen). Ohne JavaScript ist die Seite ebenfalls vollständig lesbar.
- **Icons der Gewerke:** [Lucide](https://lucide.dev) (ISC-Lizenz), beim Bauen als SVG ins HTML geschrieben.
- **Native View Transitions** zwischen den Seiten (CSS, ohne Router)
- **SEO:** Titel und Beschreibung je Seite, Canonical, Open Graph, schema.org (`GeneralContractor`, `Service`,
  `BreadcrumbList`, `FAQPage`, `ItemList`), `sitemap-index.xml`, `robots.txt`
- **Barrierefreiheit:** semantisches HTML, Sprunglink, sichtbare Fokusrahmen, Tastaturbedienung für Menüs und
  Assistent, Fehlermeldungen mit `aria-invalid`/`aria-describedby`, Kontraste nach WCAG AA
