# Bilder vom Kunden

Hier gehören die echten Fotos der TPM Bau GmbH hinein. Welche Datei wo erscheint, steht zentral in
`src/data/bilder.ts`.

| Dateiname | Wo erscheint das Foto? |
|---|---|
| `startfoto.jpg` | Startseite (groß im Abschnitt „Wer wir sind“) und „Über uns“ (Team) – Mitarbeiter im TPM-Shirt vor dem Wandgemälde |
| `leistung-<slug>.jpg`, z. B. `leistung-trockenbau.jpg` | Auf der jeweiligen Leistungsseite (erscheint automatisch) |
| `ueber-uns-team-bauplan.webp` | „Über uns“, Abschnitt „Alle Gewerke. Ein Team.“ (zwei Mitarbeiter mit Helmen und Bauplan) |
| `karriere-mitarbeitende-tpm-shirts.webp` | „Karriere“, Abschnitt „Ein Team, das zusammenarbeitet.“ (zwei Mitarbeitende in schwarzen TPM-Shirts) |
| `gewerbe-mitarbeiter-tpm-shirt.webp` | „Gewerbe“, Abschnitt „Sprechen wir über Ihr Objekt.“ (Mitarbeiter von hinten, als 4:3-Ausschnitt mit Kopf und Logo) |
| weitere (z. B. Geschäftsführer) | Dateiname in `src/data/bilder.ts` beim passenden Eintrag unter `datei` eintragen |

Danach `npm run build` ausführen. Die Fotos werden nicht bearbeitet und nur dort zugeschnitten, wo in
`src/data/bilder.ts` ein `ausschnitt` steht; der Build erzeugt verkleinerte Web-Versionen (AVIF/WebP) für schnelle
Ladezeiten.
