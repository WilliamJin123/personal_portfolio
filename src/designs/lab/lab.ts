// b25 layout lab: lenis + one rAF loop for the scroll-linked layouts (deck, rail, depth); split + index state
import Lenis from 'lenis';

const rm = document.documentElement.classList.contains('rm');
const $$ = <T extends HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lenis = rm ? null : new Lenis({ lerp: 0.085, smoothWheel: true });
$$<HTMLAnchorElement>('.hd nav a').forEach((a) => a.addEventListener('click', (e) => { if (!lenis) return; e.preventDefault(); lenis.scrollTo(a.getAttribute('href')!, { offset: -60, duration: 1.4 }); }));

// split: the row nearest the viewport middle is active; its preview shows
const rows = $$('.sp-r'), views = $$('.sp-v');
if (rows.length) {
  const set = (i: number) => { rows.forEach((r, k) => r.classList.toggle('on', k === i)); views.forEach((v, k) => v.classList.toggle('on', k === i)); };
  set(0);
  const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && set(+(e.target as HTMLElement).dataset.i!)), { rootMargin: '-49% 0px -49% 0px' });
  rows.forEach((r) => io.observe(r));
}

// index: one row open at a time; hover opens on fine pointers, click/tap toggles
const ix = $$('.ix-r');
if (ix.length) {
  const open = (r: HTMLElement) => ix.forEach((x) => { const on = x === r; x.classList.toggle('on', on); x.querySelector('.ix-h')!.setAttribute('aria-expanded', String(on)); });
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  ix.forEach((r) => {
    r.querySelector('.ix-h')!.addEventListener('click', () => open(r));
    if (fine) { let t = 0; r.addEventListener('pointerenter', () => { t = window.setTimeout(() => open(r), 120); }); r.addEventListener('pointerleave', () => clearTimeout(t)); }
  });
}

// deck: each card's --p = how far the next card has climbed over it
const dk = $$('.dk-c');
// rail: section height = track overflow + one viewport; x follows the pinned progress
const rl = document.querySelector<HTMLElement>('.rl'), rt = document.querySelector<HTMLElement>('.rl-t');
const fitRail = () => { if (rl && rt) rl.style.height = `${rt.scrollWidth - innerWidth + innerHeight}px`; };
fitRail(); addEventListener('resize', fitRail);
// depth: 5 cards share the pinned stage; t = card's own phase (-1 coming, 0 held, +1 gone)
const dp = document.querySelector<HTMLElement>('.dp'), dc = $$('.dp-c');


// b27 tiers: hero, sections and collage cards get .in once, on first entry
if (document.documentElement.classList.contains('tr')) {
  const io2 = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io2.unobserve(e.target); } }), { rootMargin: '0px 0px -16% 0px' });
  $$('.hero, .sec, .cl-c').forEach((el) => io2.observe(el));
}
const eo = (x: number) => 1 - (1 - x) ** 3;
const ss = (x: number) => x * x * x * (x * (6 * x - 15) + 10); // smootherstep
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// dutch: plane coords (the plane is rotated, so measure along it, never with rotated rects)
const du = document.querySelector<HTMLElement>('.du'), duP = du?.querySelector<HTMLElement>('.du-p'), duT = du?.querySelector<HTMLElement>('.du-t'), duB = du?.querySelector<HTMLElement>('.du-bk'), duC = $$('.du-c');
// spread: burst offsets from each tile's settled slot; inner tiles settle first
const sg = document.querySelector<HTMLElement>('.sg'), sgS = sg?.querySelector<HTMLElement>('.sg-s'), sgC = $$('.sg-c');
let burst: { dx: number; dy: number; rot: number; del: number }[] = [];
const fitSpread = () => {
  if (!sgS || !sgC.length) return;
  sgC.forEach((c) => (c.style.transform = 'none'));
  const sr = sgS.getBoundingClientRect(), cx = sr.left + sr.width / 2, cy = sr.top + sr.height / 2, R = Math.hypot(innerWidth, innerHeight) * 0.4;
  burst = sgC.map((c, i) => {
    const b = c.getBoundingClientRect(), fx = b.left + b.width / 2 - cx, fy = b.top + b.height / 2 - cy;
    const a = i * 2.39996 + 0.6, rr = R * (0.45 + 0.55 * ((i * 0.618) % 1)); // golden-angle ring
    return { dx: Math.cos(a) * rr - fx, dy: Math.sin(a) * rr * 0.78 - fy, rot: ((i * 37) % 50) - 25, del: Math.hypot(fx, fy) };
  });
  const m = Math.max(...burst.map((b) => b.del)) || 1; burst.forEach((b) => (b.del = (b.del / m) * 0.3));
};
fitSpread(); addEventListener('resize', fitSpread);
// orbit
const ob = document.querySelector<HTMLElement>('.ob'), obR = ob?.querySelector<HTMLElement>('.ob-r'), obC = $$('.ob-c');
// collage parallax: [data-r] < 1 lags the scroll, > 1 leads it
const par = $$('[data-r]');

