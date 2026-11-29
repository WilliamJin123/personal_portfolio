// scroll -> eased plate index -> sky turn, orrery, plates; pointer -> view + telescope
import Lenis from 'lenis';
import { createScene, type AtlasScene } from './scene';
import { BODIES, ORBITS, MONTHS, monthMid } from './data';

const root = document.documentElement;
const reduce = root.classList.contains('rm');
const N = BODIES.length;
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll(s)) as T[];
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// clock
const clock = $('#clock');
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', hour12: false });
const tick = () => { clock.textContent = fmt.format(new Date()); };
tick(); setInterval(tick, 10000);

const mobile = matchMedia('(max-width: 720px)').matches;
const canvas = $<HTMLCanvasElement>('#gl');
let sc: AtlasScene | null = null;
try { sc = createScene(canvas, mobile); } catch { root.classList.add('no-gl'); }

const story = $('#work');
const stage = $('.stage');
const indexSec = $('#index');
let W = innerWidth, H = innerHeight, storyTop = story.offsetTop, stopH = H * 0.88;
const maxDpr = Math.min(devicePixelRatio || 1, 2);
let dpr = maxDpr;
function measure() {
  W = innerWidth; H = innerHeight; storyTop = story.offsetTop;
  stopH = (story.offsetHeight - stage.offsetHeight) / (N + 2);
  sc?.setDpr(dpr); sc?.resize(W, H);
}
measure();

// scroll -> stop units: 0 hero, 1 overview, 2..N+1 plates, N+2 overview
const sOf = (y: number) => (y < storyTop ? y / storyTop : 1 + (y - storyTop) / stopH);
const ease = (s: number) => { const i = Math.floor(s); return i + ss(0.2, 0.8, s - i); };

// hero overlay: horizon figures, rocket, trail
const hz = $<SVGSVGElement>('#horizon');
const tube = $<SVGGElement>('#tube');
const rocket = $<SVGSVGElement>('#rocket');
const trailP = $<SVGPathElement>('#trail-p');
const NS = 'http://www.w3.org/2000/svg';
const ghost = document.createElementNS(NS, 'path');
let pathLen = 1;
function buildPath() {
  const p = mobile
    ? [[0.5, 0.6], [0.56, 0.44], [0.7, 0.4], [0.82, 0.31]]
    : [[0.555, 0.56], [0.57, 0.38], [0.6, 0.22], [0.71, 0.12]];
  const q = p.map(([x, y]) => [x * W, y * H]);
  ghost.setAttribute('d', `M${q[0]}C${q[1]} ${q[2]} ${q[3]}`);
  pathLen = ghost.getTotalLength();
}
buildPath();
const figX = () => (mobile ? 0.5 : 0.5) * W;
const figScale = () => (mobile ? 0.95 : W > 1600 ? 1.35 : 1.18);
let phi = 0;
let telAng = 40;

function placeHero(e: number, t: number, px: number, py: number, dt: number) {
  if (!sc) return;
  const op = 1 - ss(0.15, 0.55, e);
  hz.style.opacity = String(op); rocket.style.opacity = String(op); trailP.style.opacity = String(op * 0.8);
  if (op <= 0.001) return;
  // newton: phi so the figure sits at figX
  for (let k = 0; k < 3; k++) {
    const a = sc.horizon(phi), b = sc.horizon(phi + 0.002);
    const d = (b.x - a.x) / 0.002; if (Math.abs(d) < 1e-3) break;
    phi += (figX() - a.x) / d;
  }
  const h = sc.horizon(phi);
  const s = figScale();
  hz.style.transform = `translate(${(h.x - 110).toFixed(1)}px, ${(h.y - 150 + 0.6).toFixed(1)}px) rotate(${h.ang.toFixed(4)}rad) scale(${s})`;
  // telescope: aim at the pointer, inside a sane range
  const pvx = h.x + 20 * s, pvy = h.y - 55 * s;
  const target = px < 0 ? 40 : Math.min(68, Math.max(22, (Math.atan2(pvy - py, px - pvx) * 180) / Math.PI));
  telAng += (target - telAng) * (1 - Math.exp(-dt * 4));
  tube.setAttribute('transform', `rotate(${(-telAng).toFixed(2)} 20 -55)`);
  // rocket drifts out along its trail, scroll carries it on
  const u = Math.min(0.995, 0.55 + 0.2 * (1 - Math.exp(-t / 30)) + e * 0.35);
  const L = u * pathLen;
  const pt = ghost.getPointAtLength(L), p2 = ghost.getPointAtLength(Math.min(pathLen, L + 2));
  const ang = Math.atan2(p2.y - pt.y, p2.x - pt.x);
  const rs = mobile ? 0.8 : 1;
  rocket.style.transform = `translate(${(pt.x - 34 * rs + 4).toFixed(1)}px, ${(pt.y - 12).toFixed(1)}px) rotate(${ang.toFixed(3)}rad) scale(${rs})`;
  rocket.style.transformOrigin = '34px 12px';
  const pts: string[] = [];
  const n = 48;
  for (let i = 0; i <= n; i++) { const q = ghost.getPointAtLength(((L - 26) * i) / n); pts.push(`${q.x.toFixed(1)} ${q.y.toFixed(1)}`); }
  trailP.setAttribute('d', `M${pts.join('L')}`);
}

