import Lenis from 'lenis';
import { descend, minimum, loss, STEPS } from './field';
import { createRenderer, type Rect } from './gl';

const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phoneQ = matchMedia('(max-width: 860px)');
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string) => [...document.querySelectorAll(s)] as T[];

// ---- descent: precomputed true heavy-ball steps on L(θ)
const path = descend();
const min = minimum();
// converged: L − L* stays under the readout's last digit from here on
let conv = path.length - 1;
while (conv > 0 && path[conv - 1].l - min.l < 5e-5) conv--;

// ---- clock
const clock = $('#clock');
const fmtT = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const tick = () => { clock.textContent = fmtT.format(new Date()); };
tick(); setInterval(tick, 1000);

// ---- fit big type to its cell
function fitAll() {
  const groups: Record<string, [HTMLElement, number][]> = {};
  for (const el of $$<HTMLElement>('[data-fit]')) {
    if (!el.offsetParent) continue;
    const span = el.firstElementChild as HTMLElement;
    const host = el.closest('[style*="--max"], .pt, .mail, .name') as HTMLElement | null;
    const max = parseFloat(getComputedStyle(host || el).getPropertyValue('--max')) || 1e4;
    span.style.fontSize = '100px';
    const w = span.getBoundingClientRect().width;
    const cs = getComputedStyle(el);
    const avail = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    span.style.fontSize = '';
    const px = Math.min(max, (100 * avail) / w * 0.995);
    el.style.fontSize = px + 'px';
    const g = el.dataset.fit; if (g) (groups[g] ||= []).push([el, px]);
  }
  // a group shares the smallest fit
  for (const list of Object.values(groups)) { const m = Math.min(...list.map((x) => x[1])); for (const [el] of list) el.style.fontSize = m + 'px'; }
}
fitAll();
document.fonts.ready.then(() => { fitAll(); dirty = true; });
let lastW = innerWidth;
new ResizeObserver(() => { if (innerWidth !== lastW) { lastW = innerWidth; fitAll(); } }).observe(document.body);

// ---- plates: hover or tap reveals facts; open plates run their motif
interface Mo { el: HTMLCanvasElement; ctx: CanvasRenderingContext2D; m: number; vis: boolean; need: boolean; open: number; t: number }
const motifs: Mo[] = [];
for (const plate of $$('.plate')) {
  const btn = plate.querySelector('button')!;
  const cv = plate.querySelector('canvas.mo') as HTMLCanvasElement;
  const mo: Mo = { el: cv, ctx: cv.getContext('2d')!, m: +cv.dataset.m!, vis: false, need: true, open: 0, t: 0 };
  motifs.push(mo);
  const set = () => {
    const on = plate.classList.contains('open') || plate.matches(':hover') || plate.matches(':focus-within');
    mo.open = on ? 1 : 0; dirty = true;
  };
  btn.addEventListener('click', () => {
    const on = plate.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(on));
    set();
  });
  plate.addEventListener('pointerenter', set); plate.addEventListener('pointerleave', () => requestAnimationFrame(set));
  plate.addEventListener('focusin', set); plate.addEventListener('focusout', () => requestAnimationFrame(set));
}
const io = new IntersectionObserver((es) => {
  for (const e of es) { const mo = motifs.find((m) => m.el === e.target)!; mo.vis = e.isIntersecting; if (mo.vis) dirty = true; }
}, { rootMargin: '200px 0px' });
motifs.forEach((m) => io.observe(m.el));

// ---- readouts
const ro = (k: string) => $$(`[data-ro="${k}"]`);
const R = { step: ro('step'), stepN: ro('step-n'), loss: ro('loss'), lossN: ro('loss-n'), grad: ro('grad'), gradN: ro('grad-n'), theta: ro('theta'), state: ro('state') };
const sgn = (v: number) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(3);
const setAll = (els: HTMLElement[], s: string) => { for (const e of els) if (e.textContent !== s) e.textContent = s; };
let lastK = -1;
function readout(k: number) {
  if (k === lastK) return; lastK = k;
  const s = path[k], st = String(k).padStart(3, '0') + '/' + STEPS;
  const l = (s.l - min.l).toFixed(4), g = s.g.toFixed(4);
  setAll(R.step, 'Step ' + st); setAll(R.stepN, st);
  setAll(R.loss, 'L ' + l); setAll(R.lossN, l);
  setAll(R.grad, '‖∇L‖ ' + g); setAll(R.gradN, g);
  setAll(R.theta, `(${sgn(s.x)}, ${sgn(s.y)})`);
  setAll(R.state, k >= conv ? `Converged at ${conv}` : k === 0 ? 'At θ₀' : 'Descending');
}

