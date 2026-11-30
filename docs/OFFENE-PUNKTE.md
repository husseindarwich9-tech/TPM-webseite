# Offene Punkte

> `npm run build && npm run check:livegang` prüft die meisten der folgenden Punkte automatisch und bricht ab,
> solange einer davon fehlt. Die Seite erst veröffentlichen, wenn die Prüfung ohne Hindernisse durchläuft.

Alles, was auf der Seite als **[PLATZHALTER: …]** markiert ist oder vor dem Livegang bestätigt werden muss.
Erfunden wurde nichts: Keine Zahlen, Projekte, Bewertungen, Zertifikate, Preise oder Garantien außer denen aus dem Briefing.

## 1. Material, das noch fehlt

| Was | Wo auf der Seite | Hinweis |
|---|---|---|
| **`startfoto.jpg`** (Mitarbeiter im TPM-Shirt vor dem Wandgemälde) | Startseite (groß im Abschnitt „Wer wir sind“), Über uns (Team) | Lag beim Bau nicht im Projekt. In `bilder-vom-kunden/` legen und neu bauen, dann erscheint es automatisch. Das Foto wird nie beschnitten. Soll das Foto stattdessen in den ersten Bildschirm, ist das eine kleine Änderung. |
| Original-Logo als SVG | überall | Das Logo wurde nach der gelieferten Bilddatei (PNG) neu gezeichnet, Form und Farben daraus vermessen. Liegt eine Originaldatei als SVG vor, kann sie 1:1 eingesetzt werden. |
| Teamfoto, Porträt des Geschäftsführers | Über uns | Platzhalterfläche mit Hinweis |
| Foto „Mitarbeitende bei der Arbeit“ | Karriere | Platzhalterfläche mit Hinweis |
| Foto einer fertigen Gewerbefläche (echtes TPM-Projekt) | Gewerbe & Hausverwaltungen | Platzhalterfläche mit Hinweis |
| Projektfotos je Leistung (optional) | Leistungsseiten | Als `bilder-vom-kunden/leistung-<slug>.jpg` ablegen, erscheint automatisch |
| Links zu TikTok und LinkedIn | Footer | Instagram ist eingetragen (`instagram.com/tpm_bau_berlin`, Linkziel der bisherigen TPM-Website). TikTok und LinkedIn führen dort nur auf „#“; ohne Adresse erscheint kein Symbol (`src/data/firma.ts` → `social`). |
| Ausgeschriebener Name von „WGBG“ | Startseite (Laufband), Gewerbe, Partner | Logo ist eingebunden (Datei von tpm-bau.de mit Schriftzug „WGBG“), angezeigt wird weiter die Kurzbezeichnung. |
| Original-Bildzeichen (Vektor) | überall | Dunkler Grundton `#12477d` ist das dunkelblaue Segment `#1b6dc1`, auf 65 % abgedunkelt; die Farbe stimmt exakt mit dem Logo der bestehenden Seite tpm-bau.de (PNG, 1684 × 418) überein. Abweichung: Dort ist das Bildzeichen fast quadratisch (412 × 414 px), in `public/logo.svg` etwa 3 % höher (600 × 620). Originaldatei (am besten SVG) zum Abgleich benötigt. |
| Erreichbarkeit / Bürozeiten | Kontakt | `src/data/firma.ts` → `oeffnungszeiten` |

## 2. Inhalte, die TPM liefern oder bestätigen muss

- **Notdienst**: Gibt es Erreichbarkeit außerhalb der Bürozeiten? (FAQ)
- **Einsatzgebiet**: nur Berlin oder auch Umland? (FAQ)
- **Kosten für Besichtigung und Angebot**: kostenlos oder nicht? (FAQ)
- **Gewerbekunden**: Angaben zu Rahmenverträgen, Reaktionszeiten, Abrechnung, falls gewünscht (Gewerbe-Seite)
- **Gründungsgeschichte / persönliche Worte** des Geschäftsführers (Über uns)
- **Karriere**: offene Stellen, Ausbildungsbeginn (ausgebildet wird nur Elektroniker/-in, Energie- und Gebäudetechnik, weil nur im Elektrohandwerk ein Meister im Betrieb ist), Leistungen für Mitarbeitende
- **Leistungsumfänge je Gewerk** (`src/data/leistungen.ts`): Sie beschreiben übliche Arbeiten des Gewerks. Bitte prüfen, ob alles so angeboten wird, insbesondere:
  - **Elektroinstallation**: Laut TPM ist ein Elektromeister im Betrieb. Die Eintragung in die Handwerksrolle gehört ins Impressum (siehe Abschnitt 3).
  - **Heizung, Lüftung, Sanitär**: Umfang (z. B. Heizkörpermontage, Lüftung) bestätigen
  - **Fliesen**: „Abdichtung in Nassbereichen“ bestätigen
  - **Putz/Spachtel**: Qualitätsstufen Q1–Q4 bestätigen
- **Ablauf in fünf Schritten** (Startseite: Anfrage → Abstimmung → Angebot → Umsetzung → Abnahme): Entspricht das dem tatsächlichen Vorgehen, z. B. ob es immer eine Besichtigung gibt?
- **Namensnennung der Auftraggeber** (Union Investment, Five Guys, Apleona …): Ist die öffentliche Nennung mit den Kunden abgestimmt? Es werden nur die Namen als Text gezeigt, keine Logos.
- **Kundenstimmen**: Sie stammen laut Briefing von der alten Seite. Bitte bestätigen, dass sie weiter verwendet werden dürfen (Namen „P. Morina“, „M. Ahmed“).
- **Stadtteil**: Auf „Über uns“ steht „Schöneberg“ (PLZ 10829). Bitte bestätigen.

