// scroll -> camera tilt + aurora palette; line-masked reveals; ambient asterisms per section
import Lenis from 'lenis';
import * as THREE from 'three';
import { SplitText } from 'gsap/SplitText';
import { createScene, type AuroraScene, type Palette } from './scene';
import { createAsterisms } from './asterisms';
import { readTone } from '../tones';

const root = document.documentElement;
const reduce = root.classList.contains('rm');
const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => el.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => Array.from(el.querySelectorAll(s)) as T[];
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// clock
const clock = $('#clock');
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', hour12: false, timeZoneName: 'short' });
const tick = () => { clock.textContent = fmt.format(new Date()).replace(',', ''); };
tick(); setInterval(tick, 15000);

// grain tile, made once
{
  const c = document.createElement('canvas'); c.width = c.height = 180;
  const x = c.getContext('2d')!; const d = x.createImageData(180, 180);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0);
  $('.grain').style.backgroundImage = `url(${c.toDataURL()})`;
}

// palettes: low edge / high tops / rose share
const P: Record<string, Palette> = {
  mint: { low: new THREE.Color('#a3f0d2'), high: new THREE.Color('#c2aeff'), warm: 0.45 },
  lilac: { low: new THREE.Color('#c6b6ff'), high: new THREE.Color('#efb6e6'), warm: 0.35 },
  peach: { low: new THREE.Color('#ffcbb0'), high: new THREE.Color('#d9b2ff'), warm: 0.8 },
};
const LINE: Record<string, string> = { mint: '#c4f6e2', lilac: '#dad0ff', peach: '#ffdccb' };

const mobile = matchMedia('(max-width: 760px)').matches;
const canvas = $<HTMLCanvasElement>('#gl');
let sc: AuroraScene | null = null;
try { sc = createScene(canvas, mobile); } catch { root.classList.add('no-gl'); }
const TOP = mobile ? [70, 140] : [74, 150]; // top bar fade, CSS px: main mask + WebGL name/ribbons
sc?.setTop(TOP[0], TOP[1]);

// ?tone=: curtain colours (full in mint sections, partial later so the section shift stays), streaks, fixed accent
const tone = readTone();
if (tone) {
  const lo = new THREE.Color(tone.low), hi = new THREE.Color(tone.high);
  for (const [k, w] of [['mint', 1], ['lilac', 0.6], ['peach', 0.5]] as const) { P[k].low.lerp(lo, w); P[k].high.lerp(hi, w); P[k].warm *= 0.5; }
  root.style.setProperty('--acc', tone.accent); // all three pass AA on #070a18
  root.classList.add('tone');
  sc?.setStreak(new THREE.Color(tone.streak), { base: 0, crown: 1, body: 2 }[tone.streakAt]);
  sc?.setStreakAmt(tone.streakAmt);
}

// sections in order: palette, aurora calm over the column, dim
type Sec = { el: HTMLElement; pal: string; calm: number; dim: number; top: number; bot: number; nav?: string };
const secs: Sec[] = [
  { el: $('.hero'), pal: 'mint', calm: 0.25, dim: 1, top: 0, bot: 0 },
  { el: $('#work .sec-head'), pal: 'mint', calm: 1, dim: 0.9, top: 0, bot: 0, nav: 'work' },
  ...$$('.item').map((el) => ({ el, pal: el.dataset.pal!, calm: 1, dim: 0.88, top: 0, bot: 0, nav: 'work' })),
  { el: $('#experience'), pal: 'lilac', calm: 1, dim: 0.78, top: 0, bot: 0, nav: 'experience' },
  { el: $('#about'), pal: 'peach', calm: 1, dim: 0.66, top: 0, bot: 0, nav: 'about' },
  { el: $('#contact'), pal: 'mint', calm: 0.7, dim: 0.9, top: 0, bot: 0, nav: 'contact' },
];

let W = innerWidth, H = innerHeight, docH = H, heroH = H, workTop = H, aboutTop = H * 10;
const maxDpr = Math.min(devicePixelRatio || 1, 2);
let dpr = mobile ? Math.min(maxDpr, 1.75) : maxDpr;
const abs = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;
const colW = () => Math.min(760, W - 2 * Math.max(18, Math.min(32, W * 0.024)));
function measure() {
  W = innerWidth; H = innerHeight;
  heroH = secs[0].el.offsetHeight;
  docH = Math.max(1, root.scrollHeight - H);
  workTop = abs($('#work .item'));
  aboutTop = abs($('#about'));
  secs.forEach((s) => { s.top = abs(s.el); s.bot = s.top + s.el.offsetHeight; });
  sc?.setDpr(dpr); sc?.resize(W, H);
}
measure();

// camera: lifts off the horizon over the first 80% of the hero, then drifts up slowly
const tiltAt = (y: number) => ss(0, 0.8, y / heroH) * 0.36 + clamp((y - workTop) / Math.max(1, aboutTop - workTop)) * 0.08;

// body aurora band: drifts sideways with scroll; calm share over the text column
const BODY_CALM = mobile ? 0.62 : 0.96, BODY_GAIN = 0.8;
const bodyYaw = (y: number) => -0.5 + (y / docH) * 1.1;

