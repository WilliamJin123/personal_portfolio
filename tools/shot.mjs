// usage: node tools/shot.mjs <url> <outdir> [--reduced]
// shots: d-0..d-4 (1280x800, scrolled by viewport), m-0..m-2 (390x844); prints console errors + fps
import { chromium } from '/Users/williamjin/Documents/personal_portfolio/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
const [url, out = 'shots'] = process.argv.slice(2); const reduced = process.argv.includes('--reduced');
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const errs = [];
async function run(vp, tag, n, opts = {}) {
  const c = await b.newContext({ viewport: vp, reducedMotion: reduced ? 'reduce' : 'no-preference', ...opts });
  const p = await c.newPage();
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(`[${tag}] ${m.type()}: ${m.text().slice(0, 200)}`); });
  p.on('pageerror', e => errs.push(`[${tag}] pageerror: ${e.message.slice(0, 200)}`));
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(2500);
  await p.mouse.move(vp.width * .6, vp.height * .45); await p.waitForTimeout(200); await p.mouse.move(vp.width * .55, vp.height * .5);
  const fps = await p.evaluate(() => new Promise(r => { let f = 0; const t0 = performance.now(); const k = () => { f++; performance.now() - t0 < 2000 ? requestAnimationFrame(k) : r(Math.round(f / 2)); }; requestAnimationFrame(k); }));
  for (let i = 0; i < n; i++) {
    await p.screenshot({ path: `${out}/${tag}-${i}.png` });
    for (let k = 0; k < 8; k++) { await p.mouse.wheel(0, vp.height / 8); await p.waitForTimeout(60); }
    await p.waitForTimeout(1200);
  }
  const h = await p.evaluate(() => document.documentElement.scrollHeight);
  console.log(`${tag}: fps ${fps}, page height ${h}`);
  await c.close();
}
await run({ width: 1280, height: 800 }, 'd', 5);
await run({ width: 390, height: 844 }, 'm', 3, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await b.close();
console.log(errs.length ? errs.join('\n') : 'no console errors');
