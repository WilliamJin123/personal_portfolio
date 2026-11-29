// scroll + pointer -> diorama state; reduced motion and no-GL get still images
import Lenis from 'lenis';
import { createScene, type Scene } from './scene';
import { grain } from './paper';
import { moon } from './moons';
import { ENTRIES } from './feed';

const root = document.documentElement;
const reduce = root.classList.contains('rm');
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll(s)) as T[];
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// css grain: same tile as the GL paper, as ink at low alpha
{
  const src = grain(), n = src.width, c = document.createElement('canvas'); c.width = c.height = n;
  const sd = src.getContext('2d')!.getImageData(0, 0, n, n).data, x = c.getContext('2d')!, d = x.createImageData(n, n);
  for (let i = 0; i < sd.length; i += 4) { const v = (sd[i] - 128) / 128; d.data[i] = v > 0 ? 255 : 43; d.data[i + 1] = v > 0 ? 255 : 40; d.data[i + 2] = v > 0 ? 255 : 64; d.data[i + 3] = Math.abs(v) * 60; }
  x.putImageData(d, 0, 0);
  root.style.setProperty('--grain', `url(${c.toDataURL()})`);
}

const moonCuts = ENTRIES.map((e, i) => moon(e.id, i));
const slots = $$('.slot');
// moons as images: reduced motion, no GL, and the phone feed (a paper sheet over the scene)
const imgs = slots.map((s) => s.querySelector('img')!);
let filled = false;
const fill = () => { if (filled) return; filled = true; imgs.forEach((img, i) => { if (moonCuts[i]) img.src = moonCuts[i].c.toDataURL(); }); };
const stills = () => { fill(); root.classList.add('imgs'); };

const canvas = $<HTMLCanvasElement>('#gl');
let sc: Scene | null = null;
try { sc = createScene(canvas, moonCuts); } catch { root.classList.add('no-gl'); }
if (!sc || reduce) stills();

const mq = matchMedia('(max-width: 760px)');
const header = $('.top');
let W = innerWidth, H = innerHeight, mobile = mq.matches;
let titles: number[] = [], slotPos: { x: number; y: number }[] = [], sheetTop = 0, sheetBot = 0, feedTop = 0, maxScroll = 1;
const maxDpr = Math.min(devicePixelRatio || 1, 2);
let dpr = mobile ? Math.min(maxDpr, 1.75) : maxDpr;

function measure() {
  W = innerWidth; H = reduce ? Math.max(innerHeight, 560) : innerHeight; mobile = mq.matches;
  root.classList.toggle('phone', mobile);
  if (mobile) fill();
  const y0 = scrollY;
  titles = $$('.entry h3').map((el) => { const r = el.getBoundingClientRect(); return r.top + y0 + r.height / 2; });
  slotPos = slots.map((s) => { const r = s.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + y0 + r.height / 2 }; });
  const sh = $('.sheet').getBoundingClientRect(); sheetTop = sh.top + y0; sheetBot = sh.bottom + y0;
  feedTop = $('.feed').getBoundingClientRect().top + y0;
  maxScroll = Math.max(1, root.scrollHeight - innerHeight);
  const col = $('.entry')?.getBoundingClientRect().left ?? W * 0.45;
  sc?.resize(W, H, reduce ? Math.min(maxDpr, 1.5) : dpr, mobile, col);
}

const pointer = { x: 0, y: 0, sx: 0, sy: 0, cx: 0, cy: 0, has: false };
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  pointer.has = true; pointer.cx = e.clientX; pointer.cy = e.clientY;
  pointer.x = (e.clientX / W) * 2 - 1; pointer.y = (e.clientY / H) * 2 - 1;
}, { passive: true });

const state = (sy: number, t: number) => {
  const turns = Math.max(1, Math.round((0.0007 * maxScroll) / (Math.PI * 2)));
  // phone: feed + index are one paper stack over a still hero; the scene swaps to contact under it
  const c = mobile ? ss(feedTop + H, Math.max(feedTop + H + 1, sheetBot - H), sy) : ss(sheetTop, Math.max(sheetTop + 1, sheetBot - H), sy);
  return {
    t, c, a: mobile ? 0 : ss(H * 0.02, H * 0.72, sy),
    rot: (turns * Math.PI * 2 * sy) / maxScroll,
    px: pointer.sx, py: pointer.sy,
    aim: pointer.has ? { x: pointer.cx, y: pointer.cy } : null,
    rocketT: 0.8 + 0.2 * ss(0, H * 0.6, sy) - 0.25 * c,
    rocketOn: Math.max(1 - (mobile ? ss(H * 0.1, H * 0.45, sy) : ss(H * 0.3, H * 0.75, sy)), c),
    moonY: titles.map((y) => y - sy),
    slots: slotPos.map((p) => ({ x: p.x, y: p.y - sy })),
    lift: mobile ? Math.min(sy, H) * (1 - c) : 0,
  };
};

if (reduce || !sc) {
  // one still frame of the hero
  const draw = () => { measure(); if (sc) { sc.frame(state(0, 0), 0); sc.render(); } };
  draw();
  addEventListener('resize', draw);
  document.fonts?.ready.then(draw);
  const onScroll = () => header.classList.toggle('solid', scrollY > 24);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
} else {
  measure();
  addEventListener('resize', measure);
  new ResizeObserver(() => measure()).observe(document.body);
  const lenis = new Lenis({ anchors: true, lerp: 0.1 });
  let visible = !document.hidden, last = performance.now(), t = 0, frames = 0, slow = 0, solid = false;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });

  const loop = (now: number) => {
    requestAnimationFrame(loop);
    lenis.raf(now);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!visible) return;
    const sy = lenis.animatedScroll ?? scrollY;
    const sol = sy > 24;
    if (sol !== solid) { header.classList.toggle('solid', sol); solid = sol; }
    if (mobile) {
      // phone moons swing a little as they pass
      for (let i = 0; i < imgs.length; i++) {
        const dy = (slotPos[i]?.y ?? 0) - sy - H * 0.45;
        if (Math.abs(dy) > H) continue;
        imgs[i].style.transform = `translateX(${((dy / H) * 18).toFixed(1)}px) rotate(${((dy / H) * -50).toFixed(1)}deg)`;
      }
    }
    if (sy >= (mobile ? feedTop : sheetTop) && sy + H <= sheetBot) return; // paper covers the scene
    t += dt;
    const k = 1 - Math.exp(-dt * 4);
    pointer.sx += (pointer.x - pointer.sx) * k; pointer.sy += (pointer.y - pointer.sy) * k;
    sc!.frame(state(sy, t), dt);
    sc!.render();
    // step DPR down on slow frames
    frames++; if (dt > 0.021) slow++;
    if (frames >= 60) { if (slow > 20 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); measure(); } frames = slow = 0; }
  };
  requestAnimationFrame(loop);
}