const pal: Palette = { low: new THREE.Color(), high: new THREE.Color(), warm: 0 };
let calm = 1, dim = 1;
function look(y: number, snap = false) {
  const f = y + H * 0.5;
  let k = 0;
  for (let i = 0; i < secs.length; i++) if (f >= secs[i].top) k = i;
  const a = secs[k], b = secs[Math.min(k + 1, secs.length - 1)];
  const t = snap ? 0 : ss(a.bot - H * 0.35, a.bot + H * 0.15, f);
  const pa = P[a.pal], pb = P[b.pal];
  pal.low.copy(pa.low).lerp(pb.low, t); pal.high.copy(pa.high).lerp(pb.high, t); pal.warm = pa.warm + (pb.warm - pa.warm) * t;
  calm = a.calm + (b.calm - a.calm) * t; dim = a.dim + (b.dim - a.dim) * t;
  return t > 0.5 ? Math.min(k + 1, secs.length - 1) : k;
}

// fade content under the top bar
const mainEl = $('main');
let maskY = -1;
function maskTop(y: number) {
  y = Math.round(y);
  if (y === maskY) return; maskY = y;
  const [a, b] = TOP;
  mainEl.style.maskImage = mainEl.style.webkitMaskImage = `linear-gradient(to bottom, transparent ${y + a}px, #000 ${y + b}px)`;
}

// nav state
const navs = $$<HTMLAnchorElement>('.f-nav a');
let navOn = '';
function navTo(k: number) {
  const n = secs[k].nav ?? '';
  if (n === navOn) return; navOn = n;
  navs.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === `#${n}`));
  root.classList.toggle('past', k > 0);
}

// asterisms
const ast = sc ? createAsterisms($<SVGSVGElement>('#ast'), (x, y) => sc!.pick(x, y), (p) => sc!.project(p)) : null;
type Box = { x: number; y: number; w: number; h: number };
function heroBox(): Box {
  return mobile ? { x: W * 0.22, y: H * 0.085, w: W * 0.56, h: H * 0.13 } : { x: W * 0.775, y: H * 0.12, w: Math.min(230, W * 0.18), h: Math.min(170, W * 0.13) };
}

// weave: the hero name drawn into the scene as a plane; HTML h1 stays (transparent) for search and screen readers
const nameEl = $('.hero .name');
const weave = { on: false, x: 0, y: 0, w: 1, h: 1, lines: [] as { top: number; bot: number }[], shift: 0, rv: [1, 1], t0: -1 };
function drawName() {
  if (!sc) return;
  const narrow = matchMedia('(max-width: 760px)').matches; // breakpoint read per draw
  const cs = getComputedStyle(nameEl), fs = parseFloat(cs.fontSize);
  const font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const cv = document.createElement('canvas'), g0 = cv.getContext('2d')!;
  g0.font = font;
  const asc = g0.measureText('W').fontBoundingBoxAscent; // range rects span the font box: baseline = top + ascent
  const tn = nameEl.firstChild as Text, txt = tn.textContent ?? '';
  const chars: { ch: string; x: number; b: number }[] = [];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const bases: number[] = [];
  for (let i = 0; i < txt.length; i++) {
    if (txt[i] === ' ') continue;
    const r = document.createRange(); r.setStart(tn, i); r.setEnd(tn, i + 1);
    const q = r.getBoundingClientRect();
    const b = q.top + scrollY + asc;
    if (!bases.some((v) => Math.abs(v - b) < 2)) bases.push(b);
    chars.push({ ch: txt[i], x: q.left, b });
    x0 = Math.min(x0, q.left); x1 = Math.max(x1, q.right); y0 = Math.min(y0, q.top + scrollY); y1 = Math.max(y1, b);
  }
  if (!chars.length) return;
  const pad = fs * 0.12;
  weave.x = x0 - pad; weave.y = y0 - pad; weave.w = x1 - x0 + pad * 2; weave.h = y1 + fs * 0.12 - weave.y;
  const k = maxDpr;
  cv.width = Math.ceil(weave.w * k); cv.height = Math.ceil(weave.h * k);
  const g = cv.getContext('2d')!;
  g.scale(k, k);
  g.font = font; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  for (const c of chars) g.fillText(c.ch, c.x - weave.x, c.b - weave.y);
  // line boxes (uv from top); each line rises into its own box
  bases.sort((a, b) => a - b);
  let prev = 0;
  weave.lines = bases.map((b, i) => {
    const bot = i < bases.length - 1 ? b + fs * 0.06 : weave.h + weave.y;
    const l = { top: Math.max(prev, b - fs * 0.86 - weave.y) / weave.h, bot: (bot - weave.y) / weave.h };
    prev = bot - weave.y;
    return l;
  });
  weave.lines[0].top = 0;
  weave.shift = (fs * 0.9 * 1.08) / weave.h;
  const n = parseInt(getComputedStyle(root).getPropertyValue('--tx').trim().slice(1), 16);
  sc.setName(cv, [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255], narrow);
  weave.on = true;
  root.classList.add('weave');
}
const outQ = (x: number) => 1 - Math.pow(1 - clamp(x), 4);
function placeName(y: number, t: number) {
  if (!sc || !weave.on) return;
  if (weave.t0 >= 0) weave.rv = [0, 1].map((i) => outQ((t - weave.t0 - 0.05 - i * 0.09) / 1.25));
  const L = weave.lines, a = L[0], b = L[1];
  sc.setLines([a.top, a.bot, weave.rv[0], weave.shift], b ? [b.top, b.bot, weave.rv[1], weave.shift] : [2, 2, 1, 0]);
  sc.placeName(weave.x, weave.y - y, weave.w, weave.h, weave.t0 >= 0 ? ss(0.4, 2.2, t - weave.t0) : 1);
}

