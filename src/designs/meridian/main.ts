// lenis scroll, line reveals, sticky index (indicator, counter), aurora look per project
import Lenis from 'lenis';
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import * as THREE from 'three';
import { createScene, type MeridianScene, type Look } from './scene';
import { readTone } from '../tones';

gsap.registerPlugin(SplitText);

const root = document.documentElement;
const reduce = root.classList.contains('rm');
const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => el.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => Array.from(el.querySelectorAll(s)) as T[];
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const pad = (n: number) => String(n).padStart(2, '0');
const mq = matchMedia('(max-width: 760px)');
let mobile = mq.matches;

// clock
{
  const el = $('#clock');
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', hour12: false, timeZoneName: 'short' });
  const tick = () => { el.textContent = fmt.format(new Date()).replace(',', ''); };
  tick(); setInterval(tick, 15000);
}

// grain tile
{
  const c = document.createElement('canvas'); c.width = c.height = 180;
  const x = c.getContext('2d')!; const d = x.createImageData(180, 180);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0);
  $('.grain').style.backgroundImage = `url(${c.toDataURL()})`;
}

// scene
const canvas = $<HTMLCanvasElement>('#gl');
let sc: MeridianScene | null = null;
try { sc = createScene(canvas, mobile); } catch { root.classList.add('no-gl'); }
// tone: ?tone=rose|crimson|ember; none keeps the page's own colours
const tone = readTone();
if (tone) { sc?.setStreak({ color: tone.streak, at: tone.streakAt }); root.style.setProperty('--acc', tone.accent); root.classList.add('toned'); }
// weave overlay: ribbon parts in front of the name, added over its letters
const weave = $<HTMLCanvasElement>('.weave');
const wctx = sc ? weave.getContext('2d') : null;
const nameEl = $('.name');

// --- looks: hero, one per project, then sections ---
const TINT = [
  { low: '#a4f0d4', high: '#b6b4ff', warm: 0.12 }, // mint
  { low: '#c6b6ff', high: '#e8b4ee', warm: 0.4 }, // lilac
  { low: '#ffc0cc', high: '#c8b2ff', warm: 0.85 }, // rose
];
const pjs = $$('.pj');
const ixRows = $$<HTMLAnchorElement>('.ix-row');
const kinds = pjs.map((p) => (p.querySelector('.pj-meta .mk')?.textContent ?? '').replace(/^\d+/, '').split(',')[0].trim());
type Stop = { el: HTMLElement; sec: number; pj: number; low: string; high: string; warm: number; amt?: number; dim: number; calm: number; lift: number; yaw: number; top: number };
const stops: Stop[] = [];
stops.push({ el: $('.hero'), sec: 0, pj: -1, low: '#a3f0d2', high: '#c2aeff', warm: 0.3, dim: 1, calm: 0, lift: 0, yaw: 0, top: 0 });
pjs.forEach((el, i) => {
  const t = TINT[i % TINT.length];
  stops.push({ el: i === 0 ? $('#work') : el, sec: 1, pj: i, ...t, dim: 0.52, calm: 0.7, lift: 0.1 + 0.04 * Math.sin(i * 1.3), yaw: -0.34 + (0.68 * i) / Math.max(1, pjs.length - 1), top: 0 });
});
stops.push({ el: $('#experience'), sec: 2, pj: -1, low: '#c4b6ff', high: '#eab4ea', warm: 0.45, dim: 0.6, calm: 0, lift: 0.17, yaw: 0.42, top: 0 });
stops.push({ el: $('#about'), sec: 3, pj: -1, low: '#d6b8ff', high: '#ffb8d0', warm: 0.75, dim: 0.55, calm: 0, lift: 0.24, yaw: 0.1, top: 0 });
stops.push({ el: $('#contact'), sec: 4, pj: -1, low: '#ffc4cc', high: '#cdb4ff', warm: 0.9, dim: 0.8, calm: 0, lift: 0.03, yaw: -0.08, top: 0 });
// tone: one palette for every stop; streak share varies a little per project
if (tone) stops.forEach((st) => {
  st.low = tone.low; st.high = tone.high; st.warm = 0;
  st.amt = tone.streakAmt * (st.pj >= 0 ? 0.7 + 0.3 * ((st.pj * 5) % 3) / 2 : st.sec === 4 ? 1.1 : 1);
});
const C = stops.map((s) => ({ low: new THREE.Color(s.low), high: new THREE.Color(s.high) }));
const SECS = ['Index', '01  Work', '02  Experience', '03  About', '04  Contact'];
const SEC_ID = ['top', 'work', 'experience', 'about', 'contact'];

