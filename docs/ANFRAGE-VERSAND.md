# Anfrage-Versand: Cloudflare Pages Function → one.com-Postfach

Der Anfrage-Assistent (`src/components/AnfrageAssistent.astro`, Logik in `src/scripts/anfrage.ts`) sendet jede
vollständig ausgefüllte Anfrage als JSON an **`/api/anfrage`** auf derselben Domain (`src/data/versand.ts`). Dort läuft
die Cloudflare Pages Function **`functions/api/anfrage.js`**. Sie prüft die Anfrage und verschickt sie samt Fotos per
SMTP über das **one.com-Postfach** – ohne n8n und ohne weiteren Dienst.

```
Browser ──POST /api/anfrage (HTTPS, gleiche Domain)──▶ Pages Function ──SMTP, TLS (send.one.com:465)──▶ ballout@tpm-bau.de
```

| | |
|---|---|
| Absender (From, MAIL FROM) | **ballout@tpm-bau.de** (fest im Code) |
| Empfänger (To, RCPT TO) | **ballout@tpm-bau.de** (fest im Code, einziger Empfänger) |
| Antwort an (Reply-To) | die geprüfte E-Mail-Adresse des Kunden |
| Betreff | `Anfrage: <Leistungen> – <Name> (<PLZ>)` |
| Inhalt | alle Angaben als Text, Fotos als Anhang `foto-1.jpg` … (höchstens 6, im Browser auf 1600 px verkleinert) |
| Mailserver | `send.one.com`, Port 465, TLS ab dem ersten Byte, Anmeldung mit der vollständigen E-Mail-Adresse |
| Zugang | ausschließlich Cloudflare-Secrets `SMTP_BENUTZER` und `SMTP_PASSWORT` des Pages-Projekts |

## Wann erscheint „Anfrage gesendet“?

Die Function antwortet mit Status 200 und `{"ok": true}` **erst, nachdem der Mailserver die Nachricht angenommen hat**
(SMTP-Antwort 250 auf das Ende der Nachricht). Nur dann zeigt der Assistent „Anfrage gesendet“. In allen anderen Fällen
sieht der Besucher „Erneut senden“, „Per E-Mail senden“ und „Anrufen“, seine Eingaben bleiben erhalten:

| Status | Bedeutung |
|---|---|
| 200 `{"ok": true}` | Mailserver hat angenommen |
| 400 | Angaben ungültig (z. B. E-Mail-Adresse, PLZ, Einwilligung fehlt, Foto kein JPEG, mehr als 6 Fotos) |
| 403 / 413 / 415 | fremde Herkunft, Anfrage zu groß, kein JSON |
| 429 | zu viele Anfragen (Schutz vor Massenversand, siehe unten) |
| 502 | Mailserver hat abgelehnt (z. B. falsches Passwort, Nachricht abgelehnt) oder ist nicht erreichbar |
| 503 | Zugang nicht hinterlegt (Secrets fehlen) |
| 504 | Mailserver antwortet nicht innerhalb von 25 Sekunden |

„Per E-Mail senden“ öffnet nur das E-Mail-Programm des Besuchers (an ballout@tpm-bau.de) und zeigt nie „Anfrage
gesendet“ an.

## Absicherung in der Function

- Nur Aufrufe von der eigenen Website (Origin = eigene Domain), nur JSON, höchstens 12 MB.
- Alle Felder werden auf dem Server erneut geprüft; Steuerzeichen werden entfernt. Die E-Mail-Adresse darf keine
  Zeilenumbrüche enthalten, damit keine Kopfzeilen (z. B. `Bcc:`) eingeschleust werden können.
