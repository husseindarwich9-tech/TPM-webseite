// Original-Logos von Geschäftspartnern (Auftraggebern) und Zulieferern.
// Liegt unter src/assets/firmenlogos/ eine Datei mit dem Kurznamen der Firma (z. B. union-investment.svg), wird das
// Logo klein neben dem Namen gezeigt. Fehlt sie, steht nur der Name da – kein Platzhalter.
// Nur Originaldateien der Firmen verwenden, keine nachgebauten Logos. Kurznamen: siehe README.md im Logo-Ordner.
import type { ImageMetadata } from 'astro';

const dateien = import.meta.glob<{ default: ImageMetadata }>('../assets/firmenlogos/*.{svg,png,webp,jpg,jpeg}', {
  eager: true,
});

/** „SHK Bergmann & Franz“ → „shk-bergmann-franz“, „Raab Karcher“ → „raab-karcher“ */
export const kurzname = (name: string) =>
  name
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Höhe in em für optisch gleich große Logos: gleiche Fläche statt gleicher Höhe (breite Logos niedriger), begrenzt */
export const logoHoehe = (logo: { width: number; height: number }) =>
  Math.round(Math.min(1.5, Math.max(0.75, Math.sqrt(3.9 / (logo.width / logo.height)))) * 100) / 100;

export function firmenlogo(name: string): ImageMetadata | undefined {
  const k = kurzname(name);
  const treffer = Object.entries(dateien).find(([pfad]) => pfad.split('/').pop()?.replace(/\.\w+$/, '') === k);
  return treffer?.[1].default;
}
