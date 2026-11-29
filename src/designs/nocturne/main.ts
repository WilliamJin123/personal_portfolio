// scroll -> g (0 home, 2 overview, 2+i body i) -> camera, cards, labels, callouts, frame
import Lenis from 'lenis';
import * as THREE from 'three';
import { createScene, type NocturneScene } from './scene';
import { BODIES, RINGS, kindLabel } from './data';
import { site } from '../content';

const root = document.documentElement;
const reduce = root.classList.contains('rm');
const N = BODIES.length;
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll(s)) as T[];
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pad = (n: number) => String(n).padStart(2, '0');

const mobile = matchMedia('(max-width: 720px)').matches;
const canvas = $<HTMLCanvasElement>('#gl');
let sc: NocturneScene | null = null;
try { sc = createScene(canvas, mobile); } catch { root.classList.add('no-gl'); }

// clock, Waterloo time
const clock = $('#clock');
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: site.tz, hour: '2-digit', minute: '2-digit', second: reduce ? undefined : '2-digit', hour12: false });
const tz = new Intl.DateTimeFormat('en-US', { timeZone: site.tz, timeZoneName: 'short' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value ?? '';
const tick = () => { clock.textContent = `${fmt.format(new Date())} ${tz}`; };
tick(); setInterval(tick, reduce ? 30000 : 1000);

const system = $('#work'), index = $('#index'), contact = $('#contact');
let W = innerWidth, H = innerHeight, sysTop = 0, idxTop = 0, endTop = 0, vh = H;
const maxDpr = Math.min(devicePixelRatio || 1, 2);
let dpr = mobile ? Math.min(maxDpr, 1.75) : maxDpr;
function measure() {
  W = innerWidth; H = innerHeight; vh = ($('.stage') as HTMLElement).offsetHeight || H;
  sysTop = system.offsetTop; idxTop = index.offsetTop; endTop = contact.offsetTop;
  sc?.setDpr(dpr); sc?.resize(W, H);
}
measure();
const gOf = (y: number) => (y < sysTop ? (2 * y) / sysTop : 2 + (y - sysTop) / vh);

// cards, ruler, frame readout
const cards = $$('.card'), marks = $$('.ruler button'), stage = $('.stage'), where = $('#where');
let active = -2;
function setCard(g: number) {
  const k = g < 1.6 ? -1 : Math.max(0, Math.min(N, Math.round(g - 2)));
  if (k === active) return; active = k;
  cards.forEach((c) => c.classList.toggle('on', +c.dataset.k! === k));
  marks.forEach((d) => d.classList.toggle('on', +d.dataset.go! === k));
  stage.dataset.side = k > 0 ? BODIES[k - 1].frame.side : 'r';
  stage.classList.toggle('lit', k >= 0);
}
function setWhere(y: number, g: number) {
  let s = 'Scroll to follow the sight line';
  if (y > endTop - H * 0.5) s = 'Contact';
  else if (y > idxTop - H * 0.5) s = y > $('#experience').offsetTop - H * 0.5 ? 'Experience' : 'Index';
  else if (g >= 1.6) { const k = Math.max(0, Math.min(N, Math.round(g - 2))); s = k ? `${pad(k)} / ${N} · ${kindLabel(BODIES[k - 1].w.kind)}` : `Overview · ${N} bodies`; }
  else if (g > 0.4) s = 'En route';
  if (where.textContent !== s) where.textContent = s;
}

// overview labels
const tags = $$<HTMLButtonElement>('.tag'), ringTags = $$('.tag-ring'), tagW: number[] = [];
const rp = new THREE.Vector3();
let tagsOn = true;
function setTags(g: number) {
  const o = sc ? 1 - ss(0.1, 0.5, Math.abs(g - 2)) : 0;
  if (o < 0.01) { if (tagsOn) { tagsOn = false; tags.forEach((t) => { t.style.opacity = '0'; t.dataset.on = '0'; }); ringTags.forEach((t) => (t.style.opacity = '0')); } return; }
  tagsOn = true;
  // place top to bottom; a label that hits one already placed steps down a line
  const boxes: number[][] = [];
  sc!.orbs.map((orb, i) => {
    const p = sc!.project(orb.pos, W, H), dx = orb.b.r * sc!.pxPer(orb.pos, H) * (orb.b.frame.kind === 'pair' ? 1.6 : 1);
    return { i, x: p.x + dx + 4, y: p.y - dx - 14 };
  }).sort((a, b) => a.y - b.y).forEach(({ i, x, y }) => {
    const t = tags[i], w = (tagW[i] ||= t.offsetWidth || 120);
    if (x + w > W - 12) x -= w + 2 * (x - sc!.project(sc!.orbs[i].pos, W, H).x);
    for (let n = 0; n < 4 && boxes.some(([bx, by, bw]) => x < bx + bw && bx < x + w && Math.abs(y - by) < 17); n++) y += 17;
    boxes.push([x, y, w]);
    t.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    const oo = mobile && y > H * 0.44 ? 0 : o; // phone: the card owns the lower half
    t.style.opacity = String(oo); t.dataset.on = oo > 0.6 ? '1' : '0';
  });
  RINGS.forEach((_, k) => {
    const p = sc!.project(sc!.ringPoint(k, rp), W, H);
    ringTags[k].style.transform = `translate(${(p.x + 6).toFixed(1)}px, ${(p.y + 4).toFixed(1)}px)`;
    ringTags[k].style.opacity = String(mobile ? 0 : o);
  });
}

// callouts: hairline leaders from a point on the body to a tiny label
const leads = $<SVGSVGElement>('#leads'), callEls = $$('.call');
const paths = callEls.map(() => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); leads.appendChild(p); const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('r', '2.5'); leads.appendChild(c); return { p, c }; });
const cR = new THREE.Vector3(), cU = new THREE.Vector3(), cV = new THREE.Vector3(), anc = new THREE.Vector3();
let callsOn = true;
function setCalls(g: number) {
  const k = Math.round(g - 2), f = 1 - ss(0.12, 0.3, Math.abs(g - 2 - k));
  const show = sc && k >= 1 && k <= N && f > 0.01 && !mobile;
  if (!show) {
    if (callsOn) { callsOn = false; callEls.forEach((e) => (e.style.opacity = '0')); paths.forEach(({ p, c }) => { p.style.opacity = '0'; c.style.opacity = '0'; }); }
    return;
  }
  callsOn = true;
  const cam = sc!.camera;
  cR.setFromMatrixColumn(cam.matrixWorld, 0); cU.setFromMatrixColumn(cam.matrixWorld, 1);
  callEls.forEach((el, j) => {
    const bi = +el.dataset.b!, ci = +el.dataset.c!, { p, c } = paths[j];
    if (bi !== k - 1) { el.style.opacity = '0'; p.style.opacity = '0'; c.style.opacity = '0'; return; }
    const o = sc!.orbs[bi], r = o.b.r, [ax, ay] = o.b.calls[ci].at;
    cV.subVectors(cam.position, o.pos).normalize();
    const z = 1 - ax * ax - ay * ay;
    anc.copy(o.pos).addScaledVector(cR, ax * r).addScaledVector(cU, ay * r);
    if (z > 0) anc.addScaledVector(cV, Math.sqrt(z) * r);
    const a = sc!.project(anc, W, H), cen = sc!.project(o.pos, W, H);
    const R = r * sc!.pxPer(o.pos, H) * (o.b.frame.kind === 'pair' ? 1.6 : 1);
    let dx = a.x - cen.x, dy = a.y - cen.y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    const reach = Math.max(0, R - dl) + 36;
    // keep labels in the open sky: off the panel, off the frame bars
    const cw = Math.min(470, W * 0.37) + 70, side = o.b.frame.side, lw = el.offsetWidth + 12;
    const minX = side === 'l' ? cw : 28, maxX = side === 'r' ? W - cw : W - 28;
    const ex = Math.min(maxX - 34, Math.max(minX + 34, a.x + dx * reach)), ey = Math.min(H - 110, Math.max(100, a.y + dy * reach));
    let right = dx >= 0;
    if (right && ex + 34 + lw > maxX) right = false; else if (!right && ex - 34 - lw < minX) right = true;
    const hx = ex + (right ? 28 : -28); dx = right ? 1 : -1;
    p.setAttribute('d', `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}L${hx.toFixed(1)} ${ey.toFixed(1)}`);
    c.setAttribute('cx', a.x.toFixed(1)); c.setAttribute('cy', a.y.toFixed(1));
    el.style.transform = `translate(${(dx >= 0 ? hx + 6 : hx - 6).toFixed(1)}px, ${(ey - 7).toFixed(1)}px) translateX(${dx >= 0 ? '0' : '-100%'})`;
    // anchor off the open sky: drop it
    const inView = a.x > 20 && a.x < W - 20 && a.y > 70 && a.y < H - 70;
    const vis = String(inView ? f : 0);
    el.style.opacity = vis; p.style.opacity = vis; c.style.opacity = vis;
  });
}