// projected labels
const lbBody = $$('.lb-body'), lbOrbit = $$('.lb-orbit'), lbMonth = $$('.lb-month'), lbSky = $$('.lb-sky'), lbMoon = $('.lb-moon');
let lw: number[] = [], bw: number[] = [], mw: number[] = [], nw: number[] = [];
const widths = () => { lbBody.forEach((l) => l.classList.remove('short')); lw = lbOrbit.map((l) => l.offsetWidth); bw = lbBody.map((l) => l.offsetWidth); nw = lbBody.map((l) => (l.firstElementChild as HTMLElement).offsetWidth); mw = lbMonth.map((l) => l.offsetWidth); };
widths(); document.fonts?.ready.then(widths);
const put = (el: HTMLElement, x: number, y: number, o: number) => {
  if (o < 0.01) { if (el.style.opacity !== '0') el.style.opacity = '0'; return; }
  el.style.opacity = o.toFixed(3); el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
};
function placeLabels(e: number) {
  if (!sc) return;
  const ov = ss(0.65, 0.98, e) * (1 - ss(1.15, 1.6, e)) + ss(N + 1.4, N + 1.85, e);
  // greedy declutter: bodies try 4 seats, orbits/months drop on overlap
  const R: number[][] = [];
  const hit = (x: number, y: number, w: number, h: number) => R.some((r) => x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1]);
  const take = (x: number, y: number, w: number, h: number) => { R.push([x - 3, y - 2, w + 6, h + 4]); };
  if (ov > 0.01) {
    const q = sc.sunScreen(), r = mobile ? 14 : 24; take(q.x - r, q.y - r, 2 * r, 2 * r);
    const rb = mobile ? 7 : 11;
    BODIES.forEach((_, i) => { const p = sc!.bodyScreen(i); take(p.x - rb, p.y - rb, 2 * rb, 2 * rb); });
  }
  ORBITS.forEach((_, i) => {
    if (ov < 0.01) return put(lbOrbit[i], 0, 0, 0);
    const p = sc!.orbitScreen(i), x = p.x - lw[i] - 4, y = p.y + 2;
    take(x, y, lw[i], 15); put(lbOrbit[i], x, y, ov * 0.95);
  });
  BODIES.forEach((_, i) => {
    if (ov < 0.01) return put(lbBody[i], 0, 0, 0);
    const p = sc!.bodyScreen(i), w = bw[i] || 20;
    const o = mobile ? 10 : 14, seats = [[p.x + o, p.y - 20], [p.x - w - o, p.y - 20], [p.x + o, p.y + o], [p.x - w - o, p.y + o]];
    let s = seats.find(([x, y]) => !hit(x, y, w, 16)), short = false;
    if (!s) { short = true; const ws = nw[i] || 14; s = [[p.x + o, p.y - 20], [p.x - ws - o, p.y - 20], [p.x + o, p.y + o]].find(([x, y]) => !hit(x, y, ws, 16)) ?? [p.x + o, p.y - 20]; }
    if (lbBody[i].classList.contains('short') !== short) lbBody[i].classList.toggle('short', short);
    take(s[0], s[1], short ? nw[i] || 14 : w, 16); put(lbBody[i], s[0], s[1], ov);
  });
  for (let k = 0; k < MONTHS; k++) {
    if (ov < 0.01) { put(lbMonth[k], 0, 0, 0); continue; }
    const p = sc.rimScreen(monthMid(k)), x = p.x - 16, y = p.y - 5, w = mw[k] || 40;
    if (hit(x, y, w, 10)) { put(lbMonth[k], x, y, 0); continue; }
    take(x, y, w, 10); put(lbMonth[k], x, y, ov * 0.9);
  }
  const hero = 1 - ss(0.1, 0.5, e);
  sc.marks.forEach((m, i) => {
    if (hero < 0.01) return put(lbSky[i], 0, 0, 0);
    const p = sc!.skyScreen(m.p);
    const inView = p.z < 1 && p.x > 60 && p.x < W - 80 && p.y > 70 && p.y < H * 0.5;
    put(lbSky[i], p.x + 5, p.y - 15, inView ? hero : 0);
  });
  const mp = sc.moonScreen();
  put(lbMoon, mp.x + (mobile ? -84 : 36), mp.y + (mobile ? -8 : 36), hero);
}