- Fotos nur als JPEG (geprüft am Dateianfang), nur Base64-Zeichen, höchstens 6 Stück à 4 MB.
- Absender und Empfänger sind fest; es gibt keinen Weg, an eine andere Adresse zu senden.
- Schutz vor Massenversand: je Cloudflare-Instanz höchstens 5 gültige Anfragen je IP-Adresse und 30 insgesamt in
  10 Minuten (nur im Arbeitsspeicher gezählt, nichts gespeichert). Das stoppt Skripte, die von einer Adresse aus
  senden; verteilte Angriffe über viele Adressen hält es nicht vollständig auf. Dafür wäre eine Ratenbegrenzung in
  Cloudflare (setzt voraus, dass die Domain über Cloudflare läuft) oder Cloudflare Turnstile nötig (externer Dienst,
  Datenschutzerklärung anpassen).
- Keine Zugangs- oder Kundendaten in Antworten oder Protokollen (protokolliert wird nur Schritt und SMTP-Code).
- `GET /api/anfrage` zeigt nur, ob der Zugang hinterlegt ist („Zugang hinterlegt“ / „Zugang fehlt“).

## Zugang hinterlegen (zuständige Person)

Einmal je Cloudflare-Pages-Projekt: zuerst in der Vorschau (`tpm-bau-vorschau`), später im Projekt der Live-Seite.

1. Im Cloudflare-Dashboard: **Workers & Pages → Projekt (z. B. `tpm-bau-vorschau`) → Einstellungen → Variablen und
   Geheimnisse** (Settings → Variables and Secrets), Umgebung **Produktion** (Production).
2. **Hinzufügen**, Typ **Geheimnis** (Secret):
   - `SMTP_BENUTZER` = `ballout@tpm-bau.de`
   - `SMTP_PASSWORT` = Passwort des Postfachs ballout@tpm-bau.de bei one.com
3. Speichern und **neu bereitstellen** (Secrets gelten erst für neue Bereitstellungen): Bei der Vorschau
   `npm run build && npm run paket:vorschau && node scripts/vorschau-online.mjs --deploy` (mit dem bisherigen
   Passwort über `--passwort …`), oder im Dashboard unter *Bereitstellungen* die letzte erneut bereitstellen.
4. Prüfen: `https://<projekt>.pages.dev/api/anfrage` im Browser öffnen (bei der Vorschau nach der Anmeldung) →
   **„Zugang hinterlegt“**.

Alternativ per Kommandozeile (fragt den Wert verdeckt ab, er landet nicht in der Shell-Historie):

```bash
npx wrangler@4.154.0 pages secret put SMTP_BENUTZER --project-name tpm-bau-vorschau
npx wrangler@4.154.0 pages secret put SMTP_PASSWORT --project-name tpm-bau-vorschau
```

Die Werte nie in den Code, in `.env`, in Chats oder E-Mails schreiben. Für lokale Versuche mit `wrangler pages dev`
liest Wrangler eine Datei `.dev.vars`; sie ist in `.gitignore` gesperrt.

## Testanfrage und Domain-Umstellung

1. In der Vorschau eine Testanfrage mit mindestens einem Foto senden („Anfrage gesendet“ erscheint erst nach der
   Annahme durch one.com).
2. Im Postfach ballout@tpm-bau.de prüfen: Eingang, alle Angaben, Fotos im Anhang, „Antworten“ geht an die
   Kundenadresse, nicht im Spam.
3. Erst danach die Live-Domain www.tpm-bau.de auf das Pages-Projekt umstellen (dort vorher dieselben Secrets
   hinterlegen und Schritt 1–2 wiederholen).

Hinweis Rechenzeit: Im kostenlosen Cloudflare-Tarif darf eine Function je Aufruf etwa 10 ms Rechenzeit verbrauchen
(Warten auf den Mailserver zählt nicht). Gemessen: rund 3 ms je MB Anfrage; eine Anfrage mit bis zu drei Fotos liegt
darunter, sechs große Fotos können die Grenze erreichen. Dann antwortet Cloudflare mit einem Fehler, die Website zeigt
keine Erfolgsmeldung und bietet „Per E-Mail senden“ an. Bei Bedarf den Tarif Workers Paid buchen (höheres Limit).

## Spamschutz (ohne reCAPTCHA)