// ---- GL
const canvas = $<HTMLCanvasElement>('#gl');
let r: ReturnType<typeof createRenderer> = null;
try { r = createRenderer(canvas); } catch (e) { r = null; }
const winHero = $('#win-hero'), winDock = $('#win-dock'), dock = $('#dock');
const mini = $<HTMLCanvasElement>('#mini'), miniCtx = mini.getContext('2d')!;
const mk0 = $('#mk0'), mk1 = $('#mk1'), tag = $('#tag');

let dirty = true;
let dprMax = Math.min(devicePixelRatio || 1, 2), dpr = dprMax;
function size() {
  const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  dirty = true;
}
size();
addEventListener('resize', size);

// domain: fit [-R, R]² into a rect ("contain"); css px
type Dom = { cx: number; cy: number; s: number };
const fit = (b: DOMRect, Rr: number): Dom => ({ cx: b.left + b.width / 2, cy: b.top + b.height / 2, s: (2 * Rr) / Math.min(b.width, b.height) });
const toPx = (d: Dom, x: number, y: number) => [d.cx + x / d.s, d.cy - y / d.s];

// cursor press
const cur = { x: 9, y: 9, tx: 9, ty: 9, d: 0, td: 0, over: null as HTMLElement | null, down: false, px: 0, py: 0 };
let dom: Dom = { cx: 0, cy: 0, s: 1 };
for (const w of [winHero, winDock]) {
  w.addEventListener('pointermove', (e) => { cur.over = w; cur.px = e.clientX; cur.py = e.clientY; cur.td = rm ? 0 : cur.down ? 0.82 : 0.5; dirty = true; });
  w.addEventListener('pointerleave', () => { cur.over = null; cur.td = 0; cur.down = false; dirty = true; });
  w.addEventListener('pointerdown', (e) => { cur.down = true; cur.over = w; cur.px = e.clientX; cur.py = e.clientY; cur.td = rm ? 0 : 0.82; dirty = true; });
  w.addEventListener('pointerup', () => { cur.down = false; cur.td = cur.over && !rm ? 0.5 : 0; dirty = true; });
}

// lenis (not under reduced motion)
let lenis: Lenis | null = null;
if (!rm) {
  lenis = new Lenis({ autoRaf: false, anchors: true, lerp: 0.12 });
  lenis.on('scroll', () => { dirty = true; });
}
addEventListener('scroll', () => { dirty = true; }, { passive: true });

const vis = (b: DOMRect) => Math.max(0, Math.min(b.bottom, innerHeight) - Math.max(b.top, 0)) * Math.max(0, Math.min(b.right, innerWidth) - Math.max(b.left, 0));
const smooth = (x: number) => x * x * (3 - 2 * x);

