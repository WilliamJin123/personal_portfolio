// scroll -> aurora view + hue; pinned strip: vertical scroll drives the track x; line-masked reveals
import Lenis from 'lenis';
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import * as THREE from 'three';
import { createScene, type DriftScene, type Palette } from './scene';
import { readTone } from '../tones';

gsap.registerPlugin(SplitText);

const root = document.documentElement;
const reduce = root.classList.contains('rm');
const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => el.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => Array.from(el.querySelectorAll(s)) as T[];
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (t: number) => t * t * (3 - 2 * t);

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

// palettes along the strip: mint -> lilac -> rose
const PAL: Palette[] = [
  { low: new THREE.Color('#a3f0d2'), high: new THREE.Color('#c2aeff'), warm: 0.4 },
  { low: new THREE.Color('#c6b6ff'), high: new THREE.Color('#efb6e6'), warm: 0.35 },
  { low: new THREE.Color('#ffc6cf'), high: new THREE.Color('#d4b4ff'), warm: 0.85 },
];
// ?tone=: fixed curtain colours + streaks + CSS accent; no param keeps the drift above
const tone = readTone();
if (tone) {
  const tp = { low: new THREE.Color(tone.low), high: new THREE.Color(tone.high), warm: 0 };
  PAL.splice(0, PAL.length, tp, tp);
  root.dataset.tone = '';
  root.style.setProperty('--mint', tone.accent);
}
const pal: Palette = { low: new THREE.Color(), high: new THREE.Color(), warm: 0 };
function hueAt(h: number) {
  const i = Math.min(PAL.length - 2, Math.floor(h)), k = clamp(h - i);
  pal.low.copy(PAL[i].low).lerp(PAL[i + 1].low, k);
  pal.high.copy(PAL[i].high).lerp(PAL[i + 1].high, k);
  pal.warm = PAL[i].warm + (PAL[i + 1].warm - PAL[i].warm) * k;
  return pal;
}

const mobile = matchMedia('(max-width: 760px)').matches;
const canvas = $<HTMLCanvasElement>('#gl');
let sc: DriftScene | null = null;
try { sc = createScene(canvas, mobile, tone && { color: tone.streak, at: tone.streakAt, amt: tone.streakAmt }); } catch { root.classList.add('no-gl'); }

