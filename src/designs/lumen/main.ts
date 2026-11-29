// lenis scroll, gsap line reveals, index accordion, aurora look per section
import Lenis from 'lenis';
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import * as THREE from 'three';
import { createScene, type LumenScene, type Look } from './scene';
import { readTone } from '../tones';

gsap.registerPlugin(SplitText);

const root = document.documentElement;
const reduce = root.classList.contains('rm');
const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => el.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => Array.from(el.querySelectorAll(s)) as T[];
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const narrow = matchMedia('(max-width: 760px)');
const mobile = narrow.matches; // scene + motion setup; layout fit reads `narrow` live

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
let sc: LumenScene | null = null;
try { sc = createScene(canvas, mobile); } catch { root.classList.add('no-gl'); }

// looks: one per section; aurora colour + where the camera looks
type Stop = { el: HTMLElement; id: string; label: string; sk: number; low: string; high: string; warm: number; dim: number; calm: number; lift: number; yaw: number; top: number };
const stops: Stop[] = [
  { el: $('.hero'), id: 'top', label: 'Scroll', sk: 1, low: '#a3f0d2', high: '#c2aeff', warm: 0.3, dim: 1, calm: mobile ? 0 : 1, lift: 0, yaw: 0, top: 0 },
  { el: $('#work'), id: 'work', label: '01  Work', sk: 0.45, low: '#a6f0d6', high: '#b9b2ff', warm: 0.2, dim: 0.5, calm: 0, lift: 0.1, yaw: -0.3, top: 0 },
  { el: $('#experience'), id: 'experience', label: '02  Experience', sk: 0.7, low: '#c4b6ff', high: '#eab4ea', warm: 0.45, dim: 0.62, calm: 0, lift: 0.15, yaw: 0.34, top: 0 },
  { el: $('#about'), id: 'about', label: '03  About', sk: 0.7, low: '#d6b8ff', high: '#ffb8d0', warm: 0.75, dim: 0.58, calm: 0, lift: 0.24, yaw: 0.02, top: 0 },
  { el: $('#contact'), id: 'contact', label: '04  Contact', sk: 1, low: '#ffc4cc', high: '#d0b4ff', warm: 0.95, dim: 0.95, calm: mobile ? 0 : 0.7, lift: 0.02, yaw: -0.06, top: 0 },
];
const C = stops.map((s) => ({ low: new THREE.Color(s.low), high: new THREE.Color(s.high) }));

// ?tone=: curtain colours (full in hero/work, half later so the section shift stays), streaks, fixed accent
const tone = readTone();
if (tone) {
  const w = [1, 1, 0.6, 0.5, 0.5], lo = new THREE.Color(tone.low), hi = new THREE.Color(tone.high);
  C.forEach((c, i) => { c.low.lerp(lo, w[i]); c.high.lerp(hi, w[i]); });
  root.style.setProperty('--acc', tone.accent); // all three pass AA on #06081a
  sc?.setStreak(new THREE.Color(tone.streak), { base: 0, crown: 1, body: 2 }[tone.streakAt]);
}

let W = innerWidth, H = innerHeight, docH = 1;
const maxDpr = Math.min(devicePixelRatio || 1, 2);
let dpr = mobile ? Math.min(maxDpr, 1.5) : maxDpr;
const abs = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;

// name: fit to the measure, horizon crest on its baseline
const name = $('.name');
function fitName() {
  name.style.setProperty('--name-fs', '100px');
  const words = $$('.nw', name);
  const avail = name.clientWidth;
  const rs = words.map((w) => { const r = document.createRange(); r.selectNodeContents(w); return r.getBoundingClientRect(); });
  const nr = narrow.matches;
  const wide = nr ? Math.max(...rs.map((r) => r.width)) : rs[rs.length - 1].right - rs[0].left;
  const fs = clamp((100 * avail) / Math.max(1, wide) * 0.995, 48, 420);
  name.style.setProperty('--name-fs', `${fs.toFixed(2)}px`);
  name.style.setProperty('--name-b', nr ? `${Math.round(H * 0.12)}px` : `${Math.round(Math.max(64, H * 0.105))}px`);
}
function horizon() {
  const probe = document.createElement('i');
  probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
  const host = $$('.nw', name).pop()!;
  host.appendChild(probe);
  const y = probe.getBoundingClientRect().top + scrollY;
  probe.remove();
  sc?.setHorizon(clamp((y + 2) / H, 0.6, 0.97));
}