function overlay(d: Dom, sf: number) {
  const k = Math.floor(sf), f = sf - k;
  const nSeg = k, nTick = k + 1;
  const n = (nSeg + nTick + 2) * 6;
  const v = r!.ensure(n);
  let o = 0;
  const H = canvas.height;
  const P = (x: number, y: number) => { const [a, b] = toPx(d, x, y); return [a * dpr, H - b * dpr]; };
  const quad = (ax: number, ay: number, bx: number, by: number, hw: number, kind: number) => {
    let nx = -(by - ay), ny = bx - ax; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const pts = [[ax + nx * hw, ay + ny * hw, 0, hw], [ax - nx * hw, ay - ny * hw, 0, -hw], [bx + nx * hw, by + ny * hw, 0, hw], [bx - nx * hw, by - ny * hw, 0, -hw]];
    for (const i of [0, 1, 2, 2, 1, 3]) { const p = pts[i]; v[o++] = p[0]; v[o++] = p[1]; v[o++] = p[2]; v[o++] = p[3]; v[o++] = kind; }
  };
  const sprite = (cx: number, cy: number, rad: number, kind: number) => {
    const e = rad + 1.5, u = e / rad;
    const pts = [[cx - e, cy - e, -u, -u], [cx + e, cy - e, u, -u], [cx - e, cy + e, -u, u], [cx + e, cy + e, u, u]];
    for (const i of [0, 1, 2, 2, 1, 3]) { const p = pts[i]; v[o++] = p[0]; v[o++] = p[1]; v[o++] = p[2]; v[o++] = p[3]; v[o++] = kind; }
  };
  const hw = 0.6 * dpr + 1;
  for (let i = 0; i < nSeg; i++) { const a = P(path[i].x, path[i].y), b = P(path[i + 1].x, path[i + 1].y); quad(a[0], a[1], b[0], b[1], hw, 0); }
  // partial segment to the live point
  let px = path[k].x, py = path[k].y;
  if (k < STEPS && f > 0) { px += (path[k + 1].x - px) * f; py += (path[k + 1].y - py) * f; const a = P(path[k].x, path[k].y), b = P(px, py); quad(a[0], a[1], b[0], b[1], hw, 0); }
  const small = d.s > 0.015; // mini map: skip ticks
  if (!small) for (let i = 0; i < nTick; i++) { const a = P(path[i].x, path[i].y); sprite(a[0], a[1], 1.7 * dpr, 1); }
  const m = P(min.x, min.y); sprite(m[0], m[1], (small ? 5 : 9) * dpr, 3);
  const c = P(px, py); sprite(c[0], c[1], (small ? 3.5 : 6) * dpr, 2);
  return o / 5;
}

let last = performance.now(), slow = 0, fast = 0;
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  lenis?.raf(now);
  // spring the press; follow the pointer
  if (cur.over) {
    const tx = (cur.px - dom.cx) * dom.s, ty = -(cur.py - dom.cy) * dom.s;
    cur.tx = tx; cur.ty = ty;
  }
  if (Math.abs(cur.td - cur.d) > 1e-3 || Math.hypot(cur.tx - cur.x, cur.ty - cur.y) > 1e-4) {
    const a = 1 - Math.exp(-dt * 9);
    cur.d += (cur.td - cur.d) * a;
    if (cur.d < 0.02 && cur.td === 0) { cur.x = cur.tx; cur.y = cur.ty; } else { cur.x += (cur.tx - cur.x) * (1 - Math.exp(-dt * 14)); cur.y += (cur.ty - cur.y) * (1 - Math.exp(-dt * 14)); }
    dirty = true;
  }
  let anim = false;
  for (const m of motifs) if (m.open && m.vis && !rm) { m.t += dt; m.need = true; anim = true; }
  if (anim) dirty = true;
  if (dirty && r) { render(); dirty = false; }
  // adaptive dpr: step down on sustained slow frames
  if (dirty || anim) {
    if (dt > 0.024) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 30 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); slow = 0; size(); }
  }
  void fast;
  requestAnimationFrame(frame);
}

