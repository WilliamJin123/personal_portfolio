// b29 room: a different move per handoff.
// flow sections (hero, history, contact): native scroll, [data-r] parallax, .rv reveals once on first entry
// pinned stages (.jw): one pinhole camera (cx, cy, cz); layer at world (X, Y, Z) -> scale 1/(1 + Z - cz), offset (X - cx, Y - cy) * scale
//   stairs (catalog): enter = dive down and back onto stop 0; hold = rest at each stop, move one stair over sm; exit = native unpin
//   pullback (about): enter = native scroll in, lines converge (per-line rate); out = camera backs off while contact rises over it
import Lenis from 'lenis';

const root = document.documentElement, rm = root.classList.contains('rm');
const $$ = <T extends HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (x: number) => x * x * x * (x * (6 * x - 15) + 10);
const P0 = -1.8, BACK = 1.4, DRIFT = 0.04; // dive start (stops), pull-back depth, hold push-in

type Ly = { el: HTMLElement; x: number; y: number; z: number; r: number; vis: boolean; card: boolean; seen: boolean };
type Sec = { w: HTMLElement; st: HTMLElement; id: string; k: string; in: number; hold: number; out: number; stops: number; sh: number; sm: number; dy: number; dz: number; top: number; ly: Ly[]; on: boolean; seen: boolean; key: string };
const num = (el: HTMLElement, k: string) => parseFloat(el.style.getPropertyValue(k)) || 0;
const secs: Sec[] = $$('.jw').map((w) => {
  const dy = +(w.dataset.dy || 0), dz = +(w.dataset.dz || 1);
  return {
    w, st: w.querySelector<HTMLElement>('.jst')!, id: w.id, k: w.dataset.k || '', in: num(w, '--in'), hold: num(w, '--hold'), out: num(w, '--out'),
    stops: +(w.dataset.stops || 0), sh: +(w.dataset.sh || 0), sm: +(w.dataset.sm || 0), dy, dz, top: 0,
    ly: $$('.ly', w).map((el) => {
      const j = el.dataset.j;
      return { el, x: +(el.dataset.x || 0), y: +(el.dataset.y || 0) * dy, z: +(el.dataset.z || 0) * dz, r: j == null ? 1 : 0.7 + +j * 0.2, vis: true, card: el.classList.contains('jc'), seen: false };
    }),
    on: false, seen: false, key: '',
  };
});
const par = $$('[data-r]').map((el) => ({ el, r: +el.dataset.r!, rest: 0, key: '' }));
const bgi = document.querySelector<HTMLElement>('.jbg i');
let vw = innerWidth, vh = innerHeight, max = 1;
const measure = () => {
  vw = innerWidth; vh = secs[0]?.st.clientHeight || innerHeight;
  max = Math.max(1, root.scrollHeight - innerHeight);
  secs.forEach((s) => { s.top = s.w.getBoundingClientRect().top + scrollY; s.key = ''; });
  // parallax rest = the scroll where the element sits at its layout spot: centred in view, clamped to the page
  par.forEach((p) => { p.el.style.transform = ''; const b = p.el.getBoundingClientRect(); p.rest = clamp(b.top + scrollY + b.height / 2 - vh / 2, 0, max); p.key = ''; });
};

// stairs: stop index (float) at hold progress u
const stairs = (s: Sec, u: number) => {
  let p = u * (s.stops * s.sh + (s.stops - 1) * s.sm);
  for (let i = 0; i < s.stops; i++) {
    if (p < s.sh) return i;
    p -= s.sh;
    if (i < s.stops - 1) { if (p < s.sm) return i + ss(p / s.sm); p -= s.sm; }
  }
  return s.stops - 1;
};