// weave: ribbons wound round the name. back half in the sky canvas (letters hide it),
// front half copied (drawImage) into a canvas above the name, plus a faint spill rim on letters the back half passes
const weave = $<HTMLCanvasElement>('#weave');
const wctx = sc ? weave.getContext('2d') : null;
const mk = () => { const c = document.createElement('canvas'); return [c, c.getContext('2d')!] as const; };
const [low, lctx] = mk(); // back half, 1/8 size: cheap soft blur
const [rimT, tctx] = mk(); // letter outlines, page coords at scroll 0
const [rim, rctx] = mk(); // outlines lit by the back half
let weaveOn = false, rimAt = performance.now() + (reduce ? -1000 : 1500);
const nameBox = { x0: 0, x1: 0, y0: 0, y1: 0 };
const vbox = { x0: 0, x1: 0, y0: 0, y1: 0 };
function measureName() {
  const rs = words.map((w) => w.getBoundingClientRect());
  const rb = mobile ? rs.slice(0, 1) : rs; // phone: ribbon winds round "William"; "Jin" sits below it
  nameBox.x0 = Math.min(...rb.map((r) => r.left)); nameBox.x1 = Math.max(...rb.map((r) => r.right));
  nameBox.y0 = Math.min(...rb.map((r) => r.top)) + scrollY; nameBox.y1 = Math.max(...rb.map((r) => r.bottom)) + scrollY;
  // outline mask: same face, size, tracking as the HTML name
  const cs = getComputedStyle(nameEl), fs = parseFloat(cs.fontSize), lh = parseFloat(cs.lineHeight) || fs * 0.8;
  rimT.width = rim.width = W; rimT.height = rim.height = H;
  tctx.clearRect(0, 0, W, H);
  tctx.font = `600 ${fs}px ${cs.fontFamily}`;
  (tctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = cs.letterSpacing;
  tctx.strokeStyle = '#fff'; tctx.lineJoin = 'round';
  words.forEach((w, i) => {
    const m = tctx.measureText(w.textContent!.trim());
    const A = m.fontBoundingBoxAscent, Dd = m.fontBoundingBoxDescent;
    const by = rs[i].top + scrollY + (lh - (A + Dd)) / 2 + A;
    tctx.shadowColor = '#fff'; tctx.shadowBlur = 16; tctx.lineWidth = 2; tctx.globalAlpha = 0.4; // soft glow only: no hairline
    tctx.strokeText(w.textContent!.trim(), rs[i].left, by);
    tctx.globalAlpha = 1;
  });
  low.width = Math.max(1, Math.round(W / 8)); low.height = Math.max(1, Math.round(H / 8));
}
function weaveFrame(y: number, t: number) {
  if (!sc || !wctx) return;
  const k = 1 - clamp((y - H * 0.02) / (H * 0.3)); // gone as the hero leaves
  const on = k > 0.001;
  vbox.x0 = nameBox.x0; vbox.x1 = nameBox.x1; vbox.y0 = nameBox.y0 - scrollY; vbox.y1 = nameBox.y1 - scrollY;
  sc.setWeave(vbox, ss(k), reduce ? 0 : t - 6);
  if (on !== weaveOn) { weaveOn = on; weave.style.visibility = on ? '' : 'hidden'; }
  if (!on) return;
  weave.style.transform = `translate3d(0,${scrollY}px,0)`; // stay on the viewport, clipped to the hero
  // spill: back half, blurred by the 1/8 copy, lights the letter outlines
  const rk = clamp((performance.now() - rimAt) / 700);
  if (rk > 0) {
    lctx.clearRect(0, 0, low.width, low.height);
    lctx.drawImage(sc.renderNear(t, 2), 0, 0, low.width, low.height);
    rctx.globalCompositeOperation = 'source-over';
    rctx.clearRect(0, 0, W, H);
    rctx.drawImage(rimT, 0, -scrollY);
    rctx.globalCompositeOperation = 'source-in';
    rctx.drawImage(low, 0, 0, W, H);
  }
  const src = sc.renderNear(t, 1);
  if (weave.width !== src.width || weave.height !== src.height) { weave.width = src.width; weave.height = src.height; weave.style.width = `${W}px`; weave.style.height = `${H}px`; }
  wctx.globalCompositeOperation = 'source-over'; wctx.globalAlpha = 1;
  wctx.clearRect(0, 0, weave.width, weave.height);
  wctx.drawImage(src, 0, 0);
  if (rk > 0) {
    wctx.globalCompositeOperation = 'lighter'; wctx.globalAlpha = rk * 0.5;
    wctx.drawImage(rim, 0, 0, weave.width, weave.height);
  }
}

// layout
const work = $('#work'), pin = $('.pin'), track = $('.track');
const cols = $$('.col');
const nums = cols.map((c) => $('.num', c));
const ticks = $$('.p-bar b');
const pbar = $('#pbar'), pn = $('#pn'), pt = $('#pt');
const nameEl = $('.name'), words = $$('.name .nw');
const navA = $$<HTMLAnchorElement>('.f-nav a[href^="#"]');
const navSecs = navA.map((a) => $(a.getAttribute('href')!));
const hzQ = matchMedia('(min-width: 761px) and (min-height: 600px)');
let hz = root.classList.contains('hz');
let W = innerWidth, H = innerHeight, workTop = 0, dist = 1, maxY = 1;
const colX: number[] = [];
const navY: number[] = [];

type Key = { y: number; pitch: number; yaw: number; dim: number; hue: number; calm: number; top?: number; lin?: boolean };
let keys: Key[] = [];

const abs = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;
function fitName() {
  nameEl.style.setProperty('--nfs', '100px');
  const a = words[0].getBoundingClientRect(), b = words[1].getBoundingClientRect();
  const wide = !mobile;
  const w = wide ? b.right - a.left : Math.max(a.width, b.width);
  const pad = parseFloat(getComputedStyle(nameEl).left) || 20;
  const target = W - pad * 2 - (wide ? 0 : 4);
  nameEl.style.setProperty('--nfs', `${Math.min(wide ? 300 : 200, (100 * target) / w).toFixed(2)}px`);
}
function measure() {
  W = innerWidth; H = innerHeight;
  hz = !reduce && hzQ.matches;
  root.classList.toggle('hz', hz);
  fitName();
  if (hz) {
    dist = Math.max(1, track.scrollWidth - W);
    work.style.setProperty('--wh', `${dist + H}px`);
  } else {
    work.style.removeProperty('--wh');
    track.style.transform = '';
    nums.forEach((n) => (n.style.transform = ''));
  }
  colX.length = 0;
  cols.forEach((c) => colX.push(c.offsetLeft));
  if (hz) ticks.forEach((b, i) => { b.style.left = `${(clamp((colX[i] - W * 0.5) / dist) * 100).toFixed(2)}%`; });
  workTop = abs(work);
  navY.length = 0; navSecs.forEach((el) => navY.push(el ? (el === work ? workTop : abs(el)) : 1e9));
  maxY = Math.max(1, document.documentElement.scrollHeight - H);
  const expTop = abs($('#experience')), aboutTop = abs($('#about')), conTop = abs($('#contact'));
  const ph = mobile ? 0.6 : 1; // phone: gentler pitch travel
  const yaw0 = mobile ? 12 : 0, yaw1 = mobile ? 30 : 42;
  const wEnd = hz ? workTop + dist : workTop + work.offsetHeight - H;
  keys = [
    { y: 0, pitch: 15, yaw: yaw0, dim: 1, hue: 0, calm: 1 },
    { y: workTop, pitch: 15 - 9 * ph, yaw: yaw0, dim: mobile ? 0.5 : 0.62, hue: 0, calm: 0, top: hz ? 1 : 0 },
    { y: wEnd, pitch: 15 - 9 * ph, yaw: yaw1, dim: mobile ? 0.5 : 0.62, hue: 2, calm: 0, top: hz ? 1 : 0, lin: true },
    { y: Math.max(wEnd + 1, expTop), pitch: 15 - 12 * ph, yaw: yaw1 + 5, dim: 0.46, hue: 1.4, calm: 0 },
    { y: Math.max(expTop + 2, aboutTop), pitch: 15 - 12 * ph, yaw: yaw1 + 8, dim: 0.42, hue: 1.1, calm: 0 },
    { y: Math.max(aboutTop + 3, conTop - H * 0.4), pitch: 15 - 12 * ph, yaw: yaw1 + 10, dim: 0.42, hue: 0.9, calm: 0 },
    { y: Math.max(conTop, maxY), pitch: 15 - 8 * ph, yaw: yaw1 + 14, dim: 0.9, hue: 0.5, calm: 0 },
  ];
  sc?.setDpr(dpr); sc?.resize(W, H);
  measureName();
}
const look = { pitch: 15, yaw: 0, dim: 1, hue: 0, calm: 1, top: 0 };
function lookAt(y: number) {
  let i = 0;
  while (i < keys.length - 2 && y >= keys[i + 1].y) i++;
  const a = keys[i], b = keys[i + 1];
  let t = clamp((y - a.y) / Math.max(1, b.y - a.y));
  if (!b.lin) t = ss(t);
  look.pitch = a.pitch + (b.pitch - a.pitch) * t;
  look.yaw = a.yaw + (b.yaw - a.yaw) * t;
  look.dim = a.dim + (b.dim - a.dim) * t;
  look.hue = a.hue + (b.hue - a.hue) * t;
  look.calm = a.calm + (b.calm - a.calm) * t;
  look.top = (a.top ?? 0) + ((b.top ?? 0) - (a.top ?? 0)) * t;
  return look;
}

// reveals: groups of line-masked text + small fades
type Group = { el: HTMLElement; lines: HTMLElement[][]; fades: HTMLElement[]; done: boolean; bars?: boolean };
const groups: Group[] = [];
function group(el: HTMLElement): Group {
  const g: Group = { el, lines: [], fades: $$('[data-fd]', el), done: false };
  const targets = [...(el.matches('[data-rv]') ? [el] : []), ...$$('[data-rv]', el)];
  if (!reduce) {
    g.lines = targets.map(() => []);
    targets.forEach((t, k) => {
      SplitText.create(t, {
        type: 'lines', mask: 'lines', linesClass: 'ln', autoSplit: true,
        onSplit(self) { g.lines[k] = self.lines as HTMLElement[]; if (self.lines.length) gsap.set(self.lines, { yPercent: g.done ? 0 : 110 }); },
      });
    });
    if (g.fades.length) gsap.set(g.fades, { opacity: 0, y: 10 });
  }
  groups.push(g);
  return g;
}
function reveal(g: Group, delay = 0) {
  if (g.done) return; g.done = true;
  g.el.classList.add('on');
  if (reduce) return;
  const ls = g.lines.flat();
  if (ls.length) gsap.to(ls, { yPercent: 0, duration: 1.15, ease: 'expo.out', stagger: 0.05, delay });
  if (g.fades.length) gsap.to(g.fades, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.06, delay: delay + 0.18 });
}

