// page runtime: clock, type fit, accordion, hover plane, inline figs, smooth scroll
import Lenis from 'lenis';
import { Visuals, type Blit } from './visuals';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const phone = matchMedia('(max-width: 760px)');
const usePlane = () => finePointer.matches && !phone.matches;
const STILL_T = 4.2; // reduced motion frame

// --- clock
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZoneName: 'short' });
function tick() {
  const parts = fmt.formatToParts(new Date());
  const get = (k: string) => parts.find((p) => p.type === k)?.value ?? '';
  const s = `${get('hour')}:${get('minute')}:${get('second')} ${get('timeZoneName')}`;
  document.querySelectorAll<HTMLElement>('[data-clock]').forEach((el) => (el.textContent = s));
}
tick();
setInterval(tick, 1000);

// --- fit type to the measure; refit on font swap via RO
const fitEls = [...document.querySelectorAll<HTMLElement>('[data-fit]')];
function fitOne(el: HTMLElement) {
  const box = el.parentElement!;
  const cs = getComputedStyle(box);
  const avail = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const fs = parseFloat(getComputedStyle(el).fontSize);
  const w = el.getBoundingClientRect().width;
  if (!w || Math.abs(w - avail) < 1) return;
  el.style.fontSize = `${(fs * avail) / w}px`;
}
const fit = () => fitEls.forEach(fitOne);
fit();
const ro = new ResizeObserver(fit);
fitEls.forEach((el) => { ro.observe(el); ro.observe(el.parentElement!); });
document.fonts?.addEventListener('loadingdone', fit);

// --- accordion
const rows = [...document.querySelectorAll<HTMLElement>('[data-row]')];
let openRow: HTMLElement | null = null;
function setOpen(row: HTMLElement | null) {
  for (const r of rows) {
    const on = r === row;
    r.classList.toggle('is-open', on);
    r.querySelector('button')!.setAttribute('aria-expanded', String(on));
    const d = r.querySelector<HTMLElement>('.ig-detail')!;
    d.inert = !on;
  }
  openRow = row;
  syncTargets();
  kick();
}
rows.forEach((r) => {
  r.querySelector('button')!.addEventListener('click', () => setOpen(openRow === r ? null : r));
  r.querySelector<HTMLElement>('.ig-detail')!.inert = true;
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && openRow) { const b = openRow.querySelector('button')!; setOpen(null); b.focus(); } });

// --- gl
let vis: Visuals | null = null;
try { vis = new Visuals(usePlane()); } catch { document.documentElement.classList.add('no-gl'); }

const thumbs: Blit[] = [];
const figs = new Map<HTMLElement, Blit>();
const mk = (c: HTMLCanvasElement, id: number): Blit => ({ canvas: c, ctx: c.getContext('2d')!, id, visible: false });
rows.forEach((r) => {
  const id = Number(r.dataset.motif);
  const th = r.querySelector<HTMLCanvasElement>('.ig-thumb');
  const fg = r.querySelector<HTMLCanvasElement>('.ig-fig canvas');
  if (th) thumbs.push(mk(th, id));
  if (fg) figs.set(r, mk(fg, id));
});
const io = new IntersectionObserver((es) => {
  for (const e of es) {
    const b = thumbs.find((x) => x.canvas === e.target) ?? [...figs.values()].find((x) => x.canvas === e.target);
    if (b) b.visible = e.isIntersecting;
  }
  kick();
}, { rootMargin: '80px 0px' });
thumbs.forEach((b) => io.observe(b.canvas));
figs.forEach((b) => io.observe(b.canvas));

let targets: Blit[] = [];
let stillDone = new WeakSet<Blit>();
function syncTargets() {
  const t: Blit[] = [];
  for (const b of thumbs) if (b.visible && b.canvas.offsetWidth) t.push(b);
  if (openRow) { const f = figs.get(openRow); if (f && f.visible && f.canvas.offsetWidth) t.push(f); }
  targets = t;
}

// --- plane state
const S = { a: 0, b: 0, mix: 1, x: 0, y: 0, w: 320, h: 240, vx: 0, vy: 0, alpha: 0, reveal: 0 };
let hovered: HTMLElement | null = null;
let mx = -1, my = -1, tx = 0, ty = 0, seeded = false;
const cap = document.createElement('div');
cap.className = 'ig-cap';
cap.setAttribute('aria-hidden', 'true');
const capN = cap.appendChild(document.createElement('span'));
const capT = cap.appendChild(document.createElement('span'));
if (vis && usePlane()) document.body.appendChild(cap);

function planeSize() { S.w = Math.round(Math.min(Math.max(innerWidth * 0.27, 280), 440)); S.h = Math.round(S.w * 0.75); }
planeSize();