function stage(s: Sec, y: number) {
  const t = (y - s.top) / vh, span = s.in + s.hold + s.out;
  const on = t >= (s.in ? 0 : -1) && t <= span + 1; // a dive stage shows only once pinned; a scroll-in stage shows as it arrives
  if (on !== s.on) { s.on = on; s.st.classList.toggle('on', on); }
  if (!on) return;
  if (!s.seen && t >= -0.35) { s.seen = true; requestAnimationFrame(() => requestAnimationFrame(() => s.st.classList.add('in'))); } // two frames: hidden state commits first
  let cy = 0, cz = 0, conv = 0;
  if (s.k === 'stairs') {
    const p = t < s.in ? P0 * (1 - ss(clamp(t / s.in))) : stairs(s, clamp((t - s.in) / s.hold));
    cy = p * s.dy; cz = p * s.dz;
  } else {
    if (t < 0) conv = t; // still scrolling in: lines lag or lead by rate, meet at rest
    else if (t < s.hold) cz = DRIFT * (t / s.hold);
    else cz = DRIFT - BACK * ss(clamp((t - s.hold) / (s.out || 1)));
  }
  const key = `${cy.toFixed(4)},${cz.toFixed(4)},${conv.toFixed(3)}`; if (key === s.key) return; s.key = key;
  for (const l of s.ly) {
    const d = 1 + l.z - cz, sc = d > 0.25 ? (s.k === 'stairs' ? 1 : 1 + l.z) / d : 0; // stairs: true pinhole (far stairs rest small); pullback: every layer rests at 1, depth sets its rate
    const o = sc ? clamp((sc - 0.38) / 0.3) * (1 - clamp((sc - 1.25) / 0.6)) : 0;
    const vis = o > 0.005;
    if (vis !== l.vis) { l.vis = vis; l.el.style.visibility = vis ? '' : 'hidden'; }
    if (!vis) continue;
    const tx = l.x * (vw < 761 ? 0.3 : 1) * sc * vw, ty = (l.y - cy) * sc * vh + (1 - l.r) * conv * vh;
    l.el.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${sc.toFixed(4)})`;
    l.el.style.setProperty('--o', o.toFixed(3));
    if (l.card && !l.seen && sc > 0.8) { l.seen = true; l.el.classList.add('in'); }
  }
}

function frame() {
  const y = scrollY;
  if (bgi) bgi.style.transform = `scale(${(1.02 + 0.14 * clamp(y / max)).toFixed(4)})`;
  root.style.setProperty('--hy', clamp(y / vh).toFixed(3));
  for (const p of par) {
    const off = (y - p.rest) * (1 - p.r);
    if (Math.abs(y - p.rest) > 2 * vh) continue; // off screen: leave the last value
    const k = off.toFixed(1); if (k === p.key) continue; p.key = k;
    p.el.style.transform = `translate3d(0,${k}px,0)`;
  }
  for (const s of secs) stage(s, y);
}

// reveals: once, on first entry
const reveal = (el: Element) => requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); } }), { rootMargin: '0px 0px -14% 0px' });
$$('.rv').forEach((el) => (el.id === 'top' ? reveal(el) : io.observe(el)));

if (!rm) {
  const lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
  // stage anchors land on the hold (catalog's title stop), flow anchors on the section top
  const target = (h: string) => { const s = secs.find((x) => '#' + x.id === h); if (s) return s.top + s.in * vh + 2; const el = h.length > 1 ? document.querySelector<HTMLElement>(h) : null; return el ? el.getBoundingClientRect().top + scrollY : null; };
  $$<HTMLAnchorElement>('.hd nav a').forEach((a) => a.addEventListener('click', (e) => {
    const y = target(a.getAttribute('href')!); if (y == null) return;
    e.preventDefault(); lenis.scrollTo(y, { duration: 1.8 });
  }));
  measure();
  const jump = () => { const s = secs.find((x) => '#' + x.id === location.hash && x.in); if (s) lenis.scrollTo(s.top + s.in * vh + 2, { immediate: true, force: true }); };
  jump(); addEventListener('load', () => requestAnimationFrame(() => { measure(); jump(); }), { once: true }); addEventListener('hashchange', jump);
  frame(); root.classList.add('ready');
  addEventListener('resize', () => { measure(); frame(); });
  const loop = (now: number) => { lenis.raf(now); frame(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
} else root.classList.add('ready');