let W = innerWidth, H = innerHeight, docH = 1;
const maxDpr = Math.min(devicePixelRatio || 1, 2);
let dpr = mobile ? Math.min(maxDpr, 1.5) : maxDpr;
const abs = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;

// name: one line across the measure (phone: stacked, widest word across)
const name = $('.name');
function fitName() {
  name.style.setProperty('--fs', '100px');
  const words = $$('.nw', name);
  const avail = name.clientWidth;
  const rs = words.map((w) => { const r = document.createRange(); r.selectNodeContents(w); return r.getBoundingClientRect(); });
  const wide = mobile ? Math.max(...rs.map((r) => r.width)) : rs[rs.length - 1].right - rs[0].left;
  name.style.setProperty('--fs', `${clamp((100 * avail) / Math.max(1, wide) * 0.99, 48, 420).toFixed(2)}px`);
}

let pjTop: number[] = [], pjEnd = 0;
function tops() {
  stops.forEach((s) => { s.top = abs(s.el); });
  pjTop = pjs.map(abs);
  const last = pjs[pjs.length - 1];
  pjEnd = abs(last) + last.offsetHeight;
  docH = document.documentElement.scrollHeight;
}
function measure() {
  W = innerWidth; H = innerHeight;
  mobile = mq.matches;
  tops();
  sc?.setDpr(dpr); sc?.resize(W, H); sc?.setHorizon(mobile ? 1.0 : 1.03);
  root.style.setProperty('--dx', `${$('.details').getBoundingClientRect().left - 8}px`);
  weave.width = canvas.width; weave.height = canvas.height; // same pixel grid as gl: 1:1 copy
}
// name box, viewport px; null once the hero is gone
let weaveOn = true;
function wrect() {
  if (!wctx) return null;
  // phone: the ribbon wraps "William", the long line
  const r = (mobile ? nameEl.querySelector('.nw')! : nameEl).getBoundingClientRect();
  if (r.bottom < 0 || r.top > H) { if (weaveOn) { wctx.clearRect(0, 0, weave.width, weave.height); weaveOn = false; } return null; }
  weaveOn = true;
  const pad = r.height * 0.06;
  return { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 };
}

// look at scroll y: blend between stops
const look: Look = { low: new THREE.Color(), high: new THREE.Color(), warm: 0, dim: 1, calm: 0, amt: 0 };
const want = { low: new THREE.Color(), high: new THREE.Color(), warm: 0, dim: 1, calm: 0, amt: 0, lift: 0, yaw: 0 };
let lift = 0, yaw = 0;
function target(y: number) {
  const f = y + H * 0.5;
  let k = 0;
  for (let i = 0; i < stops.length; i++) if (f >= stops[i].top) k = i;
  const n = Math.min(k + 1, stops.length - 1);
  const a = stops[k], b = stops[n];
  const t = n === k ? 0 : ss(b.top - H * 0.4, b.top + H * 0.1, f);
  want.low.copy(C[k].low).lerp(C[n].low, t); want.high.copy(C[k].high).lerp(C[n].high, t);
  want.warm = a.warm + (b.warm - a.warm) * t; want.dim = a.dim + (b.dim - a.dim) * t;
  want.amt = (a.amt ?? 0) + ((b.amt ?? 0) - (a.amt ?? 0)) * t;
  const ca = mobile ? 0 : a.calm, cb = mobile ? 0 : b.calm;
  want.calm = ca + (cb - ca) * t;
  want.lift = a.lift + (b.lift - a.lift) * t; want.yaw = a.yaw + (b.yaw - a.yaw) * t;
  return stops[t > 0.5 ? n : k].sec;
}
function ease(dt: number) {
  const e = dt < 0 ? 1 : 1 - Math.exp(-dt * 2.4);
  look.low.lerp(want.low, e); look.high.lerp(want.high, e);
  look.warm += (want.warm - look.warm) * e; look.dim += (want.dim - look.dim) * e; look.calm += (want.calm - look.calm) * e; look.amt += (want.amt - look.amt) * e;
  lift += (want.lift - lift) * e; yaw += (want.yaw - yaw) * e;
}
// ui accent follows the aurora's low edge
let accHex = '';
function accent() {
  if (tone) return;
  const h = `#${look.low.getHexString()}`;
  if (h !== accHex) { accHex = h; root.style.setProperty('--acc', h); }
}

