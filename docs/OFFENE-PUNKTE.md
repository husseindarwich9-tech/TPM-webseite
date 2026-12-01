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

Stand: **nicht eingerichtet.** Der Anfrage-Assistent ist fertig und getestet (an einem lokalen Testempfänger), es gibt
aber noch keinen Versanddienst für TPM. Im angebundenen n8n (Hostinger) gibt es weder einen TPM-Workflow noch einen
Mailzugang von TPM; die dort vorhandenen Zugänge gehören zu anderen Projekten und werden für TPM nicht verwendet.

Benötigt:
1. **Absender-Postfach von TPM mit SMTP-Zugang** (z. B. ballout@tpm-bau.de selbst oder ein eigenes Absenderpostfach)
   und die Entscheidung, **wer den Webhook betreibt** (z. B. n8n auf eigenem Server).
2. Workflow nach `docs/ANFRAGE-WEBHOOK.md` einrichten: Mail an ballout@tpm-bau.de mit allen Angaben und Fotos als
   Anhang, Reply-To = E-Mail des Kunden, **Antwort `{"ok": true}` erst nach dem Versand**.
3. Produktions-URL in `.env` (`PUBLIC_ANFRAGE_WEBHOOK_URL`) und in `deploy/nginx.conf` (`connect-src`) eintragen,
   neu bauen.
4. **Echte Testanfrage** über die Website senden und den **Eingang im Postfach ballout@tpm-bau.de bestätigen**
   (mit Foto). Erst damit ist der Versand abgenommen.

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
- **Hosting-Anbieter** der neuen Website (geplant laut Projekt: eigener Server bei Hetzner; nicht bestätigt).
  IONOS nur nennen, wenn TPM dort tatsächlich hostet.
- **Betreiber des Webhooks** (Annahme der Anfragen inkl. Fotos) und **E-Mail-Dienst** für info@ und ballout@
  (IONOS nur, wenn die Postfächer dort liegen; aus dieser Umgebung nicht prüfbar).
- **Verträge zur Auftragsverarbeitung** mit diesen Dienstleistern; Übermittlung in Drittländer, falls zutreffend.
- **Datenschutzbeauftragter**, falls TPM einen benennen muss bzw. benannt hat.
- Konkrete **Speicherfristen** (optional; derzeit „so lange wie erforderlich“ wie in der bisherigen Erklärung).

Empfehlung: Impressum und Datenschutzerklärung vor dem Livegang fachkundig prüfen lassen.

### 1.4 Betrieb

- **Hosting und Veröffentlichung** (Server, HTTPS, Weiterleitung ohne `www` → `www`, Vorlage `deploy/nginx.conf`) und
  die **DNS-Umstellung** von www.tpm-bau.de macht TPM bzw. die Agentur nach Freigabe. Die bisherige Website bleibt
  bis dahin online.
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
