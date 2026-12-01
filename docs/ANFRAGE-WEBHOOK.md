# Anfrage-Assistent → Webhook

Der Assistent (`src/components/AnfrageAssistent.astro`, Logik in `src/scripts/anfrage.ts`) sendet jede Anfrage als
JSON per `POST` an die Adresse aus `.env`:

```
PUBLIC_ANFRAGE_WEBHOOK_URL=https://automation.example.de/webhook/tpm-anfrage
```

Ohne diese Adresse kann nichts online gesendet werden. Der Assistent sagt das dann gleich zu Beginn und bietet am Ende
den Versand über das E-Mail-Programm an (Fotos müssen Besucher dann selbst anhängen). `npm run check:livegang`
verhindert, dass ein solcher Build veröffentlicht wird.

Die URL wird beim Build in die (statische) Seite geschrieben. Verwenden Sie deshalb einen Webhook, der nur
Anfragen annimmt und sonst nichts auslösen kann.

## Anforderungen an den Webhook

- Antwortet **erst nachdem die E-Mail an ballout@tpm-bau.de vom Mailserver angenommen wurde** mit Status 200 und dem
  JSON `{"ok": true}`. Nur dann zeigt der Assistent „Anfrage gesendet“. Jede andere Antwort (anderer Status, anderer
  Inhalt, Zeitüberschreitung) gilt als Fehler: Der Besucher sieht „Erneut senden“, „Per E-Mail senden“ und
  „Anrufen“, seine Eingaben bleiben erhalten. Ein geöffnetes E-Mail-Programm („Per E-Mail senden“) zeigt nie
  „Anfrage gesendet“ an.
- **CORS**: Der Browser schickt vorher eine `OPTIONS`-Anfrage. Erlauben Sie:
  `Access-Control-Allow-Origin: https://www.tpm-bau.de`, `Access-Control-Allow-Methods: POST, OPTIONS`,
  `Access-Control-Allow-Headers: Content-Type, Accept`.
- Muss Anfragen bis ca. **10 MB** annehmen (6 Fotos à max. 1600 px als JPEG, Base64).
- Antwortzeit unter 30 Sekunden, sonst bricht der Assistent ab und zeigt einen Hinweis.

In **n8n** zum Beispiel (Reihenfolge wichtig, damit die Erfolgsmeldung erst nach dem Versand erscheint):

1. **Webhook**: Methode POST, Pfad z. B. `tpm-anfrage`, *Respond*: „Using 'Respond to Webhook' Node“, unter Options
   „Allowed Origins (CORS)“ `https://www.tpm-bau.de`.
2. **Code**: Fotos aus `fotos[].dataUrl` in Binärdaten umwandeln (Anhänge), Text der E-Mail aus allen Angaben bauen.
3. **Send Email** (SMTP-Zugang eines TPM-Postfachs): An **ballout@tpm-bau.de** (Empfänger der Anfragen, gleich wie bei
   „Per E-Mail senden“; `firma.anfrageEmail` in `src/data/firma.ts`), Antwort an (Reply-To) `kontakt.email`, damit eine
   Antwort direkt an den Kunden geht, Fotos als Anhang.
4. **Respond to Webhook** nach dem Versand: Status 200, Body `{"ok": true}`. Im Fehlerzweig (Send Email → *On Error*:
   „Continue (using error output)“) **Respond to Webhook** mit Status 502 und `{"ok": false}`.

info@tpm-bau.de bleibt die allgemeine Kontaktadresse der Website. Nach dem Aktivieren die Produktions-URL des Webhooks
in `.env` (`PUBLIC_ANFRAGE_WEBHOOK_URL`) und in `deploy/nginx.conf` (`connect-src`) eintragen und neu bauen.

## Spamschutz (ohne reCAPTCHA)

1. **Honeypot**: Ein für Menschen unsichtbares Feld `website`. Ist es ausgefüllt, zeigt die Seite „Danke“, sendet aber nichts.
2. **Zeitprüfung**: Wer alle sechs Schritte in unter 5 Sekunden abschickt, wird ebenso still verworfen.
3. **Link-Begrenzung**: Höchstens zwei Links in der Beschreibung.
4. Versand nur per JavaScript, das Formular hat keine `action`.
5. `meta.ausfuellzeitSekunden` wird mitgeschickt und kann im Workflow zusätzlich geprüft werden.

## Beispiel-Payload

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

## Test

`npm run test:anfrage` baut eine Testversion mit einem lokalen Mock-Webhook und prüft 60 Fälle: Validierung in
jedem Schritt, Foto-Fehler (Format, Größe, defekte Datei, mehr als 6), Serverfehler 500, Netzwerkabbruch,
Antwort 200 ohne Bestätigung, erfolgreichen Versand inklusive JSON-Inhalt, Honeypot, Zeitprüfung, Vorbelegung, Gewerbe-Pflichtfeld und Betrieb
ohne Webhook-URL.