// --- index: active project, reading progress, indicator, counter ---
const ix = $('.ix'), ind = $('.ix-ind');
const digits = $$('.dg-r');
const cntk = $('#cntk'), ibn = $('#ibn'), ibt = $('#ibt'), ibp = $('#ibp');
const flab = $('#flab'), fcnt = $('#fcnt'), fbar = $('#fbar');
const navs = $$<HTMLAnchorElement>('.f-nav a[href^="#"]');
let act = -1, sec = -1;
const indS = { top: 0, bot: 0, init: false };
function activeAt(y: number) {
  const f = y + H * (mobile ? 0.36 : 0.42);
  let k = 0;
  for (let i = 0; i < pjTop.length; i++) if (f >= pjTop[i]) k = i;
  const end = k + 1 < pjTop.length ? pjTop[k + 1] : pjEnd;
  return { k, p: clamp((f - pjTop[k]) / Math.max(1, end - pjTop[k])) };
}
function setActive(k: number) {
  if (k === act) return;
  act = k;
  ixRows.forEach((r, i) => { r.classList.toggle('on', i === k); if (i === k) r.setAttribute('aria-current', 'true'); else r.removeAttribute('aria-current'); });
  const s = pad(k + 1);
  digits.forEach((d, i) => { d.style.transform = `translateY(${-Number(s[i]) * 10}%)`; });
  cntk.textContent = KIND_OF(k);
  ibn.textContent = s; ibt.textContent = ixRows[k].querySelector('.ix-t')!.textContent ?? '';
}
const KIND_OF = (k: number) => kinds[k] || '';
function indicator(dt: number, p: number) {
  const row = ixRows[act]?.parentElement;
  if (!row) return;
  const t = row.offsetTop, b = t + row.offsetHeight;
  if (!indS.init || dt < 0) { indS.top = t; indS.bot = b; indS.init = true; }
  else {
    const down = t > indS.top;
    const fast = 1 - Math.exp(-dt * 16), slow = 1 - Math.exp(-dt * 9);
    indS.top += (t - indS.top) * (down ? slow : fast);
    indS.bot += (b - indS.bot) * (down ? fast : slow);
  }
  ind.style.transform = `translateY(${indS.top.toFixed(2)}px)`;
  ind.style.height = `${(indS.bot - indS.top).toFixed(2)}px`;
  ind.style.setProperty('--p', p.toFixed(4));
  ibp.style.transform = `scaleX(${p.toFixed(4)})`;
}
function frame(s: number, y: number, inWork: boolean) {
  fbar.style.transform = `scaleX(${clamp(y / Math.max(1, docH - H)).toFixed(4)})`;
  fcnt.textContent = inWork ? `${pad(act + 1)}/${pad(pjs.length)}` : '';
  if (s === sec) return; sec = s;
  flab.textContent = SECS[s];
  navs.forEach((a) => a.classList.toggle('on', a.hash === `#${SEC_ID[s]}`));
}
function ui(y: number, dt: number) {
  const s = target(y);
  const { k, p } = activeAt(y);
  setActive(k);
  indicator(dt, p);
  const workTop = stops[1].top, inWork = y + H * 0.5 >= workTop && y + H * 0.5 < pjEnd;
  frame(s, y, inWork);
}

// --- reveals ---
type Lines = { lines: Element[]; done: boolean };
function splitLines(el: HTMLElement, hidden: boolean): Lines {
  const st: Lines = { lines: [], done: !hidden };
  SplitText.create(el, {
    type: 'lines', mask: 'lines', linesClass: 'ln', autoSplit: true,
    onSplit(self) {
      st.lines = self.lines;
      self.masks.forEach((m) => m.classList.add('ln-m'));
      gsap.set(self.lines, { yPercent: st.done ? 0 : 115 });
      gsap.set(el, { visibility: 'visible' });
    },
  });
  return st;
}
const playLines = (st: Lines, delay = 0, stagger = 0.07, dur = 1.05) => {
  st.done = true;
  return gsap.to(st.lines, { yPercent: 0, duration: dur, ease: 'expo.out', stagger, delay, overwrite: true });
};
const rvs = new Map<HTMLElement, Lines>();
const io = reduce || !('IntersectionObserver' in window) ? null : new IntersectionObserver((es) => {
  let n = 0;
  es.forEach((e) => {
    if (!e.isIntersecting) return;
    const el = e.target as HTMLElement;
    io!.unobserve(el);
    const d = n++ * 0.06;
    if (el.dataset.rv !== undefined) { const st = rvs.get(el); if (st) playLines(st, d); }
    else if (el.dataset.row !== undefined) {
      $$('.mk', el).forEach((m, i) => { m.style.transitionDelay = `${(d + i * 0.05).toFixed(2)}s`; });
      el.classList.add('in');
      setTimeout(() => $$('.mk', el).forEach((m) => { m.style.transitionDelay = ''; }), (d + 1.4) * 1000);
    } else { el.style.setProperty('--d', `${d}s`); el.classList.add('in'); }
  });
}, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });

