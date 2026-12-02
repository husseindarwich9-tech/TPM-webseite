# Offene Punkte vor dem Livegang

> `npm run build && npm run check:livegang` prüft die technischen Punkte automatisch und bricht ab, solange einer
> fehlt. Die Seite erst veröffentlichen, wenn die Prüfung ohne Hindernisse durchläuft.

Stand 1. Dezember 2026. Erfunden wurde nichts. Was nicht belegt war, steht nicht auf der Seite, sondern hier.

## 1. Zwingend vor der Freischaltung

### 1.1 Projekt- und Baustellenfotos (angekündigt)

Vier Fotoflächen sind bewusst offen und zeigen bis dahin eine gezeichnete Fläche mit dem Hinweis
„[PLATZHALTER: Foto]“. `check:livegang` blockiert, solange sie offen sind.

| Foto | Seite | Eintrag in `src/data/bilder.ts` |
|---|---|---|
| Mitarbeiter im TPM-Shirt vor dem Wandgemälde (`startfoto.jpg`), sonst Teamfoto | Über uns (Team) | `startfoto` bzw. `team` |
| Porträt Onur Bayram, Geschäftsführer | Über uns | `geschaeftsfuehrer` |
| Mitarbeitende bei der Arbeit, gern mit Auszubildenden | Karriere | `karriere` |
| Fertig ausgebaute Gewerbe- oder Bürofläche aus einem echten TPM-Projekt | Gewerbe & Hausverwaltungen | `gewerbe` |

Fotos in `bilder-vom-kunden/` legen, beim Eintrag unter `datei` den Dateinamen eintragen, neu bauen (README).
Projektfotos je Leistung sind optional (`bilder-vom-kunden/leistung-<slug>.jpg`, erscheinen automatisch).

### 1.2 Anfrageversand an ballout@tpm-bau.de

Stand: **vorbereitet, Zugang fehlt.** Der Versand läuft über die Cloudflare Pages Function `functions/api/anfrage.js`
direkt über das one.com-Postfach (SMTP, `send.one.com:465`), ohne n8n. Absender und Empfänger: ballout@tpm-bau.de,
Reply-To: E-Mail des Kunden. „Anfrage gesendet“ erscheint erst, wenn der Mailserver die Nachricht angenommen hat.
Getestet mit einem lokalen Test-Mailserver (Node und Cloudflare-Laufzeit workerd), nicht mit dem echten Postfach.

Benötigt (Details und genaue Schritte: `docs/ANFRAGE-VERSAND.md`):
1. **Zugang hinterlegen** (zuständige Person): im Cloudflare-Pages-Projekt der Vorschau (`tpm-bau-vorschau`) unter
   *Einstellungen → Variablen und Geheimnisse → Produktion* die Secrets `SMTP_BENUTZER` (= ballout@tpm-bau.de) und
   `SMTP_PASSWORT` (Passwort des Postfachs bei one.com) anlegen, neu bereitstellen, `/api/anfrage` zeigt dann
   „Zugang hinterlegt“.
2. **Testanfrage** in der Vorschau mit Foto senden und den **Eingang im Postfach ballout@tpm-bau.de bestätigen**
   (Angaben, Anhang, Reply-To, kein Spam). Erst damit ist der Versand abgenommen.
3. Erst danach die Live-Domain auf das Pages-Projekt umstellen (dort dieselben Secrets hinterlegen, Test wiederholen).
4. Rechenzeit: Im kostenlosen Cloudflare-Tarif (10 ms je Aufruf) können Anfragen mit sechs großen Fotos die Grenze
   erreichen; bei Fehlern in den Function-Protokollen den Tarif Workers Paid buchen.

### 1.3 Rechtliche Angaben, die nur TPM liefern kann

**Impressum** (`src/pages/impressum.astro`) enthält: Firma, Anschrift, Geschäftsführer, Telefon +49 30 4699 8895,
E-Mail info@tpm-bau.de, Amtsgericht Charlottenburg, HRB 235870 B, zuständige Kammer (Handwerkskammer Berlin), HwO.
Es fehlen:
- **USt-IdNr.** – Pflichtangabe, sofern vorhanden (laut TPM steht sie in der E-Mail-Signatur; der Wert liegt hier nicht vor).
- **Eintragung in die Handwerksrolle mit gesetzlicher Berufsbezeichnung** (z. B. welches zulassungspflichtige
  Handwerk, Staat der Verleihung) – für zulassungspflichtige Handwerke Pflichtangabe.
- **Verbraucherschlichtung (§ 36 VSBG)**: Hatte TPM am 31.12. des Vorjahres mehr als 10 Beschäftigte? Dann ist
  anzugeben, ob TPM an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilnimmt. Bei höchstens
  10 Beschäftigten entfällt der Hinweis.
