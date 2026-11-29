// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import react from '@astrojs/react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* Wörter mit Bindestrich („E-Mail“, „Gustav-Müller-Platz“) sollen nicht am Bindestrich auf zwei Zeilen verteilt
   werden. Die Schriften enthalten keinen geschützten Bindestrich (U+2011), deshalb fasst der Build solche Wörter
   im fertigen HTML in <span class="nw"> (white-space: nowrap). Der Text selbst bleibt unverändert.
   Nur Text zwischen Tags; nicht in script/style/title/textarea/option/template/svg und nicht in React-Inseln. */
const WORT = /(?<![\p{L}\p{N}@.-])[\p{L}\p{N}][\p{L}\p{N}.@]*(?:-[\p{L}\p{N}][\p{L}\p{N}.@]*)+/gu;
const ROH = ['script', 'style', 'title', 'textarea', 'option', 'template', 'svg', 'astro-island'];
/** @param {string} html */
export function ganzeWoerter(html) {
  /** @type {string | null} */
  let roh = null;
  let tiefe = 0;
  return html
    .split(/(<[^>]*>)/)
    .map((t) => {
      if (t.startsWith('<')) {
        const m = /^<(\/?)([a-zA-Z][\w-]*)/.exec(t);
        if (m) {
          const name = m[2].toLowerCase();
          if (!roh && !m[1] && ROH.includes(name) && !t.endsWith('/>')) {
            roh = name;
            tiefe = 1;
          } else if (roh === name) tiefe += m[1] ? -1 : t.endsWith('/>') ? 0 : 1;
          if (roh && tiefe === 0) roh = null;
        }
        return t;
      }
      return roh ? t : t.replace(WORT, '<span class="nw">$&</span>');
    })
    .join('');
}
/** @type {import('astro').AstroIntegration} */
const ganzeWoerterIntegration = {
  name: 'tpm-ganze-woerter',
  hooks: {
    'astro:build:done': ({ dir }) => {
      (function walk(/** @type {string} */ d) {
        for (const f of fs.readdirSync(d)) {
          const p = path.join(d, f);
          if (fs.statSync(p).isDirectory()) walk(p);
          else if (f.endsWith('.html')) fs.writeFileSync(p, ganzeWoerter(fs.readFileSync(p, 'utf8')));
        }
      })(fileURLToPath(dir));
    },
  },
};

export default defineConfig({
  site: 'https://www.tpm-bau.de',
  outDir: process.env.ASTRO_OUT_DIR || './dist',
  trailingSlash: 'always',
  // Klassen-Strategie: Scoped-Styles greifen auch, wenn eine Klasse an eine Kind-Komponente übergeben wird
  scopedStyleStrategy: 'class',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  integrations: [
    react(),
    sitemap({
      filter: (page) => !page.includes('/404'),
    }),
    ganzeWoerterIntegration,
  ],
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  devToolbar: { enabled: false },
});