// weave: the name drawn into the scene as a plane; HTML copy stays for search and screen readers
const weave = { on: false, x: 0, y: 0, w: 1, h: 1, lines: [] as { top: number; bot: number }[], shift: 0, rv: [0, 0] };
function drawName() {
  if (!sc) return;
  const cs = getComputedStyle(name), fs = parseFloat(cs.fontSize);
  const words = $$('.nw', name);
  const chars: { ch: string; x: number; b: number }[] = [];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const bases: number[] = [];
  for (const wd of words) {
    const probe = document.createElement('i');
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    wd.appendChild(probe);
    const b = probe.getBoundingClientRect().top + scrollY;
    probe.remove();
    if (!bases.some((v) => Math.abs(v - b) < 2)) bases.push(b);
    const tn = wd.firstChild as Text;
    const txt = tn.textContent ?? '';
    for (let i = 0; i < txt.length; i++) {
      const r = document.createRange(); r.setStart(tn, i); r.setEnd(tn, i + 1);
      const q = r.getBoundingClientRect();
      chars.push({ ch: txt[i], x: q.left, b });
      x0 = Math.min(x0, q.left); x1 = Math.max(x1, q.right); y0 = Math.min(y0, q.top + scrollY); y1 = Math.max(y1, b);
    }
  }
  const pad = fs * 0.12;
  weave.x = x0 - pad; weave.y = y0 - pad; weave.w = x1 - x0 + pad * 2; weave.h = y1 + fs * 0.12 - weave.y;
  const k = maxDpr, cv = document.createElement('canvas');
  cv.width = Math.ceil(weave.w * k); cv.height = Math.ceil(weave.h * k);
  const g = cv.getContext('2d')!;
  g.scale(k, k);
  g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  for (const c of chars) g.fillText(c.ch, c.x - weave.x, c.b - weave.y);
  // line boxes (uv from top); each line rises into its own box
  bases.sort((a, b) => a - b);
  let prev = 0;
  weave.lines = bases.map((b, i) => {
    const bot = i < bases.length - 1 ? b + fs * 0.04 : weave.h + weave.y;
    const l = { top: Math.max(prev, b - fs * 0.86 - weave.y) / weave.h, bot: (bot - weave.y) / weave.h };
    prev = bot - weave.y;
    return l;
  });
  weave.lines[0].top = 0;
  weave.shift = (fs * 0.8 * 1.12) / weave.h;
  const n = parseInt(getComputedStyle(root).getPropertyValue('--tx').trim().slice(1), 16);
  sc.setName(cv, [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]);
  weave.on = true;
  root.classList.add('weave');
}
function placeName(y: number) {
  if (!sc || !weave.on) return;
  const L = weave.lines, a = L[0], b = L[1];
  sc.setLines([a.top, a.bot, weave.rv[0], weave.shift], b ? [b.top, b.bot, weave.rv[1], weave.shift] : [2, 2, 1, 0]);
  sc.placeName(weave.x, weave.y - y, weave.w, weave.h);
}

function tops() {
  stops.forEach((s) => { s.top = abs(s.el); });
  docH = document.documentElement.scrollHeight;
}
function measure() {
  W = innerWidth; H = innerHeight;
  tops();
  sc?.setDpr(dpr); sc?.resize(W, H);
}

// look at scroll y: blend between section stops
const look: Look = { low: new THREE.Color(), high: new THREE.Color(), warm: 0, dim: 1, calm: 0 };
const want = { low: new THREE.Color(), high: new THREE.Color(), warm: 0, dim: 1, calm: 0, lift: 0, yaw: 0, sk: 1 };
let sk = 1;
let lift = 0, yaw = 0;
function target(y: number, snap = false) {
  const f = y + H * 0.5;
  let k = 0;
  for (let i = 0; i < stops.length; i++) if (f >= stops[i].top) k = i;
  const n = Math.min(k + 1, stops.length - 1);
  const a = stops[k], b = stops[n];
  const t = snap || n === k ? 0 : ss(b.top - H * 0.4, b.top + H * 0.1, f);
  want.low.copy(C[k].low).lerp(C[n].low, t); want.high.copy(C[k].high).lerp(C[n].high, t);
  want.warm = a.warm + (b.warm - a.warm) * t; want.dim = a.dim + (b.dim - a.dim) * t; want.calm = a.calm + (b.calm - a.calm) * t;
  want.lift = a.lift + (b.lift - a.lift) * t; want.sk = a.sk + (b.sk - a.sk) * t; want.yaw = a.yaw + (b.yaw - a.yaw) * t;
  return t > 0.5 ? n : k;
}
function ease(dt: number) {
  const e = dt < 0 ? 1 : 1 - Math.exp(-dt * 2.6);
  look.low.lerp(want.low, e); look.high.lerp(want.high, e);
  look.warm += (want.warm - look.warm) * e; look.dim += (want.dim - look.dim) * e; look.calm += (want.calm - look.calm) * e;
  lift += (want.lift - lift) * e; sk += (want.sk - sk) * e;
  if (tone) sc?.setStreakAmt(tone.streakAmt * sk); yaw += (want.yaw - yaw) * e;
}