// reveals: split lines once fonts are in (max ~0.9 s), then watch
const fontsIn = Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 900))]);
let clockT = 0;
fontsIn.then(() => {
  measure();
  if (sc) { nameEl.classList.remove('sl'); drawName(); if (!reduce) weave.t0 = clockT; }
  if (reduce) { redraw(); return; }
  $$('.sl').forEach((el) => {
    SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'l', propIndex: true, autoSplit: true, onSplit: () => { el.classList.add('split'); } });
  });
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting || e.boundingClientRect.top < 0) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -10% 0px' });
  $$('.rv, .sl').forEach((el) => io.observe(el));
  if (ast) {
    setTimeout(() => { if (scrollY < heroH * 0.12) ast.spawn('ursaMinor', mirror(heroBox()), { color: LINE.mint, keep: 0 }); }, 1100);
  }
});
// little dipper box, mirrored so polaris sits top-right
function mirror(b: Box): Box { return { x: b.x + b.w, y: b.y, w: -b.w, h: b.h }; }

let ptr = { nx: 0, ny: 0 };
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') ptr = { nx: (e.clientX / W) * 2 - 1, ny: (e.clientY / H) * 2 - 1 }; }, { passive: true });

let redraw = () => {};
if (reduce) {
  // still frames; redrawn only when the section look changes (and with scroll while the name is on screen)
  let state = '';
  const draw = () => {
    const y = scrollY, k = look(y, true);
    root.classList.toggle('sc', y > 24);
    navTo(k);
    maskTop(y);
    const deep = y > heroH * 0.5;
    const key = `${deep}-${secs[k].pal}-${W}-${H}-${weave.on && y < heroH ? Math.round(y) : ''}`;
    if (key === state || !sc) return; state = key;
    placeName(y, 0);
    sc.setView(deep ? 0.36 : 0, 0, 0);
    sc.setLook(pal, calm, colW() / 2 / W + 0.02, dim);
    sc.setBody(deep ? BODY_GAIN : 0, bodyYaw(y), BODY_CALM);
    sc.render(24);
    $('#ast').style.display = deep ? 'none' : '';
  };
  addEventListener('scroll', draw, { passive: true });
  addEventListener('resize', () => { measure(); if (weave.on) drawName(); state = ''; draw(); });
  redraw = () => { state = ''; draw(); };
  draw();
  if (ast) { sc!.setView(0, 0, 0); ast.still('ursaMinor', mirror(heroBox()), { color: LINE.mint }); ast.update(0); }
} else {
  const lenis = new Lenis({ anchors: true, lerp: 0.1 });
  let rz = 0;
  addEventListener('resize', () => { measure(); cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (weave.on) drawName(); }); });
  let last = performance.now(), t = 6, visible = true, frames = 0, slow = 0;
  let tilt = tiltAt(scrollY), sx = 0, sy = 0, scd = false, heroGone = false;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    lenis.raf(now);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!visible) return;
    t += dt; clockT = t;
    const y = lenis.animatedScroll ?? scrollY;
    const k = look(y);
    navTo(k);
    maskTop(scrollY);
    if ((y > 24) !== scd) { scd = y > 24; root.classList.toggle('sc', scd); }
    const target = tiltAt(y);
    tilt += (target - tilt) * (1 - Math.exp(-dt * 6));
    const ke = 1 - Math.exp(-dt * 2.5);
    sx += ((mobile ? 0 : ptr.nx) - sx) * ke; sy += ((mobile ? 0 : ptr.ny) - sy) * ke;
    if (sc) {
      sc.setView(tilt, sx * 0.5, sy * 0.5);
      sc.setLook(pal, calm, colW() / 2 / W + 0.02, mobile && k > 0 ? dim * 0.7 : dim);
      sc.setBody(ss(heroH * 0.4, heroH * 0.95, y) * BODY_GAIN, bodyYaw(y) + t * 0.002, BODY_CALM);
      placeName(scrollY, t);
      sc.render(t);
      if (y > heroH * 0.12 && !heroGone) { heroGone = true; ast?.dismiss(); }
      ast?.update(dt);
    }
    frames++;
    if (dt > 0.021) slow++;
    if (frames >= 90) {
      if (slow > 30 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); sc?.setDpr(dpr); sc?.resize(W, H); }
      frames = slow = 0;
    }
  };
  requestAnimationFrame(loop);
}