function render() {
  const phone = phoneQ.matches;
  const bh = winHero.getBoundingClientRect(), bd = winDock.getBoundingClientRect();
  const hv = vis(bh) / Math.max(1, bh.width * bh.height);
  let t = smooth(Math.min(1, Math.max(0, (1 - hv) / 0.9)));
  if (rm) t = hv > 0.15 ? 0 : 1;
  if (phone) t = 0;
  if (phone) dock.classList.toggle('on', hv < 0.35);
  const dh = fit(bh, phone ? 1.2 : 1.06), dd = fit(bd, 1.14);
  dom = { cx: dh.cx + (dd.cx - dh.cx) * t, cy: dh.cy + (dd.cy - dh.cy) * t, s: Math.exp(Math.log(dh.s) + (Math.log(dd.s) - Math.log(dh.s)) * t) };

  // scroll → steps
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const y = lenis ? lenis.scroll : scrollY;
  const sf = rm ? STEPS : Math.min(STEPS, Math.max(0, (y / max) * STEPS));
  readout(Math.round(sf));

  // motifs first: they borrow the drawing buffer, then the landscape overwrites it
  for (const m of motifs) {
    if (!m.vis || !m.need) continue;
    const b = m.el.getBoundingClientRect();
    const md = Math.min(dpr, 2);
    const w = Math.min(canvas.width, Math.round(b.width * md)), h = Math.min(canvas.height, Math.round(b.height * md));
    if (w < 2 || h < 2) continue;
    if (m.el.width !== w || m.el.height !== h) { m.el.width = w; m.el.height = h; }
    r!.drawMotif(m.m, m.t + 2.0, w, h, md);
    m.ctx.clearRect(0, 0, w, h);
    m.ctx.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
    m.need = false;
  }

  const rects: Rect[] = [];
  const H = canvas.height;
  for (const b of [bh, bd]) {
    if (vis(b) <= 0) continue;
    if (b === bd && phone) continue;
    const x0 = Math.max(0, Math.floor(b.left * dpr)), x1 = Math.min(canvas.width, Math.ceil(b.right * dpr));
    const y0 = Math.max(0, Math.floor(H - b.bottom * dpr)), y1 = Math.min(H, Math.ceil(H - b.top * dpr));
    if (x1 > x0 && y1 > y0) rects.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
  }
  // phone: dock sits above the page, so its mini map is a copy, not a window
  r!.clear();
  if (phone && dock.classList.contains('on')) {
    const b = mini.getBoundingClientRect();
    const w = Math.round(b.width * dpr), h = Math.round(b.height * dpr);
    if (w > 2 && h > 2) {
      if (mini.width !== w || mini.height !== h) { mini.width = w; mini.height = h; }
      const md: Dom = { cx: w / 2 / dpr, cy: (H - h / 2) / dpr, s: (2 * 1.12) / Math.min(b.width, b.height) };
      const n = overlay(md, sf);
      r!.drawLand([{ x: 0, y: 0, w, h }], [w / 2, h / 2, md.s / dpr], [0, 0, 0], min.l, dpr, r!.ensure(0), n);
      miniCtx.clearRect(0, 0, w, h);
      miniCtx.drawImage(canvas, 0, H - h, w, h, 0, 0, w, h);
      r!.clear();
    }
  }
  const nOv = overlay(dom, sf);
  r!.drawLand(rects, [dom.cx * dpr, H - dom.cy * dpr, dom.s / dpr], [cur.x, cur.y, cur.d], min.l, dpr, r!.ensure(0), nOv);

  // labels for θ₀ and θ* (big windows only)
  const showMk = hv > 0 || !phone;
  const p0 = toPx(dom, path[0].x, path[0].y), p1 = toPx(dom, min.x, min.y);
  const wr = (t < 0.5 ? bh : bd).right;
  const flip = p0[0] + 110 > wr;
  mk0.style.transform = `translate(${flip ? p0[0] - 10 - mk0.offsetWidth : p0[0] + 10}px, ${p0[1] - 18}px)`;
  mk1.style.transform = `translate(${p1[0] + 14}px, ${p1[1] + 6}px)`;
  mk0.classList.toggle('on', showMk); mk1.classList.toggle('on', showMk);
  // cursor tag: read the landscape under the pointer
  if (cur.over) {
    const x = (cur.px - dom.cx) * dom.s, yy = -(cur.py - dom.cy) * dom.s;
    tag.textContent = `θ (${sgn(x)}, ${sgn(yy)})  L ${(loss(x, yy) - min.l).toFixed(3)}`;
    tag.style.transform = `translate(${Math.min(cur.px + 24, innerWidth - 240)}px, ${cur.py + 26}px)`;
    tag.classList.add('on');
  } else tag.classList.remove('on');
}

document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); dirty = true; } });
requestAnimationFrame(frame);