const heroG = group($('.hero'));
const introG = group($('.intro'));
const colG = cols.map((c) => group(c));
const flowG = [...$$('.sec-head'), ...$$('.xp-row'), $('.lead'), $('.contact')].map((el) => group(el));
root.classList.add('ready');

let dpr = Math.min(devicePixelRatio || 1, mobile ? 1.75 : 2);
measure();
document.fonts?.ready.then(() => measure());

// vertical triggers (flow sections always; strip columns when not pinned)
if (reduce || !('IntersectionObserver' in window)) groups.forEach((g) => reveal(g));
else {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const g = groups.find((x) => x.el === e.target);
    if (!g) return;
    if (hz && (g === introG || colG.includes(g))) return; // strip handles these by x
    reveal(g); io.unobserve(e.target);
  }), { rootMargin: '0px 0px -14% 0px', threshold: 0.12 });
  [introG, ...colG, ...flowG].forEach((g) => io.observe(g.el));
  reveal(heroG, 0.15);
}

// in-strip anchors: scroll to the y that brings the column in
const yFor = (el: HTMLElement) => {
  const col = el.closest('.col') as HTMLElement | null;
  if (hz && col) return workTop + clamp(col.offsetLeft - W * 0.32, 0, dist);
  return el.id === 'top' ? 0 : abs(el);
};

