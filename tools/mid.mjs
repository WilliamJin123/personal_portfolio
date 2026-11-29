// usage: node tools/mid.mjs <url> <outdir> <selector>  -> t-35/t-70 (scroll into the selector), p-25/50/75 (through it); desktop + phone
import { chromium } from '/Users/williamjin/Documents/personal_portfolio/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
const [url, out, sel] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
for (const [tag, vp, o] of [['d', { width: 1280, height: 800 }, {}], ['m', { width: 390, height: 844 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
  const c = await b.newContext({ viewport: vp, ...o }); const p = await c.newPage();
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(2000);
  const [top, len] = await p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.top + scrollY, r.height]; }, sel);
  const y1 = Math.max(1, top - vp.height / 2);
  const T = process.env.T ? process.env.T.split(',').map(Number) : [0.35, 0.7]; // fractions of the scroll into the selector
  const P = process.env.P ? process.env.P.split(',').map(Number) : [0.25, 0.5, 0.75]; // fractions through it
  const stops = [...T.map((f) => [`t-${Math.round(f * 100)}`, y1 * f]), ...P.map((f) => [`p-${Math.round(f * 100)}`, y1 + len * f])];
  for (const [n, y] of stops) {
    await p.evaluate((y) => window.scrollTo(0, y), Math.round(y)); await p.waitForTimeout(1600);
    await p.screenshot({ path: `${out}/${tag}-${n}.png` });
  }
  await c.close();
}
await b.close();