- Nicht übernommen: Absatz zur EU-Online-Streitbeilegungsplattform (Plattform zum 20.07.2025 eingestellt).
- Optional: Berufshaftpflichtversicherung (Name, Sitz, Geltungsbereich), falls vorhanden.

**Datenschutz** (`src/pages/datenschutz.astro`) ist ohne Platzhalter, nennt Dienstleister aber nur als Kategorien.
Vor dem Livegang bestätigen und dann konkret eintragen:
- **Hosting und Annahme der Anfragen:** jetzt **Cloudflare Pages** (Cloudflare, Inc., USA) einschließlich der Pages
  Function, die jede Anfrage samt Fotos verarbeitet. Konkret nennen; Übermittlung in ein Drittland (USA, z. B. auf
  Grundlage des EU-US Data Privacy Framework bzw. der Standardvertragsklauseln) und den Vertrag zur
  Auftragsverarbeitung (Cloudflare Data Processing Addendum) prüfen.
- **E-Mail-Dienst:** **one.com** (Postfach ballout@tpm-bau.de, Versand über send.one.com). Konkret nennen,
  Vertrag zur Auftragsverarbeitung mit one.com prüfen. IONOS nicht nennen, solange TPM dort nichts betreibt.
- Die Datenschutzerklärung beschreibt diese Empfänger bisher nur als Kategorien; sie wurde bei der Umstellung des
  Versands bewusst nicht geändert und muss vor dem Livegang ergänzt werden.
- **Datenschutzbeauftragter**, falls TPM einen benennen muss bzw. benannt hat.
- Konkrete **Speicherfristen** (optional; derzeit „so lange wie erforderlich“ wie in der bisherigen Erklärung).

Empfehlung: Impressum und Datenschutzerklärung vor dem Livegang fachkundig prüfen lassen.

### 1.4 Betrieb

- **Veröffentlichung auf Cloudflare Pages** und die **DNS-Umstellung** von www.tpm-bau.de (inkl. Weiterleitung ohne
  `www` → `www`) macht TPM bzw. die Agentur nach der erfolgreichen Testanfrage. Die bisherige Website bleibt bis dahin
  online.
- **Sicherheits-Header auf Cloudflare Pages:** Die Content-Security-Policy und die übrigen Header stehen bisher nur in
  der nginx-Vorlage (`deploy/nginx.conf`); für Cloudflare Pages wäre dafür eine Datei `public/_headers` nötig.
- **Test auf echten Geräten** (iPhone/Safari, Android/Chrome, Windows-Laptop mit Mausrad und Trackpad), vor allem
  Scrollen im Ablauf-Abschnitt und Foto-Upload aus der Kamera (HEIC). In der Cloud-Umgebung getestet wurde nur
  Chromium (Desktop- und Handy-Profile).

## 2. Entfernt, kann später ergänzt werden

Diese Stellen standen als Platzhalter auf der Seite und wurden für den Livegang ersatzlos entfernt:
Notdienst/Erreichbarkeit außerhalb der Bürozeiten (FAQ), Kosten für Besichtigung und Angebot (FAQ), Bürozeiten
(Kontakt), Rahmenverträge/Reaktionszeiten (Gewerbe), Gründungsgeschichte (Über uns), offene Stellen,
Ausbildungsbeginn und Leistungen für Mitarbeitende (Karriere; die Initiativbewerbung bleibt). Die AGB-Seite wurde
entfernt (keine AGB vorhanden).

Weiter offen, aber nicht sichtbar: ausgeschriebener Name von „WGBG“ (angezeigt wird die Kurzbezeichnung),
Links zu TikTok und LinkedIn (ohne Adresse erscheint kein Symbol; Instagram ist eingetragen), Original-Bildzeichen
als Vektordatei (das Bildzeichen in `public/logo.svg` ist etwa 3 % höher als auf der bisherigen Website).

## 3. Zur Kenntnis bzw. Bestätigung durch TPM

- **Leistungsumfänge je Gewerk** (`src/data/leistungen.ts`), insbesondere Heizung/Lüftung/Sanitär, Abdichtung in
  Nassbereichen, Qualitätsstufen Q1–Q4.
- **Ablauf in fünf Schritten** (Anfrage → Abstimmung → Angebot → Umsetzung → Abnahme).
- **Kundenstimmen** („P. Morina“, „M. Ahmed“, von der bisherigen Website): weiter verwendbar?
- Freigegeben: Auftraggeber- und Zulieferer-Logos (Zustimmung laut TPM), Handwerkskennzeichen (Zugehörigkeit laut
  TPM), Instagram-Profil, Telefon +49 30 4699 8895, Anfragen an ballout@tpm-bau.de.