// --- navigation ---
let lenis: Lenis | null = null;
const ixWrapOpen = (o: boolean) => { ix.classList.toggle('open', o); $('.ix-bar').setAttribute('aria-expanded', String(o)); };
$('.ix-bar').addEventListener('click', () => ixWrapOpen(!ix.classList.contains('open')));
function go(el: HTMLElement, isPj: boolean) {
  let off = 0;
  if (isPj) {
    const padTop = parseFloat(getComputedStyle(el).paddingTop) || 0;
    const want = mobile ? (ix.getBoundingClientRect().height + 60 + 28) : 176;
    off = padTop - want;
    if (el === pjs[0] && !mobile) off = -176;
  }
  if (lenis) lenis.scrollTo(el, { offset: off, duration: 1.5, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else scrollTo({ top: abs(el) + off, behavior: 'auto' });
}
$$<HTMLAnchorElement>('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.hash.slice(1);
  if (!id) return;
  const el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  const isPj = el.classList.contains('pj');
  if (a.classList.contains('ix-row')) ixWrapOpen(false);
  if (id === 'top') { if (lenis) lenis.scrollTo(0, { duration: 1.5 }); else scrollTo({ top: 0 }); }
  else go(el, isPj);
  history.replaceState(null, '', `#${id}`);
  if (isPj) (el.querySelector('.pj-t') as HTMLElement | null)?.setAttribute('tabindex', '-1');
  if (isPj) (el.querySelector('.pj-t') as HTMLElement | null)?.focus({ preventScroll: true });
}));

// --- start once fonts settle (capped) ---
const fontsReady = Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 900))]);
fontsReady.then(() => {
  fitName();
  measure();
  if (reduce) { root.classList.add('ready'); still(); return; }
  $$('[data-rv]').forEach((el) => {
    if (el.dataset.rv === 'hero') return;
    rvs.set(el, splitLines(el, true)); io?.observe(el);
  });
  $$('[data-fade]:not([data-fade="hero"]), [data-row]').forEach((el) => io?.observe(el));
  // hero intro, ~1.4 s, nothing gates the page
  gsap.fromTo($$('.nw', name), { yPercent: 105, y: 0 }, { yPercent: 0, y: 0, duration: 1.5, ease: 'expo.out', stagger: 0.1, delay: 0.05 });
  const hk = splitLines($('.hook'), true);
  playLines(hk, 0.45, 0.07, 1.2);
  setTimeout(() => { $('[data-fade="hero"]').classList.add('in'); root.classList.add('ready'); }, 500);
  run();
});

// reduced motion: still frames, redrawn when the look changes
function still() {
  let state = '';
  const draw = () => {
    const y = scrollY;
    ui(y, -1);
    ease(-1); accent();
    root.classList.toggle('sc', y > 40);
    const key = `${act}-${sec}-${W}-${H}-${y < H ? Math.round(y / 3) : -1}`;
    if (key === state || !sc) return; state = key;
    sc.setView(lift, yaw, 0, 0); sc.setLook(look); sc.render(24, wrect(), wctx);
  };
  addEventListener('scroll', draw, { passive: true });
  addEventListener('resize', () => { fitName(); measure(); state = ''; draw(); });
  draw();
}

function run() {
  lenis = new Lenis({ lerp: 0.1, autoRaf: false });
  let rz = 0;
  addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { fitName(); measure(); }); });
  lenis.on('scroll', () => { const h = document.documentElement.scrollHeight; if (h !== docH) tops(); });
  const ptr = { nx: 0, ny: 0 };
  if (!mobile) addEventListener('pointermove', (e) => { ptr.nx = (e.clientX / W) * 2 - 1; ptr.ny = (e.clientY / H) * 2 - 1; }, { passive: true });
  let last = performance.now(), t = 8, visible = !document.hidden, frames = 0, slow = 0, sx = 0, sy = 0, scd = false;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });
  target(scrollY); ease(-1); ui(scrollY, -1);
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    if (!visible) return;
    lenis!.raf(now);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    t += dt;
    const y = lenis!.animatedScroll ?? scrollY;
    ui(y, dt);
    ease(dt); accent();
    if ((y > 40) !== scd) { scd = y > 40; root.classList.toggle('sc', scd); }
    const ke = 1 - Math.exp(-dt * 2.5);
    sx += (ptr.nx - sx) * ke; sy += (ptr.ny - sy) * ke;
    if (sc) { sc.setView(lift, yaw, sx, sy); sc.setLook(look); sc.render(t, wrect(), wctx); }
    // dpr step-down on slow frames
    frames++;
    if (dt > 0.021) slow++;
    if (frames >= 90) {
      if (slow > 30 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); measure(); }
      frames = slow = 0;
    }
  };
  requestAnimationFrame(loop);
}
