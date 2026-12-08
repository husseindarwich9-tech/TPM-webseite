// Gemeinsames Bewegungs-Skript aller Seiten. Bewusst klein: GSAP und ScrollTrigger lädt nur der Bauraum der
// Leistungsseiten (scripts/raum.ts, eingebunden von components/BauRaum.astro). Früher steckte GSAP in diesem
// Skript und damit auf jeder Seite; auf langsamen Verbindungen kam es dann oft später als nach 3,5 s an, und das
// Sicherheitsnetz im <head> schaltete alle Animationen der Seite ab (Laufbänder standen, Raum ohne Bewegung).
// Bewusst ohne weiches Scrollen und ohne Effekte, die vom Scrollen abhängen (siehe CLAUDE.md).
const root = document.documentElement;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

if (root.classList.contains('motion') && !reduced.matches) root.classList.add('motion-ready');

// Wechselt der Nutzer zur Laufzeit auf reduzierte Bewegung: CSS-Animationen enden über die Klasse, der Bauraum
// hält sich selbst an (scripts/raum.ts).
reduced.addEventListener('change', (e) => {
  if (e.matches) root.classList.remove('motion');
});