// pointer
let px = -1, py = -1, pnx = 0, pny = 0, snx = 0, sny = 0;
addEventListener('pointermove', (ev) => { if (ev.pointerType === 'touch') return; px = ev.clientX; py = ev.clientY; pnx = (px / W) * 2 - 1; pny = (py / H) * 2 - 1; }, { passive: true });

// reduced motion: still frames, rendered once
function still() {
  if (!sc) return;
  const imgs = $$<HTMLImageElement>('.still img');
  const w = mobile ? 780 : 1200, h = mobile ? 520 : 800;
  sc.setDpr(1); sc.resize(w, h);
  for (let i = 0; i < N; i++) { sc.setState(i + 2, 4); sc.render(); imgs[i].src = canvas.toDataURL('image/png'); }
  sc.setDpr(dpr); sc.resize(W, H);
  sc.setState(0, 0); sc.render();
  placeHero(0, 0, -1, -1, 1); placeLabels(0);
}

const plates = $$('.plate'), navA = $$<HTMLAnchorElement>('.pl-nav a');
const legend = $('.legend'), plNav = $('.pl-nav');

if (reduce || !sc) {
  if (sc) { buildPath(); still(); }
  addEventListener('resize', () => { measure(); buildPath(); if (sc) { sc.setState(0, 0); sc.render(); placeHero(0, 0, -1, -1, 1); placeLabels(0); } });
} else {
  const lenis = new Lenis({ anchors: true, lerp: 0.1 });
  const goTo = (i: number) => lenis.scrollTo(storyTop + (i + 1) * stopH, { duration: 1.6 });
  navA.forEach((a) => a.addEventListener('click', (ev) => { ev.preventDefault(); goTo(+a.dataset.go!); }));
  addEventListener('resize', () => { measure(); buildPath(); widths(); });

  let e = sOf(scrollY), last = performance.now(), t = 0, active = -2, slow = 0, frames = 0, visible = true, wasPast = false;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });

  const loop = (now: number) => {
    requestAnimationFrame(loop);
    lenis.raf(now);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!visible) return;
    const y = lenis.animatedScroll ?? scrollY;
    const s = sOf(y);
    const past = s > N + 2.3;
    if (past !== wasPast) { root.classList.toggle('past', past); wasPast = past; }
    // index covers the scene: stop drawing
    if (indexSec.getBoundingClientRect().top <= 0) return;
    t += dt;
    const target = Math.min(N + 2, ease(Math.max(0, s)));
    e += (target - e) * (1 - Math.exp(-dt * 6));
    if (Math.abs(target - e) < 1e-4) e = target;
    snx += (pnx - snx) * (1 - Math.exp(-dt * 3)); sny += (pny - sny) * (1 - Math.exp(-dt * 3));
    sc!.setPointer(snx, sny);
    sc!.setState(e, t);
    sc!.render();
    placeHero(e, t, px, py, dt);
    placeLabels(e);

    const k = e > 1.5 && e < N + 1.5 ? Math.round(Math.min(N - 1, Math.max(0, e - 2))) : -1;
    if (k !== active) {
      plates.forEach((p, i) => p.classList.toggle('on', i === k));
      navA.forEach((a, i) => a.setAttribute('aria-current', String(i === k)));
      active = k;
    }
    plNav.style.opacity = String(ss(1.4, 1.8, e) * (1 - ss(N + 1.2, N + 1.6, e)));
    legend.classList.toggle('on', (e > 0.72 && e < 1.4) || e > N + 1.6);

    // DPR step-down on slow frames
    frames++;
    if (dt > 0.021) slow++;
    if (frames >= 60) {
      if (slow > 20 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); measure(); }
      frames = slow = 0;
    }
  };
  requestAnimationFrame(loop);
}