// accent follows the aurora's low edge
let accHex = '';
function accent() {
  if (tone) return;
  const h = `#${look.low.getHexString()}`;
  if (h !== accHex) { accHex = h; root.style.setProperty('--acc', h); }
}

// frame: section label, nav state, progress
const fsec = $('#fsec'), fbar = $('#fbar');
const navs = $$<HTMLAnchorElement>('.f-nav a[href^="#"]');
let shown = -1;
function frame(k: number, y: number) {
  fbar.style.transform = `scaleX(${clamp(y / Math.max(1, docH - H)).toFixed(4)})`;
  if (k === shown) return; shown = k;
  fsec.textContent = stops[k].label;
  navs.forEach((a) => a.classList.toggle('on', a.hash === `#${stops[k].id}`));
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
      gsap.set(self.lines, { yPercent: st.done ? 0 : 112 });
      gsap.set(el, { visibility: 'visible' });
    },
  });
  return st;
}
const playLines = (st: Lines, delay = 0, stagger = 0.07, dur = 0.95) => {
  st.done = true;
  return gsap.to(st.lines, { yPercent: 0, duration: dur, ease: 'expo.out', stagger, delay, overwrite: true });
};

const io = reduce || !('IntersectionObserver' in window) ? null : new IntersectionObserver((es) => {
  let n = 0;
  es.forEach((e) => {
    if (!e.isIntersecting) return;
    const el = e.target as HTMLElement;
    io!.unobserve(el);
    const d = n++ * 0.06;
    if (el.dataset.rv !== undefined) { const st = rvs.get(el); if (st) playLines(st, d); }
    else if (el.dataset.row !== undefined) {
      el.style.setProperty('--d', `${d}s`);
      $$('.mk', el).forEach((m, i) => { m.style.transitionDelay = `${(d + 0.05 + i * 0.04).toFixed(2)}s, 0s`; });
      el.classList.add('in');
    } else { el.style.setProperty('--d', `${d}s`); el.classList.add('in'); }
  });
}, { rootMargin: '0px 0px -3% 0px', threshold: 0.01 });

const rvs = new Map<HTMLElement, Lines>();

// --- index accordion ---
let lenis: Lenis | null = null;
type Row = { row: HTMLElement; btn: HTMLButtonElement; panel: HTMLElement; parts: Lines[]; open: boolean };
const rows: Row[] = $$('.idx .row').map((row) => ({ row, btn: $<HTMLButtonElement>('.head', row), panel: $('.panel', row), parts: [], open: false }));
function setOpen(r: Row, open: boolean, now = false) {
  if (r.open === open) return;
  r.open = open;
  r.row.classList.toggle('open', open);
  r.btn.setAttribute('aria-expanded', String(open));
  r.panel.inert = !open;
  const lines = r.parts.flatMap((p) => p.lines);
  gsap.killTweensOf(r.panel); gsap.killTweensOf(lines);
  if (reduce || now) {
    r.panel.toggleAttribute('data-open', open);
    gsap.set(r.panel, { clearProps: 'height' });
    r.parts.forEach((p) => { p.done = open; }); gsap.set(lines, { yPercent: open ? 0 : 112 });
    return;
  }
  if (open) {
    r.parts.forEach((p) => { p.done = true; });
    gsap.fromTo(r.panel, { height: r.panel.offsetHeight }, {
      height: 'auto', duration: 0.95, ease: 'expo.inOut',
      onComplete: () => { r.panel.setAttribute('data-open', ''); gsap.set(r.panel, { clearProps: 'height' }); },
    });
    gsap.fromTo(lines, { yPercent: 112 }, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.03, delay: 0.22 });
  } else {
    gsap.set(r.panel, { height: r.panel.offsetHeight });
    r.panel.removeAttribute('data-open');
    gsap.to(lines, { yPercent: -112, duration: 0.45, ease: 'power3.in', stagger: 0.008 });
    gsap.to(r.panel, {
      height: 0, duration: 0.8, ease: 'expo.inOut', delay: 0.08,
      onComplete: () => { r.parts.forEach((p) => { p.done = false; }); gsap.set(lines, { yPercent: 112 }); },
    });
  }
}
rows.forEach((r) => {
  r.panel.inert = true;
  r.btn.addEventListener('click', () => setOpen(r, !r.open));
});
// experience org -> open its row and go there
$$<HTMLAnchorElement>('[data-open]').forEach((a) => a.addEventListener('click', (e) => {
  const r = rows.find((x) => x.row.id === `w-${a.dataset.open}`);
  if (!r) return;
  e.preventDefault();
  setOpen(r, true, reduce);
  if (lenis) lenis.scrollTo(r.row, { offset: -110, duration: 1.6 });
  else r.row.scrollIntoView({ block: 'start' });
  r.btn.focus({ preventScroll: true });
}));

