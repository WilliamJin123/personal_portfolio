// usage: node tools/ys.mjs <url> <outdir> <y...>  (y in viewport heights); VP=m for phone
import { chromium } from '/Users/williamjin/Documents/personal_portfolio/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
const [url, out, ...ys] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const phone = process.env.VP === 'm';
const vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: vp, ...(phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
const p = await c.newPage();
await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(2500);
for (const y of ys) {
  await p.evaluate((v) => scrollTo(0, v), Math.round(+y * vp.height));
  await p.waitForTimeout(1600);
  await p.screenshot({ path: `${out}/${phone ? 'm' : 'd'}-y${y}.png` });
}
await b.close();
