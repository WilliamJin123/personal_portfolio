// @ts-check
import { defineConfig } from 'astro/config';
import { readdirSync } from 'node:fs';

// prod: src/pages only (/ = the redesign). LAB=1 adds every src/lab/<name>.astro at /<name> (design variants, old landing).
/** @type {import('astro').AstroIntegration} */
const lab = {
  name: 'lab-pages',
  hooks: {
    'astro:config:setup': ({ injectRoute }) => {
      if (!process.env.LAB) return;
      for (const f of readdirSync(new URL('./src/lab/', import.meta.url)))
        if (f.endsWith('.astro')) injectRoute({ pattern: `/${f.slice(0, -6)}`, entrypoint: `./src/lab/${f}` });
    },
  },
};

export default defineConfig({
  output: 'static',
  compressHTML: true, // Astro 7's default drops the spaces between inline tags
  integrations: [lab],
  vite: { build: { cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4'] } }, // keeps -webkit-backdrop-filter for Safari 17 and older
});