// frame state
let lastY = -1;
function setChrome(y: number, g: number) {
  if (y === lastY) return; lastY = y;
  root.classList.toggle('scrolled', y > vh * 0.4);
  root.classList.toggle('climbing', g > 0.55 && g < 1.6);
  root.classList.toggle('solid', y > idxTop - 60 && y < endTop - H * 0.4);
  root.classList.toggle('in-sys', g >= 1.6 && y < idxTop - H * 0.5);
  setWhere(y, g);
}

// jumps: index rows, legend, labels, ruler
let lenis: Lenis | null = null;
const goTo = (k: number) => {
  const y = sysTop + k * vh;
  if (lenis) lenis.scrollTo(y, { duration: Math.min(3.2, Math.max(1.2, (Math.abs(y - scrollY) / vh) * 0.25)) });
  else scrollTo({ top: y });
};
$$('[data-go]').forEach((el) => el.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const a = t.closest('a');
  if (a && !a.hasAttribute('data-go')) return; // real outbound links
  e.preventDefault(); e.stopPropagation();
  goTo(+el.dataset.go!);
}));

// pointer
let px = 0, py = 0, tx = 0, ty = 0;
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { tx = (e.clientX / W) * 2 - 1; ty = (e.clientY / H) * 2 - 1; } }, { passive: true });
addEventListener('resize', () => { measure(); lastY = -1; tagW.length = 0; if (reduce) frame(true); });