// --- start once fonts settle (capped) ---
const fontsReady = Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 900))]);
fontsReady.then(() => {
  fitName();
  measure();
  horizon();
  drawName();
  // panel lines: split hidden (closed)
  rows.forEach((r) => { r.parts = $$('[data-pl]', r.panel).map((el) => splitLines(el, true)); });
  if (reduce) {
    weave.rv = [1, 1];
    rows.forEach((r) => r.parts.forEach((p) => { p.done = false; }));
    root.classList.add('ready');
    still();
    return;
  }
  // section reveals
  $$('[data-rv]').forEach((el) => {
    if (el.dataset.rv === 'hero' || el.dataset.rv === 'name') return;
    rvs.set(el, splitLines(el, true)); io?.observe(el);
  });
  $$('[data-fade]:not([data-fade="hero"]), [data-row]').forEach((el) => io?.observe(el));
  // hero intro, < 1.4 s total, nothing gates the page
  const hk = splitLines($('.hook'), true);
  if (weave.on) gsap.to(weave.rv, { 0: 1, 1: 1, duration: 1.4, ease: 'expo.out', stagger: 0.09, delay: 0.05 } as gsap.TweenVars);
  else playLines(splitLines(name, true), 0.05, 0.09, 1.4);
  playLines(hk, 0.3, 0.07, 1.2);
  setTimeout(() => { $('[data-fade="hero"]').classList.add('in'); root.classList.add('ready'); }, 450);
  run();
});

// reduced motion: still frames, redrawn when the section changes
function still() {
  let state = '';
  const draw = () => {
    const y = scrollY, k = target(y, true);
    ease(-1); accent(); frame(k, y);
    root.classList.toggle('sc', y > 40);
    const key = `${k}-${W}-${H}-${y < H * 1.2 ? Math.round(y) : ''}`; // the name plane follows scroll in the hero
    if (key === state || !sc) return; state = key;
    placeName(y);
    sc.setView(lift, yaw, 0, 0); sc.setLook(look); sc.render(24);
  };
  addEventListener('scroll', draw, { passive: true });
  addEventListener('resize', () => { fitName(); measure(); horizon(); drawName(); state = ''; draw(); });
  draw();
}

function run() {
  lenis = new Lenis({ lerp: 0.1, anchors: { offset: 0 }, autoRaf: false });
  let rz = 0;
  addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { fitName(); measure(); horizon(); drawName(); }); });
  lenis.on('scroll', () => { const h = document.documentElement.scrollHeight; if (h !== docH) tops(); });
  const ptr = { nx: 0, ny: 0 };
  if (!mobile) addEventListener('pointermove', (e) => { ptr.nx = (e.clientX / W) * 2 - 1; ptr.ny = (e.clientY / H) * 2 - 1; }, { passive: true });
  let last = performance.now(), t = 8, visible = !document.hidden, frames = 0, slow = 0, sx = 0, sy = 0, scd = false;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });
  target(scrollY); ease(-1);
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    if (!visible) return;
    lenis!.raf(now);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    t += dt;
    const y = lenis!.animatedScroll ?? scrollY;
    const k = target(y);
    ease(dt); accent(); frame(k, y);
    if ((y > 40) !== scd) { scd = y > 40; root.classList.toggle('sc', scd); }
    const ke = 1 - Math.exp(-dt * 2.5);
    sx += (ptr.nx - sx) * ke; sy += (ptr.ny - sy) * ke;
    placeName(y);
    if (sc) { sc.setView(lift, yaw, sx, sy); sc.setLook(look); sc.render(t); }
    // DPR step-down on slow frames
    frames++;
    if (dt > 0.021) slow++;
    if (frames >= 90) {
      if (slow > 30 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); sc?.setDpr(dpr); sc?.resize(W, H); }
      frames = slow = 0;
    }
  };
  requestAnimationFrame(loop);
}