1. **Honeypot**: Ein für Menschen unsichtbares Feld `website`. Ist es ausgefüllt, zeigt die Seite „Danke“, sendet aber nichts.
2. **Zeitprüfung**: Wer alle sechs Schritte in unter 5 Sekunden abschickt, wird ebenso still verworfen.
3. **Link-Begrenzung**: Höchstens zwei Links in der Beschreibung.
4. Versand nur per JavaScript, das Formular hat keine `action`.
5. `meta.ausfuellzeitSekunden` wird mitgeschickt; die Pages Function lehnt Anfragen unter 5 Sekunden ebenfalls ab.

## Daten, die das Formular sendet (JSON)

```json
{
  "typ": "anfrage",
  "version": 1,
  "gesendetAm": "2026-10-22T09:15:00.000Z",
  "kundentyp": "privat",
  "leistungen": [
    { "slug": "malerarbeiten", "label": "Malerarbeiten" },
    { "slug": "bodenlegearbeiten", "label": "Bodenlegearbeiten" }
  ],
  "details": {
    "beschreibung": "Wohnzimmer und Flur streichen, danach neuen Vinylboden verlegen.",
    "objektart": "Wohnung",
    "flaeche": 45,
    "plz": "10829",
    "ort": "Berlin-Schöneberg",
    "dringlichkeit": "zeitnah"
  },
  "termin": { "wunschtermin": "2026-11-05", "zeitfenster": "vormittags", "flexibel": false },
  "kontakt": {
    "name": "Erika Mustermann",
    "firma": "",
    "email": "erika@beispiel.de",
    "telefon": "030 123 456 78",
    "bevorzugterKontaktweg": "telefon",
    "datenschutzZugestimmt": true
  },
  "fotos": [
    { "name": "bad.jpg", "type": "image/jpeg", "size": 312345, "width": 1600, "height": 1200, "dataUrl": "data:image/jpeg;base64,…" }
  ],
  "meta": { "quelle": "https://www.tpm-bau.de/anfrage/", "sprache": "de-DE", "ausfuellzeitSekunden": 94 }
}
```

Mögliche Werte: `kundentyp` = `privat` | `gewerbe` · `dringlichkeit` = `akut` | `zeitnah` | `flexibel` ·
`zeitfenster` = `vormittags` | `nachmittags` | `egal` · `leistungen[].slug` = die zwölf Leistungs-Slugs oder `unklar`.

## Vorbelegung per Link

`/anfrage/?kunde=gewerbe&leistung=trockenbau` wählt Kundentyp und Leistung vor. Alle Leistungsseiten nutzen das.

## Tests

- `npm run test:versand`: prüft die Pages Function mit einem lokalen Test-Mailserver (52 Prüfungen) – gültige Anfrage
  inkl. Kopfzeilen, Reply-To, allen Angaben und bytegleichen Fotoanhängen, alle Ablehnungsgründe ohne Verbindung zum
  Mailserver, Begrenzung je IP-Adresse, Anmeldefehler, Ablehnung, Zeitüberschreitung, nicht erreichbarer Server – und den
  ganzen Weg im Browser inklusive Doppelklick auf „Senden“ (genau eine Nachricht):
  „Anfrage gesendet“ erscheint erst nach der Annahme durch den Mailserver; bei Fehlern bleiben die Eingaben erhalten.
- `npm run test:anfrage` (und `:handy`): das Formular selbst mit einem Test-Endpunkt (60 Prüfungen): Validierung in
  jedem Schritt, Foto-Fehler, Serverfehler, Netzwerkabbruch, Antwort ohne Bestätigung, Honeypot, Zeitprüfung,
  Vorbelegung, Gewerbe-Pflichtfeld und Betrieb mit abgeschaltetem Online-Versand.
- `npm run check:livegang -- --url https://<projekt>.pages.dev` meldet, ob im bereitgestellten Pages-Projekt der Zugang
  hinterlegt ist (bei der geschützten Vorschau mit `PRUEF_AUTH=tpm:<passwort>`).
