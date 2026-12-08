// Wechselndes Wort im Einstieg der Startseite (components/WortWechsel.astro).
// Nachbau des Effekts „slide“ von React Bits RotatingText, aber ohne React und Motion: Die Bewegung läuft als
// Web-Animation (Element.animate) nur über transform und opacity und damit im Grafikprozess. Motion hatte jedes
// Bild im JavaScript berechnet; das ließ den Browser in jedem Bild Stil und Ebenen der ganzen Startseite neu
// ordnen (auf Handys rund ein Fünftel des Hauptthreads, solange das Wort im Bild war).
// Ablauf wie zuvor: altes Wort gleitet nach oben hinaus (Wörter nacheinander, 30 ms Versatz), danach gleitet das
// neue von unten herein; die blaue Fläche wächst bzw. schrumpft mit derselben Federkurve auf die neue Breite.

/** Federkurve wie bei Motion (damping 25, stiffness 300, mass 1) als CSS-linear()-Verlauf */
function feder(damping = 25, stiffness = 300, masse = 1) {
  const w0 = Math.sqrt(stiffness / masse);
  const zeta = damping / (2 * Math.sqrt(stiffness * masse));
  const wd = w0 * Math.sqrt(1 - zeta * zeta);
  const x = (t: number) => 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  // Ende, sobald die Abweichung unter 0,1 % bleibt
  const dauer = Math.log(1000 * 1.1) / (zeta * w0);
  const n = 48;
  const punkte = Array.from({ length: n + 1 }, (_, i) => +x((i / n) * dauer).toFixed(4));
  punkte[n] = 1;
  return { dauer: dauer * 1000, x, linear: `linear(${punkte.join(', ')})` };
}

const FEDER = feder();
const VERSATZ = 30; // ms je Wort
const unterstuetztLinear = typeof CSS !== 'undefined' && CSS.supports?.('animation-timing-function', 'linear(0, 1)');
const EASING = unterstuetztLinear ? FEDER.linear : 'cubic-bezier(0.22, 1.2, 0.36, 1)';

function woerter(text: string) {
  const frag = document.createDocumentFragment();
  const teile = text.split(' ');
  const elemente: HTMLElement[] = [];
  teile.forEach((wort, i) => {
    const huelle = document.createElement('span');
    huelle.className = 'text-rotate-word';
    const el = document.createElement('span');
    el.className = 'text-rotate-element';
    el.textContent = wort;
    huelle.append(el);
    elemente.push(el);
    if (i < teile.length - 1) {
      const leer = document.createElement('span');
      leer.className = 'text-rotate-space';
      leer.textContent = ' ';
      huelle.append(leer);
    }
    frag.append(huelle);
  });
  return { frag, elemente };
}

function starte(box: HTMLElement) {
  let texte: string[] = [];
  try {
    texte = JSON.parse(box.dataset.texte || '[]');
  } catch {
    return;
  }
  if (texte.length < 2) return;
  const intervall = Number(box.dataset.intervall) || 2400;
  const sr = box.querySelector<HTMLElement>('.text-rotate-sr-only');
  const inhalt = box.querySelector<HTMLElement>('.text-rotate[aria-hidden]');
  if (!sr || !inhalt) return;
  const reduziert = matchMedia('(prefers-reduced-motion: reduce)');

  let index = 0;
  let imBild = true;
  let timer = 0;
  let laeuft = false;

  const planen = () => {
    clearTimeout(timer);
    if (imBild && !laeuft) timer = window.setTimeout(weiter, intervall);
  };

  async function weiter() {
    if (laeuft) return;
    laeuft = true;
    const ruhig = reduziert.matches;
    index = (index + 1) % texte.length;
    const alt = [...inhalt!.querySelectorAll<HTMLElement>('.text-rotate-element')];
    const vorher = box.getBoundingClientRect();

    // 1. Altes Wort hinaus (bei reduzierter Bewegung nur ausblenden)
    await Promise.all(
      alt.map((el, i) =>
        el
          .animate(
            ruhig
              ? [{ opacity: 1 }, { opacity: 0 }]
              : [
                  { transform: 'translateY(0)', opacity: 1 },
                  { transform: 'translateY(-120%)', opacity: 0 },
                ],
            { duration: ruhig ? 200 : FEDER.dauer, delay: ruhig ? 0 : i * VERSATZ, easing: ruhig ? 'linear' : EASING, fill: 'forwards' },
          )
          .finished.catch(() => null),
      ),
    );

    // 2. Neues Wort einsetzen
    const { frag, elemente } = woerter(texte[index]);
    inhalt!.replaceChildren(frag);
    sr!.textContent = texte[index];
    const nachher = box.getBoundingClientRect();

    // 3. Fläche von der alten auf die neue Größe federn lassen (Skalierung wie bei Motion, Inhalt gegenskaliert)
    const sx = nachher.width ? vorher.width / nachher.width : 1;
    const sy = nachher.height ? vorher.height / nachher.height : 1;
    if (!ruhig && (Math.abs(sx - 1) > 0.005 || Math.abs(sy - 1) > 0.005)) {
      const schritte = 24;
      const box_kf: Keyframe[] = [];
      const inhalt_kf: Keyframe[] = [];
      for (let k = 0; k <= schritte; k++) {
        const t = (k / schritte) * (FEDER.dauer / 1000);
        const f = k === schritte ? 1 : FEDER.x(t);
        const x = sx + (1 - sx) * f;
        const y = sy + (1 - sy) * f;
        box_kf.push({ offset: k / schritte, transform: `scale(${x.toFixed(4)}, ${y.toFixed(4)})` });
        inhalt_kf.push({ offset: k / schritte, transform: `scale(${(1 / x).toFixed(4)}, ${(1 / y).toFixed(4)})` });
      }
      box.animate(box_kf, { duration: FEDER.dauer, easing: 'linear' });
      inhalt!.animate(inhalt_kf, { duration: FEDER.dauer, easing: 'linear' });
    }

    // 4. Neues Wort herein
    await Promise.all(
      elemente.map((el, i) =>
        el
          .animate(
            ruhig
              ? [{ opacity: 0 }, { opacity: 1 }]
              : [
                  { transform: 'translateY(100%)', opacity: 0 },
                  { transform: 'translateY(0)', opacity: 1 },
                ],
            { duration: ruhig ? 200 : FEDER.dauer, delay: ruhig ? 0 : i * VERSATZ, easing: ruhig ? 'linear' : EASING, fill: 'backwards' },
          )
          .finished.catch(() => null),
      ),
    );
    laeuft = false;
    planen();
  }

  // Außerhalb des Bildes nicht weiterwechseln
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((e) => {
      imBild = e.some((x) => x.isIntersecting);
      if (imBild) planen();
      else clearTimeout(timer);
    }).observe(box);
  }
  planen();
}

document.querySelectorAll<HTMLElement>('[data-wortwechsel]').forEach(starte);