## 3. Rechtliches (vor dem Livegang fachkundig prüfen lassen)

**Impressum** (`src/pages/impressum.astro`): Firmenname, Anschrift, Geschäftsführer, Registergericht (Amtsgericht Charlottenburg), HRB 235870 B und E-Mail sind aus dem bisherigen Impressum übernommen. Von TPM zu bestätigen:
- **Telefonnummer**: Das bisherige Impressum nennt 030 364 299 61, die übrige neue Website und die E-Mail-Signatur nennen +49 30 4699 8895. Welche Nummer gilt (im Impressum und auf der übrigen Seite)?
- **USt-IdNr.**: steht in der E-Mail-Signatur, die Nummer liegt hier aber nicht vor. Bitte bestätigen und eintragen.
- **Verbraucherschlichtung**: Der veraltete Absatz zur EU-Online-Streitbeilegungsplattform ist entfernt. Ob und welcher Hinweis nach § 36 VSBG nötig ist, klärt TPM (z. B. Zahl der Beschäftigten, Teilnahmebereitschaft); erst danach wird ein Absatz aufgenommen.
- Eintragung in die Handwerksrolle (Gewerke), Berufsbezeichnung und Kammer, Berufshaftpflicht (falls zutreffend).

**Datenschutz** (`src/pages/datenschutz.astro`): Entwurf auf Grundlage der bisherigen Erklärung (Stand 14.01.2026), abgeglichen mit dem Code des Anfrage-Assistenten (Projekt- und Kontaktdaten, Terminwünsche, optionale Fotos, keine Speicherung im Browser, Versand per HTTPS). Es fehlen die betrieblichen Angaben:
- **Hosting-Anbieter** der neuen Website (Name, Sitz). IONOS nur nennen, wenn TPM dort weiter hostet.
- **Empfänger der Anfragen**: Betreiber und Standort des Webhook-Servers. Ein Dienst (z. B. n8n, Vercel) wird erst genannt, wenn der Produktionsbetrieb bestätigt ist.
- **E-Mail-Dienst** für info@tpm-bau.de und ballout@tpm-bau.de (IONOS nur, wenn die Postfächer dort bleiben).
- **Speicherfristen**: Server-Logdateien und Anfragen ohne Auftrag.
- **Verträge zur Auftragsverarbeitung** mit allen genannten Dienstleistern; Übermittlung in Drittländer, falls zutreffend.
- Datenschutzbeauftragter (falls benannt), Stand der Erklärung.

**AGB** (`src/pages/agb.astro`): Nur eine Gliederung, kein Vertragstext. Die alten Seiten enthalten keine AGB (der Link führte dort auf „#“). Verweise auf AGB: Link „AGB“ im Fußbereich jeder Seite (`src/components/Footer.astro`), die Seite `/agb/` selbst (in der Sitemap) und die Livegang-Prüfung (`scripts/check-livegang.mjs`, Pflichtseite). Entscheidung über diese Verweise, sobald TPM bestätigt, ob eigene AGB vorliegen.

## 4. Technik vor dem Livegang

1. **Webhook-URL** in `.env` eintragen (`PUBLIC_ANFRAGE_WEBHOOK_URL=…`) und neu bauen. Ohne URL zeigt der Assistent einen Hinweis und bietet den Versand per E-Mail an. Das ist getestet.
2. **CORS am Webhook** erlauben: `Access-Control-Allow-Origin: https://www.tpm-bau.de`, Methoden `POST, OPTIONS`, Header `Content-Type`. Details stehen in `docs/ANFRAGE-WEBHOOK.md`. Die Vorschau-Einzeldatei sendet mit der Herkunft `null` (abgeschotteter Rahmen). Ist am Webhook nur die echte Adresse erlaubt, bietet die Datei automatisch „Per E-Mail senden“ an.
3. **Workflow für eingehende Anfragen** einrichten (z. B. n8n: E-Mail an **ballout@tpm-bau.de** mit Fotos als Anhang, Reply-To = E-Mail des Kunden; Einstellungen in `docs/ANFRAGE-WEBHOOK.md`). Der Versand „Per E-Mail senden“ geht bereits an ballout@tpm-bau.de; info@tpm-bau.de bleibt allgemeine Kontaktadresse. Honeypot-Feld und Ausfüllzeit stehen im JSON für eine zusätzliche Filterung bereit.
4. **Domain**: Die Seite geht von `https://www.tpm-bau.de` aus (Canonical, Sitemap). Die Variante ohne `www` per 301 umleiten (Vorlage in `deploy/nginx.conf`).
5. **Test auf echten Geräten** (iPhone/Safari, Android/Chrome), vor allem Foto-Upload aus der Kamera (HEIC).
6. Nach dem Einsetzen echter Fotos `npm run lighthouse` erneut ausführen.

## 5. Hinweise zur Arbeitsumgebung

- Die alte Seite `www.tpm-bau.de` und Bilddienste (Unsplash, Pexels, Wikimedia, Pixabay) waren aus der Cloud-Arbeitsumgebung gesperrt. Deshalb gab es keinen Abgleich mit der alten Seite und keine Stockfotos. Stattdessen gibt es eigens gezeichnete Werkzeichnungen im Planstil (siehe `docs/BILDQUELLEN.md`).