// still frames for reduced motion: snap to the nearest state
let gShown = -99;
function frame(force = false) {
  const y = scrollY, g = gOf(y);
  const gs = g < 0.9 ? 0 : g < 1.6 ? 1 : Math.min(2 + N, Math.round(g));
  setChrome(y, g); setCard(g);
  const end = y + H > endTop + H * 0.3;
  if (!sc) return;
  if (end) { if (force || gShown !== -9) { gShown = -9; sc.setState(0, 1.6, 0, 0, true); sc.render(); } setTags(99); setCalls(99); return; }
  if ((force || gs !== gShown) && y < idxTop) { gShown = gs; sc.setState(gs, 6, 0, 0); sc.render(); }
  setTags(gs); setCalls(gs);
}

if (reduce || !sc) {
  sc?.setTwinkle(false);
  frame(true);
  addEventListener('scroll', () => frame(), { passive: true });
  // paint surfaces in the background, then redraw once
  if (sc) { const step = () => { if (sc!.paintNext()) setTimeout(step, 30); else frame(true); }; setTimeout(step, 200); }
} else {
  lenis = new Lenis({ anchors: true, lerp: 0.1 });
  let e = gOf(scrollY), last = performance.now(), t = 0, slow = 0, frames = 0, visible = true, painting = true, first = 2;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    lenis!.raf(now);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!visible) return;
    const y = lenis!.animatedScroll ?? scrollY, g = gOf(y);
    setChrome(y, g); setCard(g);
    // one surface per frame after the hero is up
    if (painting && --first < 0) painting = sc!.paintNext();
    const end = y + H > endTop + H * 0.3;
    if (y >= idxTop && !end) return; // canvas covered
    t += dt;
    px += (tx - px) * (1 - Math.exp(-dt * 3)); py += (ty - py) * (1 - Math.exp(-dt * 3));
    if (end) { setTags(99); setCalls(99); sc!.setState(0, t, px, py, true); sc!.render(); return; }
    e += (g - e) * (1 - Math.exp(-dt * 6));
    if (Math.abs(g - e) < 1e-4) e = g;
    sc!.setState(e, t, px, py);
    sc!.render();
    setTags(e); setCalls(e);
    // DPR step-down on slow frames
    if (painting) return;
    frames++;
    if (dt > 0.021) slow++;
    if (frames >= 60) {
      if (slow > 20 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); measure(); }
      frames = slow = 0;
    }
  };
  requestAnimationFrame(loop);
}
