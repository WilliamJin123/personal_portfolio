// usage: node tools/at.mjs <url> <outdir> <sel...>  -> d-<i>.png / m-<i>.png with each selector near the top
import { chromium } from '/Users/williamjin/Documents/personal_portfolio/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
const [url, out, ...sels] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
for (const [tag, vp, o] of [['d', { width: 1280, height: 800 }, {}], ['m', { width: 390, height: 844 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
  const c = await b.newContext({ viewport: vp, ...o }); const p = await c.newPage();
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(2000);
  for (const [i, s] of sels.entries()) {
    await p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); scrollTo(0, r.top + scrollY - 140); }, s); await p.waitForTimeout(1600);
    await p.screenshot({ path: `${out}/${tag}-at${i}.png` });
  }
  await c.close();
}
await b.close();
