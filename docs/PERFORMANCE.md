# Leistung: Ursachen und Korrekturen (Dezember 2026)

Anlass: Rückmeldung „Seite hängt teilweise, Animationen laufen nicht zuverlässig, Bedienung nicht flüssig“ zur
produktiven Seite (Stand Commit `522ebeb`). Branch `claude/tpm-performance-fix`.

## Gefundene Ursachen

1. **Sicherheitsnetz schaltete alle Animationen ab (Funktionsfehler).** Der `<head>` entfernte nach 3,5 s die Klasse
   `motion`, wenn das gemeinsame Skript bis dahin nicht geladen war. Dieses Skript enthielt GSAP und ScrollTrigger
   (122 KB) und lag auf **jeder** Seite. Auf langsamen Handyverbindungen (getestet: 3G, 400 kbit/s) kam es zu spät:
   Das Gewerbe-Laufband stand als feste Liste, der Bauraum der Leistungsseiten bewegte sich nicht, beim ganzen
   Seitenaufruf. Nachgewiesen vorher auf allen drei geprüften Seiten, nachher auf keiner.
2. **Logo-Laufbänder der Startseite liefen Bild für Bild im JavaScript** (React Bits `LogoLoop`). Jedes Bild ließ den
   Browser Stil und Ebenen der ganzen Startseite neu ordnen: an der Auftraggeber-Stelle rund 330 ms Hauptthread je
   Sekunde (Handy-Profil). Bei beschäftigtem Hauptthread (Scrollen, Laden) ruckelte das Band mit.
3. **Wechselndes Gewerk im Einstieg (React Bits `RotatingText` mit Motion)**: dasselbe Muster, jeder Animationsschritt
   im JavaScript; dazu React und Motion (zusammen rund 110 KB komprimiert) schon im ersten Bildschirm.
4. **ScrollTrigger hielt auf den Leistungsseiten eine Dauerschleife** (in jedem Bild ein Durchlauf), auch wenn der
   Bauraum längst aus dem Bild gescrollt war (~30 ms/s im Handy-Profil, ohne Nutzen).
5. **Einblendung der Logo-Bänder** rechnete beim Hereinscrollen gut eine Sekunde lang jedes Logo in jedem Bild neu,
   genau während des Scrollens.
6. **Hydrieren des Laufbands beim Hereinscrollen** (`client:visible`) erzeugte auf dem Handy einen Hänger von
   ~70–80 ms mitten im Scrollen.

## Korrekturen (Gestaltung und Inhalte unverändert)

- GSAP lädt nur noch der Bauraum der Leistungsseiten (`src/scripts/raum.ts`, eingebunden von `BauRaum.astro`);
  Sichtbarkeit per IntersectionObserver statt ScrollTrigger. Das gemeinsame Skript (`motion.ts`) ist winzig.
- Das Sicherheitsnetz betrifft nur noch den Bauraum (Klasse `raum-ruhe` → fertiger Raum). Alle anderen Animationen sind
  reines CSS und laufen unabhängig vom Laden der Skripte.
- `LogoLoop`: gleichmäßige Fahrt als Web-Animation (`Element.animate`) im Grafikprozess; Hover-Abbremsen, Ziehen mit
  Schwung, Fokus und Größenänderung übernimmt wie bisher die Bildschleife und gibt danach wieder ab. Einblendung der
  sichtbaren Logos ebenfalls als Web-Animation (gleiche Dauer, Versatz und Kurve).
- Wechselndes Gewerk: `WortWechsel.astro` + `scripts/wortwechsel.ts` (ohne React/Motion), gleiche Federkurve
  (damping 25, stiffness 300 als CSS `linear()`), gleicher Ablauf (erst hinaus, dann herein, 30 ms Versatz je Wort),
  blaue Fläche federt auf die neue Breite. Bildfolgen alt/neu verglichen.
