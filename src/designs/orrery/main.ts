// scroll -> g (0 home, 2 overview, 2+i body i) -> camera, cards, labels, sky
import Lenis from 'lenis';
import * as THREE from 'three';
import { createScene, type OrreryScene } from './scene';
import { BODIES, RINGS } from './data';

const root = document.documentElement;
const reduce = root.classList.contains('rm');
const N = BODIES.length;
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll(s)) as T[];
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const mobile = matchMedia('(max-width: 720px)').matches;
const canvas = $<HTMLCanvasElement>('#gl');
let sc: OrreryScene | null = null;
try { sc = createScene(canvas, mobile); } catch { root.classList.add('no-gl'); }

const sky = $('.sky'), system = $('#work'), index = $('#index'), contact = $('#contact');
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

// sky: home dusk -> climb -> system night (all pastel-muted, never black)
const SKY = [
  ['#46507c', '#66649a', '#d4a8b8'],
  ['#3d4473', '#56588a', '#8d7aa5'],
  ['#2d3358', '#3c3f6a', '#574b75'],
].map((r) => r.map((c) => new THREE.Color(c)));
const c0 = new THREE.Color(), c1 = new THREE.Color();
let skyKey = -1;
function setSky(g: number) {
  const k = Math.round(Math.min(2, Math.max(0, g)) * 100) / 100;
  if (k === skyKey) return; skyKey = k;
  const a = Math.min(1, Math.floor(k)), f = k - a;
  ['--s0', '--s1', '--s2'].forEach((v, i) => {
    c0.copy(SKY[a][i]); c1.copy(SKY[Math.min(2, a + 1)][i]);
    sky.style.setProperty(v, '#' + c0.lerp(c1, f).getHexString());
  });
}

// cards + step dots
const cards = $$('.card'), dots = $$('.steps button');
const stage = $('.stage');
let active = -2;
function setCard(g: number) {
  const k = g < 1.55 ? -1 : Math.max(0, Math.min(N, Math.round(g - 2)));
  if (k === active) return; active = k;
  cards.forEach((c) => c.classList.toggle('on', +c.dataset.k! === k));
  dots.forEach((d) => d.classList.toggle('on', +d.dataset.k! === k));
  stage.style.setProperty('--scrim', k >= 0 ? '1' : '0');
}

// labels at the overview
const tags = $$<HTMLButtonElement>('.tag'), ringTags = $$('.tag-ring');
const rp = new THREE.Vector3();
let tagsOn = true;
function setTags(g: number) {
  const o = sc ? 1 - ss(0.12, 0.55, Math.abs(g - 2)) : 0;
  if (o < 0.01) { if (tagsOn) { tagsOn = false; tags.forEach((t) => { t.style.opacity = '0'; t.dataset.on = '0'; }); ringTags.forEach((t) => (t.style.opacity = '0')); } return; }
  tagsOn = true;
  sc!.orbs.forEach((orb, i) => {
    const t = tags[i];
    if (mobile) { t.style.opacity = '0'; return; }
    const p = sc!.project(orb.pos, W, H), dx = orb.b.r * sc!.pxPer(orb.pos, H) * (orb.b.w.id === 'solana-sdk' ? 1.3 : 1) + 8;
    t.style.transform = `translate(${(p.x + dx).toFixed(1)}px, ${(p.y - 13).toFixed(1)}px)`;
    t.style.opacity = String(o); t.dataset.on = o > 0.6 ? '1' : '0';
  });
  RINGS.forEach((_, k) => {
    const p = sc!.project(sc!.ringPoint(k, rp), W, H);
    ringTags[k].style.transform = `translate(${(p.x - 30).toFixed(1)}px, ${(p.y + 6).toFixed(1)}px)`;
    ringTags[k].style.opacity = String(o * 0.95);
  });
}

// nav state
let lastY = -1;
function setChrome(y: number, g: number) {
  if (y === lastY) return; lastY = y;
  root.classList.toggle('scrolled', y > vh * 0.5);
  root.classList.toggle('climbing', g > 0.75 && g < 1.75);
  root.classList.toggle('solid', y > idxTop - 70);
  root.classList.toggle('home', y > endTop - 70);
}

// jumps: index rows, legend, labels, dots
let lenis: Lenis | null = null;
const goTo = (k: number) => {
  const y = sysTop + k * vh;
  if (lenis) lenis.scrollTo(y, { duration: Math.min(3.4, Math.max(1.4, Math.abs(y - scrollY) / vh * 0.3)) });
  else scrollTo({ top: y });
};
$$('[data-go]').forEach((el) => el.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('a') && !t.closest('a')!.hasAttribute('data-go')) return; // real outbound links
  e.preventDefault(); e.stopPropagation();
  goTo(+el.dataset.go!);
}));

// pointer
let px = 0, py = 0, tx = 0, ty = 0;
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { tx = (e.clientX / W) * 2 - 1; ty = (e.clientY / H) * 2 - 1; } }, { passive: true });

addEventListener('resize', () => { measure(); lastY = -1; if (reduce) frame(true); });

let gShown = -1;
function frame(force = false) {
  const y = scrollY, g = gOf(y);
  const gs = g < 1 ? 0 : g < 2 ? 2 : Math.min(2 + N, Math.round(g)); // still frames only
  setChrome(y, g); setCard(g); setSky(gs);
  const end = y + H > endTop;
  if (end) { setSky(0); setTags(99); if (sc && (force || gShown !== -9)) { gShown = -9; sc.setState(0, 1.6, 0, 0, true); sc.render(); } return; }
  if (sc && (force || gs !== gShown) && y < idxTop) { gShown = gs; sc.setState(gs, gs === 0 ? 1.6 : 18, 0, 0); sc.render(); }
  setTags(gs);
}

if (reduce || !sc) {
  sc?.setTwinkle(false);
  frame(true);
  addEventListener('scroll', () => frame(), { passive: true });
} else {
  lenis = new Lenis({ anchors: true, lerp: 0.1 });
  let e = gOf(scrollY), last = performance.now(), t = 0, slow = 0, frames = 0, visible = true;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    lenis!.raf(now);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!visible) return;
    const y = lenis!.animatedScroll ?? scrollY, g = gOf(y);
    setChrome(y, g); setCard(g);
    const end = y + H > endTop;
    if (y >= idxTop && !end) return; // canvas fully covered
    t += dt;
    px += (tx - px) * (1 - Math.exp(-dt * 3)); py += (ty - py) * (1 - Math.exp(-dt * 3));
    if (end) { setSky(0); setTags(99); sc!.setState(0, t, px, py, true); sc!.render(); return; }
    e += (g - e) * (1 - Math.exp(-dt * 6));
    if (Math.abs(g - e) < 1e-4) e = g;
    setSky(e);
    sc!.setState(e, t, px, py);
    sc!.render();
    setTags(e);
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