function setHover(row: HTMLElement | null) {
  if (row === hovered) return;
  hovered = row;
  document.documentElement.classList.toggle('ig-hovering', !!row);
  rows.forEach((r) => r.classList.toggle('is-hover', r === row));
  if (row) {
    const id = Number(row.dataset.motif);
    if (id !== S.a) {
      if (S.alpha < 0.05) { S.a = S.b = id; S.mix = 1; S.reveal = 0; }
      else { S.b = S.mix > 0.5 ? S.a : S.b; S.a = id; S.mix = 0; }
    }
    capN.textContent = `Fig. ${row.dataset.n}`;
    capT.textContent = row.dataset.cap ?? '';
  }
  kick();
}
function hitTest() {
  if (mx < 0) return;
  const el = document.elementFromPoint(mx, my);
  const row = el?.closest<HTMLElement>('[data-row]') ?? null;
  // hide over an open detail
  setHover(row && !el!.closest('.ig-detail') ? row : null);
}
const list = document.querySelector<HTMLElement>('[data-list]');
if (vis && usePlane() && list) {
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX; my = e.clientY;
    if (!seeded) { S.x = mx; S.y = my; seeded = true; }
    hitTest();
    kick();
  }, { passive: true });
  document.addEventListener('pointerleave', () => { mx = -1; setHover(null); });
}

// --- smooth scroll (fine pointer only, motion allowed)
let lenis: Lenis | null = null;
if (!reduced && finePointer.matches) {
  lenis = new Lenis({ autoRaf: true, anchors: true, lerp: 0.12 });
  lenis.on('scroll', () => { hitTest(); });
} else {
  addEventListener('scroll', () => { hitTest(); }, { passive: true });
}
document.querySelectorAll<HTMLAnchorElement>('a[href="#top"]').forEach((a) => a.addEventListener('click', (e) => {
  if (!lenis) return; e.preventDefault(); lenis.scrollTo(0);
}));

// --- loop
let raf = 0, last = 0, t0 = performance.now() - 20000, hidden = false; // start mid-cycle
let ema = 16, slow = 0;
function sizeGl() {
  if (!vis) return;
  if (usePlane()) vis.resize(innerWidth, innerHeight);
  else vis.resize(Math.max(1, ...thumbs.map((b) => b.canvas.clientWidth)), Math.max(1, ...thumbs.map((b) => b.canvas.clientHeight)));
}
sizeGl();
addEventListener('resize', () => { planeSize(); sizeGl(); syncTargets(); stillDone = new WeakSet(); kick(); });
document.addEventListener('visibilitychange', () => { hidden = document.hidden; if (!hidden) kick(); });

function kick() { if (!raf && vis && !hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }

function frame(now: number) {
  raf = 0;
  if (!vis || hidden) return;
  const dt = Math.min(now - last, 50) / 1000;
  last = now;
  const t = reduced ? STILL_T : (now - t0) / 1000;
  syncTargets();

  // dpr step-down on slow frames
  ema = ema * 0.94 + dt * 1000 * 0.06;
  if (ema > 24 && vis.dpr > 1) { if (++slow > 45) { vis.dpr = Math.max(1, vis.dpr - 0.5); slow = 0; sizeGl(); } } else slow = 0;

  // inline figs
  const blits = reduced ? targets.filter((b) => !stillDone.has(b)) : targets;
  if (blits.length) { vis.blit(blits, t); if (reduced) blits.forEach((b) => stillDone.add(b)); }

  let active = !reduced && targets.length > 0;
  if (usePlane()) {
    const on = !!hovered;
    // anchor right of cursor; flip near the edge
    const gap = 28;
    tx = mx + gap + S.w / 2; ty = my;
    if (tx + S.w / 2 > innerWidth - 12) tx = mx - gap - S.w / 2;
    ty = Math.min(Math.max(ty, S.h / 2 + 12), innerHeight - S.h / 2 - 30);
    const px = S.x, py = S.y;
    if (reduced) { S.x = tx; S.y = ty; }
    else { const k = 1 - Math.exp(-dt * 9); S.x += (tx - S.x) * k; S.y += (ty - S.y) * k; }
    const ivx = dt > 0 ? (S.x - px) / (dt * 60) : 0, ivy = dt > 0 ? (S.y - py) / (dt * 60) : 0;
    const kv = reduced ? 0 : 1 - Math.exp(-dt * 14);
    S.vx += ((reduced ? 0 : ivx) - S.vx) * (reduced ? 1 : kv);
    S.vy += ((reduced ? 0 : ivy) - S.vy) * (reduced ? 1 : kv);
    const ka = 1 - Math.exp(-dt * (on ? 12 : 9));
    S.alpha = reduced ? (on ? 1 : 0) : S.alpha + ((on ? 1 : 0) - S.alpha) * ka;
    if (!on && S.alpha < 0.01) S.alpha = 0;
    S.reveal = reduced ? 1 : Math.min(1, S.reveal + dt * (on ? 3.2 : 0));
    S.mix = reduced ? 1 : Math.min(1, S.mix + dt * 2.2);
    vis.drawPlane({ ...S, t });
    cap.style.opacity = String(S.alpha);
    cap.style.visibility = S.alpha > 0 ? 'visible' : 'hidden';
    cap.style.transform = `translate3d(${S.x - S.w / 2}px, ${S.y + S.h / 2}px, 0)`;
    cap.style.width = `${S.w}px`;
    const moving = Math.abs(S.vx) + Math.abs(S.vy) > 0.02 || Math.abs(tx - S.x) + Math.abs(ty - S.y) > 0.5;
    active = active || (!reduced && (S.alpha > 0 || on || moving));
  }
  if (active) raf = requestAnimationFrame(frame);
}
kick();
