// scroll -> camera tilt + aurora palette; pointer -> parallax + telescope; horizon overlay from projection
import Lenis from 'lenis';
import * as THREE from 'three';
import { createScene, type AuroraScene, type Palette } from './scene';

const root = document.documentElement;
const reduce = root.classList.contains('rm');
const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => el.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => Array.from(el.querySelectorAll(s)) as T[];
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const D2R = Math.PI / 180;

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

// palettes: low edge / high tops / peach share
const P: Record<string, Palette> = {
  mint: { low: new THREE.Color('#a3f0d2'), high: new THREE.Color('#c2aeff'), warm: 0.45 },
  lilac: { low: new THREE.Color('#c6b6ff'), high: new THREE.Color('#efb6e6'), warm: 0.35 },
  peach: { low: new THREE.Color('#ffcbb0'), high: new THREE.Color('#d9b2ff'), warm: 0.8 },
};
const RIM: Record<string, string> = { mint: '#a6f2d4', lilac: '#c9b8ff', peach: '#ffc9ab' };

const mobile = matchMedia('(max-width: 760px)').matches;
const canvas = $<HTMLCanvasElement>('#gl');
let sc: AuroraScene | null = null;
try { sc = createScene(canvas, mobile); } catch { root.classList.add('no-gl'); }

// sections, in order, with a palette and a look
type Sec = { el: HTMLElement; pal: string; calm: number; dim: number; top: number; bot: number; label: string };
const secs: Sec[] = [
  { el: $('.hero'), pal: 'mint', calm: 1, dim: 1, top: 0, bot: 0, label: '' },
  { el: $('#work .sec-head'), pal: 'mint', calm: 1, dim: 0.9, top: 0, bot: 0, label: 'Work' },
  ...$$('.item').map((el) => ({ el, pal: el.dataset.pal!, calm: 1, dim: 0.82, top: 0, bot: 0, label: `${String(+el.dataset.i! + 1).padStart(2, '0')} / ${$$('.item').length}  ${el.dataset.title}` })),
  { el: $('#experience'), pal: 'lilac', calm: 1, dim: 0.75, top: 0, bot: 0, label: 'Experience' },
  { el: $('#about'), pal: 'peach', calm: 1, dim: 0.62, top: 0, bot: 0, label: 'About' },
  { el: $('#contact'), pal: 'lilac', calm: 0.6, dim: 0.8, top: 0, bot: 0, label: 'Contact' },
];

let W = innerWidth, H = innerHeight, heroH = H, workTop = H, aboutTop = H * 10;
const maxDpr = Math.min(devicePixelRatio || 1, 2);
let dpr = mobile ? Math.min(maxDpr, 1.75) : maxDpr;
const abs = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;
function measure() {
  W = innerWidth; H = innerHeight;
  heroH = secs[0].el.offsetHeight;
  workTop = abs($('#work .item'));
  aboutTop = abs($('#about'));
  secs.forEach((s) => { s.top = abs(s.el); s.bot = s.top + s.el.offsetHeight; });
  sc?.setDpr(dpr); sc?.resize(W, H);
}
measure();
document.fonts?.ready.then(measure);

// camera tilt above the hero pitch
const tiltAt = (y: number) => {
  const h = clamp(y / heroH);
  return ss(0, 1, h) * 0.5 + clamp((y - workTop) / Math.max(1, aboutTop - workTop)) * 0.28;
};

// palette blend at a scroll position
const pal: Palette = { low: new THREE.Color(), high: new THREE.Color(), warm: 0 };
let calm = 1, dim = 1, secIdx = 0;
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