// strip state
let shownIdx = -1, navIdx = -2;
function strip(y: number) {
  const x = hz ? clamp(y - workTop, 0, dist) : 0;
  if (hz) {
    track.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0)`;
    const p = x / dist;
    pbar.style.setProperty('--p', p.toFixed(4));
    let k = 0;
    for (let i = 0; i < colX.length; i++) if (colX[i] - x < W * 0.5) k = i;
    if (k !== shownIdx) {
      shownIdx = k;
      pn.textContent = String(k + 1).padStart(2, '0');
      pt.textContent = cols[k].dataset.title!;
      pbar.style.setProperty('--pc', tone ? tone.accent : cols[k].style.getPropertyValue('--c'));
      ticks.forEach((b, i) => b.classList.toggle('on', i <= k));
    }
    // numerals drift a touch slower than the track: depth inside the strip
    for (let i = 0; i < cols.length; i++) {
      const sx = colX[i] - x;
      if (sx > -W * 0.6 && sx < W * 1.1) nums[i].style.transform = `translate3d(${((W * 0.5 - sx) * 0.03).toFixed(1)}px,0,0)`;
    }
    // reveals as columns enter from the right, once the strip is on screen
    if (workTop - y < H * 0.75) {
      if (!introG.done) reveal(introG, 0.05);
      for (let i = 0; i < colG.length; i++) if (!colG[i].done && colX[i] - x < W * 0.9) reveal(colG[i], 0.05);
    }
    root.classList.toggle('inwork', y >= workTop - 2 && y <= workTop + dist + 2);
  }
  root.classList.toggle('sc', y > 24);
  let n = -1;
  for (let i = 0; i < navY.length; i++) if (navY[i] - H * 0.5 <= y) n = i;
  if (n !== navIdx) { navIdx = n; navA.forEach((a, i) => a.classList.toggle('on', i === n)); }
}

function paint(y: number, t: number, px = 0, py = 0) {
  if (!sc) return;
  const l = lookAt(y);
  sc.setView(l.pitch - py * 0.5, l.yaw + px * 0.8);
  sc.setLook(hueAt(l.hue), l.calm, 0.46, l.dim, l.top);
  weaveFrame(y, t);
  sc.render(t);
}

if (reduce) {
  // still frames: redraw only when the look moves a step
  let state = '';
  const draw = () => {
    const y = scrollY;
    strip(y);
    const l = lookAt(y);
    if (weaveOn) weave.style.transform = `translate3d(0,${scrollY}px,0)`;
    const key = `${Math.round(l.pitch)}-${Math.round(l.yaw / 4)}-${l.hue.toFixed(1)}-${l.dim.toFixed(1)}-${Math.round(y / (H * 0.08))}-${W}x${H}`;
    if (key === state) return; state = key;
    paint(y, 24);
  };
  addEventListener('scroll', draw, { passive: true });
  addEventListener('resize', () => { measure(); state = ''; draw(); });
  draw();
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest?.('a[href^="#"]') as HTMLAnchorElement | null;
    if (!a) return;
    const el = document.getElementById(a.hash.slice(1));
    if (!el) return;
    e.preventDefault(); scrollTo({ top: yFor(el) }); history.replaceState(null, '', a.hash);
  });
} else {
  const lenis = new Lenis({ lerp: 0.1, autoRaf: false });
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest?.('a[href^="#"]') as HTMLAnchorElement | null;
    if (!a) return;
    const el = document.getElementById(a.hash.slice(1));
    if (!el) return;
    e.preventDefault();
    lenis.scrollTo(yFor(el), { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
    history.replaceState(null, '', a.hash);
  });
  // keyboard focus inside the strip: keep the pin unscrolled, move the page instead
  pin.addEventListener('focusin', (e) => {
    if (!hz) return;
    pin.scrollLeft = 0;
    lenis.scrollTo(yFor(e.target as HTMLElement), { immediate: true });
  });
  let rz = 0;
  addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { measure(); lenis.resize(); }); });

  const ptr = { nx: 0, ny: 0 };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; ptr.nx = (e.clientX / W) * 2 - 1; ptr.ny = (e.clientY / H) * 2 - 1; }, { passive: true });
  let last = performance.now(), t = 6, visible = true, frames = 0, slow = 0, sx = 0, sy = 0;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    lenis.raf(now);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!visible) return;
    t += dt;
    const y = lenis.animatedScroll ?? scrollY;
    strip(y);
    const ke = 1 - Math.exp(-dt * 3);
    sx += (ptr.nx - sx) * ke;
    sy += (ptr.ny - sy) * ke;
    paint(y, t, sx, sy);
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
