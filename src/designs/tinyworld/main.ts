// scroll -> tour position e; pointer -> parallax + telescope; render loop with pause + DPR step-down
import Lenis from 'lenis';
import { createScene, type World } from './scene';
import { STOPS } from './stops';

const root = document.documentElement;
const reduce = root.classList.contains('rm');
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll(s)) as T[];
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const mobile = matchMedia('(max-width: 760px)').matches;
const canvas = $<HTMLCanvasElement>('#gl');
let w: World | null = null;
try { w = createScene(canvas, STOPS, mobile); } catch { root.classList.add('no-gl'); }

// anchors: hero 0, overview 1, each building 2.., outro N+2. e follows the viewport centre
const anchors = $$('[data-e]');
let A: number[] = [], H = innerHeight, W = innerWidth, indexTop = 0;
const maxDpr = Math.min(devicePixelRatio || 1, 2);
let dpr = mobile ? Math.min(maxDpr, 1.75) : maxDpr;
function measure() {
  W = innerWidth; H = innerHeight;
  A = anchors.map((el, i) => (i === 0 ? H / 2 : el.offsetTop + el.offsetHeight / 2));
  indexTop = $('#index').offsetTop;
  if (w) { w.setDpr(dpr); w.resize(W, H); }
}
measure();
document.fonts?.ready.then(measure);
addEventListener('resize', () => { measure(); dirty = true; });

const eOf = (y: number) => {
  const c = y + H / 2;
  if (c <= A[0]) return 0;
  for (let i = 0; i < A.length - 1; i++) {
    if (c < A[i + 1]) { const u = (c - A[i]) / (A[i + 1] - A[i]); return i + (i === 0 ? ss(0, 0.9, u) : ss(0.18, 0.82, u)); }
  }
  return A.length - 1;
};

// hero copy fades as the camera lifts; nav name appears
const heroCopy = $('.hero-copy'), bar = $('.bar');
const sky = (a: { getStyle(): string }, b: { getStyle(): string }) => { root.style.setProperty('--s0', a.getStyle()); root.style.setProperty('--s1', b.getStyle()); };

// pointer
let px = 0, py = 0, tx = 0, ty = 0, hasPointer = false;
if (!reduce) addEventListener('pointermove', (ev) => { if (ev.pointerType === 'touch') return; tx = (ev.clientX / W) * 2 - 1; ty = (ev.clientY / H) * 2 - 1; hasPointer = true; }, { passive: true });

let dirty = true;
let visible = !document.hidden;
document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });

let lenis: Lenis | null = null;
if (!reduce) lenis = new Lenis({ anchors: true, lerp: 0.11 });

let e = eOf(scrollY), t = 0, last = performance.now(), frames = 0, slow = 0, shownE = -1;
const loop = (now: number) => {
  requestAnimationFrame(loop);
  lenis?.raf(now);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
  if (!visible) return;
  const y = lenis ? lenis.animatedScroll : scrollY;
  const covered = y >= indexTop; // index sheet covers the canvas
  canvas.style.visibility = covered ? 'hidden' : 'visible';
  root.classList.toggle('lifted', y > H * 0.35);
  heroCopy.style.opacity = String(1 - ss(0.05, 0.45, y / H));
  bar.classList.toggle('named', y > H * 0.5);
  if (covered || !w) return;

  const target = eOf(y);
  if (reduce) {
    // still frames: snap to the nearest view, draw only when it changes
    const se = Math.round(target);
    if (se === shownE && !dirty) return;
    shownE = se; dirty = false;
    const s = w.setState(se, 0, 0, 0, false);
    sky(s.skyA, s.skyB); w.render();
    return;
  }
  t += dt;
  e += (target - e) * (1 - Math.exp(-dt * 6));
  if (Math.abs(target - e) < 1e-4) e = target;
  px += (tx - px) * (1 - Math.exp(-dt * 4)); py += (ty - py) * (1 - Math.exp(-dt * 4));
  const s = w.setState(e, t, px, py, hasPointer);
  sky(s.skyA, s.skyB);
  w.render();

  // DPR step-down on slow frames
  frames++;
  if (dt > 0.021) slow++;
  if (frames >= 60) {
    if (slow > 20 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); w.setDpr(dpr); w.resize(W, H); }
    frames = slow = 0;
  }
};
requestAnimationFrame(loop);
