// scroll -> earth roll; name set on the horizon arc; pointer -> parallax + telescope
import Lenis from 'lenis';
import { createScene, type HorizonScene } from './scene';
import { ITEMS } from './items';
import { ss } from './kit';

const root = document.documentElement;
const reduce = root.classList.contains('rm');
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll(s)) as T[];

const canvas = $<HTMLCanvasElement>('#gl');
let sc: HorizonScene | null = null;
try { sc = createScene(canvas, ITEMS.map((i) => i.id)); } catch { root.classList.add('no-gl'); }

const isMobile = () => innerWidth < 720 || innerWidth / innerHeight < 0.8;
let W = innerWidth, H = innerHeight, mobile = isMobile();
const maxDpr = Math.min(devicePixelRatio || 1, 2);
let dpr = mobile ? Math.min(maxDpr, 1.75) : maxDpr;

// scroll anchors: e = 0 hero, k+1 item k centred, N+1 index top, N+2 page end
const arts = $$('.item'), idx = $('#index'), header = $('.top');
let A: number[] = [];
let idxTop = 0, idxBot = 0;
function anchors() {
  const max = document.documentElement.scrollHeight - H;
  A = [0, ...arts.map((a) => a.offsetTop), idx.offsetTop, Math.max(idx.offsetTop + 1, max)];
  idxTop = idx.offsetTop; idxBot = idx.offsetTop + idx.offsetHeight;
}
const eOf = (y: number) => {
  if (y <= 0) return 0;
  for (let j = 0; j < A.length - 1; j++) {
    if (y < A[j + 1]) { const u = (y - A[j]) / (A[j + 1] - A[j]); return j + (u * 0.4 + ss(0.12, 0.88, u) * 0.6); }
  }
  return A.length - 1;
};

// name: letters on the silhouette arc
const name = $('#name'), chs = $$('.name .ch'), base = $('.name .base');
let met: { c: number; b: number }[] = [], tw = 0, fs = 0;
function measureName() {
  chs.forEach((c) => (c.style.transform = ''));
  const b = base.offsetTop;
  met = chs.map((c) => { const cx = c.offsetLeft + c.offsetWidth / 2; c.style.transformOrigin = `${c.offsetWidth / 2}px ${b - c.offsetTop}px`; return { c: cx, b }; });
  tw = chs[chs.length - 1].offsetLeft + chs[chs.length - 1].offsetWidth - chs[0].offsetLeft;
}
function sizeName() {
  if (!sc) return;
  sc.update({ e: 0, t: 0, px: 0, py: 0, act: 0, wind: 0, rocketU: 1, tw: 0 });
  const hz = sc.horizon();
  name.style.fontSize = '100px';
  measureName();
  const want = mobile ? Math.min(W * 0.8, hz.r * 0.82) : Math.min(W * 0.56, hz.r * 0.9);
  fs = Math.max(40, Math.min(190, (100 * want) / tw));
  name.style.fontSize = `${fs}px`;
  measureName();
}
function placeName(sink: number) {
  if (!sc || !met.length) return;
  const hz = sc.horizon();
  const rb = hz.r + fs * 0.01 - sink * fs * 1.05; // baseline a touch under the limb, then down behind it
  const x0 = chs[0].offsetLeft;
  chs.forEach((c, i) => {
    const th = (met[i].c - x0 - tw / 2) / hz.r;
    const x = hz.cx + rb * Math.sin(th), y = hz.cy - rb * Math.cos(th);
    c.style.transform = `translate(${(x - met[i].c).toFixed(1)}px,${(y - met[i].b).toFixed(1)}px) rotate(${th.toFixed(4)}rad)`;
  });
}

function measure() {
  W = innerWidth; H = innerHeight; mobile = isMobile();
  anchors();
  if (sc) { sc.setDpr(dpr); sc.layout(W, H, mobile); sizeName(); }
}

// pointer: parallax, telescope aim, wind in the tree
let px = 0, py = 0, tx = 0, ty = 0, act = 0, lastMove = -1e9, wind = 0, vel = 0;
if (!reduce) {
  addEventListener('pointermove', (ev) => {
    const nx = (ev.clientX / W) * 2 - 1, ny = (ev.clientY / H) * 2 - 1;
    vel += Math.abs(nx - tx) * 2; tx = nx; ty = ny; lastMove = performance.now();
  }, { passive: true });
}

let lenis: Lenis | null = null;
let e = 0, t = 0, last = performance.now(), frames = 0, slow = 0, visible = !document.hidden, onPaper = false;
const start = performance.now();
document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });

function frame(now: number, still = false) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
  const y = lenis ? lenis.animatedScroll : scrollY;
  const paper = y + 60 > idxTop && y + 60 < idxBot;
  if (paper !== onPaper) { header.classList.toggle('on-paper', paper); onPaper = paper; }
  const target = eOf(y);
  if (still) e = Math.round(target);
  else { e += (target - e) * (1 - Math.exp(-dt * 4.5)); if (Math.abs(target - e) < 1e-4) e = target; }
  // index fully covers the scene: skip the frame
  if (y >= idxTop && y + H <= idxBot) return;
  t += dt;
  act = still ? 0 : Math.max(0, Math.min(1, act + (performance.now() - lastMove < 3500 ? dt * 2 : -dt * 0.6)));
  px += (tx * act - px) * (1 - Math.exp(-dt * 3)); py += (ty * act - py) * (1 - Math.exp(-dt * 3));
  vel *= Math.exp(-dt * 2); wind += (Math.min(1, vel) * Math.sin(t * 2.2) - wind) * (1 - Math.exp(-dt * 3));
  if (sc) {
    const ru = still ? 1 : Math.min(1, (now - start - 300) / 5200);
    sc.update({ e, t: still ? 0 : t, px: still ? 0 : px, py: still ? 0 : py, act, wind, rocketU: Math.max(0, ru), tw: still ? 0 : 1 });
    sc.render();
    const sink = ss(0.02, 0.55, e);
    name.style.visibility = sink >= 1 ? 'hidden' : 'visible';
    if (sink < 1) placeName(sink);
  }
  // DPR step-down on slow frames
  if (!still) {
    frames++; if (dt > 0.021) slow++;
    if (frames >= 60) { if (slow > 20 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); sc?.setDpr(dpr); } frames = slow = 0; }
  }
}

measure();
const ready = () => { measure(); root.classList.add('ready'); };
document.fonts?.ready.then(ready) ?? ready();
addEventListener('resize', () => { measure(); if (reduce) frame(performance.now(), true); });
addEventListener('load', () => { anchors(); });

if (reduce) {
  let q = false;
  const draw = () => { q = false; frame(performance.now(), true); };
  addEventListener('scroll', () => { if (!q) { q = true; requestAnimationFrame(draw); } }, { passive: true });
  document.fonts?.ready.then(draw);
  draw();
} else {
  lenis = new Lenis({ anchors: true, lerp: 0.1 });
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    lenis!.raf(now);
    if (!visible) return;
    frame(now);
  };
  requestAnimationFrame(loop);
}