function frame2(vh: number) {
  if (rm) return;
  if (du && duP && duT && duB) {
    const r = du.getBoundingClientRect(), p = clamp(-r.top / (r.height - vh)), pw = duP.clientWidth;
    const w0 = duC[0].offsetWidth, wl = duC[duC.length - 1].offsetWidth;
    const x = lerp(pw / 2 - w0 / 2 + innerWidth * 0.22, pw / 2 - duT.scrollWidth + wl / 2, ss(p));
    duT.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
    const bw = duB.scrollWidth; duB.style.transform = `translate3d(${lerp(pw / 2 - bw * 0.2, pw / 2 - bw * 0.8, p).toFixed(1)}px,0,0)`;
    duP.style.setProperty('--rot', `${(-8 + 3 * p).toFixed(2)}deg`);
    duC.forEach((c) => { const d = x + c.offsetLeft + c.offsetWidth / 2 - pw / 2; c.style.setProperty('--f', ss(clamp(1 - Math.abs(d) / (c.offsetWidth * 1.1))).toFixed(3)); c.style.setProperty('--mx', (-d * 0.05).toFixed(1)); });
  }
  if (sg && burst.length) {
    const r = sg.getBoundingClientRect(), p = clamp((vh * 0.5 - r.top) / ((r.height - vh) * 0.8 + vh * 0.5)); // starts as the stage scrolls in
    sgC.forEach((c, i) => {
      const b = burst[i], e = eo(clamp((p - b.del) / 0.6)), k = 1 - e;
      c.style.transform = `translate3d(${(b.dx * k).toFixed(1)}px,${(b.dy * k).toFixed(1)}px,0) rotate(${(b.rot * k).toFixed(2)}deg) scale(${(0.6 + 0.4 * e).toFixed(3)})`;
      c.style.setProperty('--cap', clamp((e - 0.85) / 0.15).toFixed(2));
    });
  }
  if (ob && obR && obC.length) {
    const r = ob.getBoundingClientRect(), q = clamp(-r.top / (r.height - vh)) * (obC.length - 1);
    const st = Math.min(Math.floor(q), obC.length - 2), f = q - st, ang = -72 * (st + ss(clamp((f - 0.2) / 0.6))); // hold, turn, hold
    const R = (obC[0].offsetWidth / 2) / Math.tan(Math.PI / 5) * 1.12;
    obR.style.setProperty('--ring', `translateZ(${(-R).toFixed(0)}px) rotateX(-7deg) rotateZ(-4deg) rotateY(${ang.toFixed(2)}deg)`);
    obC.forEach((c, i) => { const fc = Math.max(0, Math.cos(((i * 72 + ang) * Math.PI) / 180)); c.style.setProperty('--R', `${R.toFixed(0)}px`); c.style.setProperty('--o', (0.2 + 0.8 * fc).toFixed(3)); c.style.setProperty('--lit', (0.5 + 0.5 * fc).toFixed(3)); c.style.setProperty('--fr', clamp((fc - 0.75) / 0.25).toFixed(3)); });
  }
  par.forEach((el) => {
    const b = el.getBoundingClientRect(), py = +(el.dataset.py || 0), d = b.top - py + b.height / 2 - vh / 2, v = d * (1 - +el.dataset.r!);
    el.dataset.py = String(v); el.style.setProperty('--py', v.toFixed(1));
  });
}

function frame() {
  const vh = innerHeight;
  frame2(vh);
  for (let i = 0; i < dk.length - 1; i++) {
    const a = dk[i].getBoundingClientRect(), b = dk[i + 1].getBoundingClientRect();
    dk[i].style.setProperty('--p', clamp((a.bottom - b.top) / a.height).toFixed(3));
  }
  if (rl && rt) {
    const r = rl.getBoundingClientRect(), p = clamp(-r.top / (r.height - vh));
    rt.style.transform = `translate3d(${(-p * (rt.scrollWidth - innerWidth)).toFixed(1)}px,0,0)`;
    rl.style.setProperty('--rp', p.toFixed(3));
  }
  if (dp && !rm) {
    const r = dp.getBoundingClientRect(), p = clamp(-r.top / (r.height - vh)) * dc.length;
    dc.forEach((c, i) => {
      const t = p - i - 0.5; // -0.5..0.5 around the hold
      const come = clamp((t + 0.9) / 0.6), go = clamp((t - 0.2) / 0.5); // in over 0.6, hold 0.5, out over 0.5
      const s = 0.55 + 0.45 * come + 0.7 * go, o = come * (1 - go);
      c.style.setProperty('--s', s.toFixed(3)); c.style.setProperty('--o', o.toFixed(3)); c.style.setProperty('--bl', `${(go * 8).toFixed(1)}px`);
      c.style.zIndex = String(10 - i);
    });
  }
}
function loop(now: number) { lenis?.raf(now); frame(); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