- Laufband hydriert im Leerlauf nach dem Laden (`client:idle`) statt beim Hereinscrollen.
- Bauraum: `contain: layout` (Layout je Animationsbild auf die Zeichnung begrenzt).

## Messwerte vorher/nachher

Bedingungen: gleicher Rechner, Produktions-Build lokal ausgeliefert (gzip), Chromium 1243 headless, jede Seite im
frischen Kontext (kalter Cache). Handy-Profil: 390×844, DPR 3, CPU 4-fach gedrosselt, Netz „Slow 4G“
(1,6 Mbit/s, 150 ms). „Leerlauf“ = Hauptthread-Zeit je Sekunde ohne Eingabe. Skripte: siehe unten.

| Seite (Handy) | | vorher | nachher |
|---|---|---|---|
| Startseite | Hauptthread im Ruhezustand, Einstieg | 180–216 ms/s | 20–23 ms/s |
| Startseite | Hauptthread an den Auftraggeber-Logos | 328 ms/s | 6 ms/s |
| Startseite | LCP | 2,1–2,3 s | 1,7–1,8 s |
| Startseite | übertragenes JavaScript | 167 KB | 77 KB |
| Startseite | Hänger > 50 ms beim Durchscrollen | 1 (67 ms) | 0 |
| Startseite | Hauptthread beim Scrollen (Mausrad-Folge, Trace) | 217 ms/s | 170 ms/s |
| Leistungsseiten | Hauptthread, Bauraum außer Sicht | 20–38 ms/s | 0–1 ms/s |
| Leistungsseiten | übertragenes JavaScript | 47 KB | 30 KB |
| übrige Seiten | übertragenes JavaScript | 47–53 KB | 1–7 KB |
| alle | Heap nach 30 Seitenwechseln (nach GC) | 1,1–2,2 MB, stabil | 0,8–1,9 MB, stabil |
| alle | JS-Fehler in der Konsole | keine | keine |
| 3G-Erstaufruf | Animationen aktiv (Gewerbe, Leistung, Start) | nein / nein / nein | ja / ja / ja |
| 3G-Erstaufruf | Startseite geladen nach | 9,2 s | 7,5 s |

Unverändert hoch (bewusst): der animierte Bauraum, solange er sichtbar spielt (~150–200 ms/s im gedrosselten
Handy-Profil, je Bild 5–6 ms, keine Ruckler). Desktop ohne Drosselung: Startseite im Ruhezustand 39 → 7 ms/s.

Grafiklast (A/B mit Software-Grafik, Scrollen im Einstieg): 3D-Raster und Unschärfe hinter der Kopfzeile kosten je
rund 30 % Compositing. Beides sind Gestaltungselemente; sie belasten nur die Grafikeinheit, nicht den Hauptthread,
und bleiben unverändert. Auf sehr schwachen Geräten sind sie der nächste Ansatzpunkt.

## Nicht in der Cloud-Umgebung prüfbar

Firefox und WebKit (Safari-Engine) ließen sich hier nicht installieren (Download gesperrt); geprüft wurde nur
Chromium (Desktop- und Handy-Profile). Ausstehend auf echten Geräten: iPhone/Safari, Android/Chrome, Windows/Edge,
macOS/Safari und Firefox, jeweils Startseite (Laufbänder, wechselndes Wort, Ablauf-Karten), Leistungsseite (Raum),
Gewerbe (Laufband), Anfrage-Assistent mit Foto. Eingesetzte Techniken: Web Animations API und CSS `linear()` (Chrome
113+, Safari 17.2+, Firefox 112+; ältere Browser bekommen eine kubische Kurve), IntersectionObserver.

Messskripte (nicht Teil des Projekts): Ladezeit/Leerlauf/Scrollen je Seite über das Chrome DevTools Protocol
(`Performance.getMetrics`, PerformanceObserver für LCP/Long Tasks), Traces mit Invalidierungs-Gründen.