// horizon overlay
const hz = $<SVGSVGElement>('#hz');
const els = $$<SVGGElement>('#ground .el');
const elA = els.map((e) => +e.dataset.a!);
const obs = $<SVGGElement>('#obs'), tube = $<SVGGElement>('#tube'), sight = $<SVGPathElement>('#sight');
const moon = $<SVGGElement>('#moon'), rocket = $<SVGGElement>('#rocket'), trail = $<SVGPathElement>('#trail');
const trailG = $<SVGLinearGradientElement>('#trailg');
let aim = 42 * D2R;
function overlay(h: number, ptr: { x: number; y: number; on: boolean }) {
  if (!sc) return;
  const s = clamp(H / 820, 0.78, 1.25) * (mobile ? 0.86 : 1);
  let ox = 0, oy = 0, oa = 0;
  els.forEach((e, i) => {
    const p = sc!.limb(elA[i]);
    e.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${(p.ang / D2R).toFixed(2)}) scale(${s.toFixed(3)})`);
    if (e === obs) { ox = p.x; oy = p.y; oa = p.ang; }
  });
  // telescope pivot in screen space; aim at the pointer, else the moon
  const ca = Math.cos(oa), sa = Math.sin(oa);
  const px = ox + (17 * ca + 46 * sa) * s, py = oy + (17 * sa - 46 * ca) * s;
  const mn = mobile ? sc.hero(0.8, 0.36) : sc.hero(0.83, 0.2);
  const tx = ptr.on ? ptr.x : mn.x, ty = ptr.on ? ptr.y : mn.y;
  const want = clamp(Math.atan2(py - ty, tx - px) - -oa, 16 * D2R, 74 * D2R);
  aim += (want - aim) * 0.08;
  tube.setAttribute('transform', `rotate(${(-aim / D2R).toFixed(2)})`);
  const ea = aim - oa, len = Math.hypot(tx - px, ty - py) * 0.9;
  sight.setAttribute('d', `M${(px + Math.cos(ea) * 30 * s).toFixed(1)} ${(py - Math.sin(ea) * 30 * s).toFixed(1)}L${(px + Math.cos(ea) * Math.max(60, len)).toFixed(1)} ${(py - Math.sin(ea) * Math.max(60, len)).toFixed(1)}`);
  // moon
  const mr = (mobile ? 13 : 19) * clamp(H / 820, 0.8, 1.3);
  moon.setAttribute('transform', `translate(${mn.x.toFixed(1)} ${mn.y.toFixed(1)}) scale(${mr.toFixed(2)}) rotate(-24)`);
  // rocket on a dashed arc; scroll moves it along
  const [a, b, c] = mobile ? [[-0.06, 0.5], [0.3, 0.42], [0.62, 0.3]] : [[-0.04, 0.5], [0.36, 0.42], [0.7, 0.2]];
  const q = (u: number) => { const v = 1 - u; return sc!.hero(v * v * a[0] + 2 * v * u * b[0] + u * u * c[0], v * v * a[1] + 2 * v * u * b[1] + u * u * c[1]); };
  const pr = 0.5 + h * 0.4;
  let d = '';
  for (let i = 0; i <= 24; i++) { const p = q((i / 24) * pr); d += `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`; }
  trail.setAttribute('d', d);
  const r0 = q(pr), r1 = q(pr + 0.01), st = q(0);
  trailG.setAttribute('x1', st.x.toFixed(1)); trailG.setAttribute('y1', st.y.toFixed(1));
  trailG.setAttribute('x2', r0.x.toFixed(1)); trailG.setAttribute('y2', r0.y.toFixed(1));
  rocket.setAttribute('transform', `translate(${r0.x.toFixed(1)} ${r0.y.toFixed(1)}) rotate(${(Math.atan2(r1.y - r0.y, r1.x - r0.x) / D2R).toFixed(2)}) scale(${(mobile ? 1 : 1.3).toFixed(2)})`);
}

// charts draw in on arrival
const charts = $$('.chart');
if (reduce || !('IntersectionObserver' in window)) charts.forEach((c) => c.classList.add('on'));
else {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -22% 0px', threshold: 0.25 });
  charts.forEach((c) => io.observe(c));
}

const fnow = $('#fnow'); const fnow0 = fnow.innerHTML;
let shown = -1;
function indicator(k: number) {
  if (k === shown) return; shown = k;
  const s = secs[k];
  fnow.innerHTML = k === 0 ? fnow0 : `<span>${s.label.split('  ')[0]}</span>${s.label.split('  ')[1] ?? ''}`;
  root.classList.toggle('deep', k >= secs.length - 2);
  root.classList.toggle('past', k > 0);
  hz.style.setProperty('--rim', RIM[s.pal]);
}

const ptr = { x: W * 0.6, y: H * 0.3, on: false, nx: 0, ny: 0 };
addEventListener('pointermove', (e) => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = e.pointerType === 'mouse'; ptr.nx = (e.clientX / W) * 2 - 1; ptr.ny = (e.clientY / H) * 2 - 1; }, { passive: true });

if (reduce) {
  // still frames: hero, then sky; redrawn only when the section changes
  let state = '';
  const draw = () => {
    const y = scrollY, k = look(y, true);
    root.classList.toggle('sc', y > 24);
    const deep = y > heroH * 0.5;
    const key = `${deep}-${secs[k].pal}-${W}`;
    indicator(k);
    if (key === state || !sc) return; state = key;
    sc.setView(deep ? 0.8 : 0, 0, 0, 0);
    sc.setLook(pal, calm, mobile ? 0 : 0.46, dim);
    sc.render(24);
    hz.style.display = deep ? 'none' : '';
    if (!deep) overlay(0, { x: 0, y: 0, on: false });
  };
  addEventListener('scroll', draw, { passive: true });
  addEventListener('resize', () => { measure(); state = ''; draw(); });
  draw();
} else {
  const lenis = new Lenis({ anchors: true, lerp: 0.1 });
  addEventListener('resize', measure);
  let last = performance.now(), t = 6, visible = true, frames = 0, slow = 0;
  let tilt = tiltAt(scrollY), sx = 0, sy = 0, scd = false;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    lenis.raf(now);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!visible) return;
    t += dt;
    const y = lenis.animatedScroll ?? scrollY;
    const k = look(y);
    indicator(k);
    if ((y > 24) !== scd) { scd = y > 24; root.classList.toggle('sc', scd); }
    const target = tiltAt(y);
    tilt += (target - tilt) * (1 - Math.exp(-dt * 6));
    const ke = 1 - Math.exp(-dt * 3);
    sx += ((mobile ? 0 : ptr.nx) - sx) * ke; sy += ((mobile ? 0 : ptr.ny) - sy) * ke;
    if (sc) {
      sc.setView(tilt, sx, sy, y * 0.00009);
      sc.setLook(pal, calm, mobile ? 0 : 0.46, mobile && k > 0 ? dim * 0.7 : dim);
      sc.render(t);
      const h = y / heroH;
      const op = 1 - clamp((y - H * 0.3) / (H * 0.45), 0, 1);
      if (op > 0) overlay(h, ptr);
      hz.style.opacity = op.toFixed(3);
      hz.style.visibility = op > 0 ? '' : 'hidden';
    }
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
