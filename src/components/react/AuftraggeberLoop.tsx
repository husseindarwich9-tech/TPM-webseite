// Firmen als Laufband (React Bits: LogoLoop): Auftraggeber und, in einem eigenen Band, Zulieferer.
// Original-Logo (falls vorhanden) neben dem Namen.
// Ohne Beschleunigung beim Scrollen: Das Band läuft gleichmäßig, egal wie schnell gescrollt wird.
// Unter der Maus läuft es langsamer weiter (zum Lesen), statt stehen zu bleiben; mit Tastaturfokus hält es an.
import LogoLoop from '../../react-bits/LogoLoop';

interface Props {
  namen: readonly string[];
  /** Original-Logos je Name (nur vorhandene Dateien, siehe src/data/firmenlogos.ts) */
  logos?: Record<string, { src: string; hoehe: number }>;
  /** Farbe der Randüberblendung = Hintergrund des Bandes */
  fadeOutColor?: string;
  ariaLabel?: string;
}

export default function AuftraggeberLoop({ namen, logos = {}, fadeOutColor = '#12477d', ariaLabel = 'Auftraggeber als Laufband' }: Props) {
  return (
    <LogoLoop
      logos={namen.map((n) => ({
        node: (
          <span className="client-name">
            {logos[n] && (
              <img className="client-logo" src={logos[n].src} alt="" decoding="async" style={{ height: `${logos[n].hoehe * 0.88}em` }} />
            )}
            {n}
          </span>
        ),
        title: n,
        ariaLabel: n,
      }))}
      speed={72}
      direction="left"
      logoHeight={34}
      gap={56}
      hoverSpeed={24}
      fadeOut
      fadeOutColor={fadeOutColor}
      ariaLabel={ariaLabel}
    />
  );
}
