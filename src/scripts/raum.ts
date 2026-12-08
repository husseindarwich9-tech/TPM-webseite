// Bauraum der Leistungsseiten: das jeweilige Gewerk in Schleife (GSAP), nur solange der Raum im Bild ist.
// Eingebunden von components/BauRaum.astro, also nur auf Seiten mit Raum geladen.
// Kein ScrollTrigger: Einmal registriert, hält er eine Dauerschleife (requestAnimationFrame in jedem Bild) am
// Laufen. Ob der Raum sichtbar ist, meldet ein IntersectionObserver ohne jede Rechenarbeit beim Scrollen.
import { gsap } from 'gsap';
import { fokusSchleife } from './bauraum';

const root = document.documentElement;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

// Ruhebild statt Animation, wenn das Sicherheitsnetz im <head> schon gegriffen hat (Skript kam zu spät)
if (root.classList.contains('motion') && !reduced.matches && !root.classList.contains('raum-ruhe')) {
  root.classList.add('raum-bereit');
  document.querySelectorAll<SVGSVGElement>('svg[data-raum][data-focus]').forEach((svg) => {
    fokusSchleife(svg, svg.dataset.focus || '')
      // Schlägt der Aufbau fehl, bleibt der fertige Raum stehen (kein Fehler für Besucher)
      .catch(() => null)
      .then((f) => {
        if (!f) return;
        let imBild = false;
        const lauf = () => (imBild && !document.hidden ? f.schleife.play() : f.schleife.pause());
        // Sichtbar = mindestens ein Stück des Raums im Fenster (wie zuvor „top 92 %“ bis „bottom 8 %“)
        new IntersectionObserver(
          (e) => {
            imBild = e.some((x) => x.isIntersecting);
            lauf();
          },
          { rootMargin: '-8% 0px -8% 0px' },
        ).observe(svg);
        document.addEventListener('visibilitychange', lauf);
      });
  });

  reduced.addEventListener('change', (e) => {
    if (!e.matches) return;
    gsap.globalTimeline.clear();
    root.classList.remove('motion');
  });
}
