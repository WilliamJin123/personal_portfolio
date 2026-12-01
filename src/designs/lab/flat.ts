// b30 flat lab engine: one rAF loop, cached boxes, no camera.
// [data-pp] writes --p (0..1): enter = top crosses the bottom edge until it reaches the top (span in screens); center = viewport centre runs through the box;
//   read = box top at 85% of view until its bottom at 45%; through = a sticky section's pinned run. [data-latch] keeps the max (text animates on first entry only)
// [data-arc] clips its own pane (never an ancestor: keeps the frost sampling the sky) to a curved top edge that flattens with --p
// [data-step] lists latch .on once the viewport centre passes them; the type wall and sticky steps pick the item nearest the centre
import Lenis from 'lenis';
import { film } from './film';
import { enter } from './enter';

const root = document.documentElement, rm = root.classList.contains('rm');
const $$ = <T extends HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const $ = <T extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (x: number) => x * x * (3 - 2 * x);
const eo = (x: number) => 1 - (1 - x) ** 3;
const pad = (n: number) => String(n + 1).padStart(2, '0');

let vw = innerWidth, vh = innerHeight, max = 1;
let L: Lenis | null = null; // set once Lenis runs (b32 window scrolls to a tab's step)
const top = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;

type PP = { el: HTMLElement; m: string; span: number; latch: boolean; top: number; h: number; p: number; arc: boolean; done: boolean };
const pps: PP[] = $$('[data-pp]').map((el) => ({ el, m: el.dataset.pp!, span: +(el.dataset.span || 1), latch: 'latch' in el.dataset, top: 0, h: 0, p: -1, arc: 'arc' in el.dataset, done: false }));
const par = $$('[data-r]').map((el) => ({ el, r: +el.dataset.r!, rest: 0, key: '' }));
const bgi = $('.jbg i');
const fcv = $('.jbg .fm');
const fm = fcv && !rm && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ? film(fcv, root) : null; // b39: scroll-scrubbed film over the still

// pickers: index of the item whose centre is nearest the viewport centre
type Pick = { els: HTMLElement[]; c: number[]; cur: number; on: (i: number) => void };
const picks: Pick[] = [];
const pick = (els: HTMLElement[], on: (i: number) => void) => { if (els.length) picks.push({ els, c: [], cur: -1, on }); };
// steps: latch .on once the centre line passes the item top
const steps = $$('[data-step]').map((el) => ({ el, top: 0, on: false }));

const measure = () => {
  vw = innerWidth; vh = innerHeight; max = Math.max(1, root.scrollHeight - vh);
  fm?.fit();
  for (const p of pps) { const st = p.el.style.transform; p.el.style.transform = ''; p.top = top(p.el); p.h = p.el.offsetHeight; p.el.style.transform = st; }
  par.forEach((p) => { p.el.style.transform = ''; const b = p.el.getBoundingClientRect(); p.rest = p.el.closest('.jh-o') ? 0 : clamp(b.top + scrollY + b.height / 2 - vh / 2, 0, max); p.key = ''; }); // /one hero: at rest on first paint
  for (const k of picks) k.c = k.els.map((e) => { const b = e.getBoundingClientRect(); return b.top + scrollY + b.height / 2; });
  for (const s of steps) s.top = top(s.el);
  for (const p of pps) if (p.arc) { p.done = false; p.p = -1; }
  for (const f of fits) f();
};

function arc(p: PP, e: number) {
  if (e >= 1) { if (!p.done) { p.done = true; p.el.style.clipPath = ''; } return; }
  p.done = false;
  const w = p.el.offsetWidth, h = p.h, d = (1 - e) * Math.min(vh * 0.22, vw * 0.16);
  p.el.style.clipPath = `path('M0 ${d.toFixed(1)} Q ${(w / 2).toFixed(1)} ${(-d).toFixed(1)} ${w} ${d.toFixed(1)} V ${h} H 0 Z')`;
}

const hooks: ((y: number) => void)[] = [];
const fits: (() => void)[] = []; // per-module measure, run after the shared one
const hyEls = $$('.jh, .hd'); let hyk = ''; // --hy readers: journey.css .jh > *, flat.css .hd-nf and one.css .hd::before (inherit from .hd)

function frame() {
  const y = scrollY;
  if (bgi) bgi.style.transform = `scale(${(1.02 + 0.14 * clamp(y / max)).toFixed(4)})`;
  fm?.draw(y, max);
  const hy = clamp(y / vh).toFixed(3);
  if (hy !== hyk) { hyk = hy; for (const e of hyEls) e.style.setProperty('--hy', hy); } // only its readers: on <html> it restyled the whole page each frame
  for (const p of par) {
    if (Math.abs(y - p.rest) > 2 * vh) continue;
    const k = ((y - p.rest) * (1 - p.r)).toFixed(1); if (k === p.key) continue; p.key = k;
    p.el.style.transform = `translate3d(0,${k}px,0)`;
  }
  for (const p of pps) {
    let v: number;
    if (p.m === 'enter') v = (y + vh - p.top) / (vh * p.span);
    else if (p.m === 'center') v = (y + vh / 2 - p.top) / p.h;
    else if (p.m === 'read') v = (y + vh * 0.85 - p.top) / (p.h + vh * 0.4);
    else v = (y - p.top) / Math.max(1, p.h - vh);
    v = clamp(v);
    if (p.latch) v = Math.max(v, p.p);
    if (Math.abs(v - p.p) < 0.0005) continue;
    p.p = v; p.el.style.setProperty('--p', v.toFixed(4));
    if (p.latch && v >= 1) p.el.classList.add('full');
    if (p.arc) arc(p, eo(v));
  }
  const mid = y + vh / 2;
  for (const s of steps) if (!s.on && s.top < mid) { s.on = true; s.el.classList.add('on'); }
  for (const k of picks) {
    let b = 0, bd = Infinity;
    k.c.forEach((c, i) => { const d = Math.abs(c - mid); if (d < bd) { bd = d; b = i; } });
    if (b !== k.cur) { k.cur = b; k.on(b); }
  }
  for (const h of hooks) h(y);
}

// ---- type: big-type wall + sticky preview
const ty = $('.ty');
if (ty) {
  const ts = $$('.ty-t', ty), vs = $$('.ty-v', ty), ms = $$('.ty-mt [data-i]', ty);
  let last = -1;
  pick(ts, (i) => {
    const down = i > last; last = i;
    ts.forEach((t, j) => t.classList.toggle('on', j === i));
    vs.forEach((v, j) => { v.classList.toggle('on', j === i); v.classList.toggle('up', j !== i && (down ? j < i : j > i)); });
    ms.forEach((m, j) => m.classList.toggle('on', j === i));
  });
  const k = picks[picks.length - 1];
  let live = false;
  hooks.push((y) => { // preview shows only while a title sits near the centre band
    const mid = y + vh / 2, on = mid > k.c[0] - vh * 0.3 && mid < k.c[k.c.length - 1] + vh * (vw < 761 ? 0 : 0.3); // phone: preview sits low, would cover the marquee
    if (on !== live) { live = on; ty.classList.toggle('live', on); }
  });
}

// ---- timeline / sticky steps: counter + frame swap
const cnt = $('#hist .cnt-n');
const tl = $$('.tl-s');
if (tl.length) pick(tl, (i) => { if (cnt) cnt.textContent = pad(i); });
const ssv = $$('.ss-v'), sss = $$('.ss-s');
if (sss.length) pick(sss, (i) => { ssv.forEach((v, j) => v.classList.toggle('on', j === i)); sss.forEach((s, j) => s.classList.toggle('cur', j === i)); });

// ---- marquee: direction follows the scroll, speed kicks with velocity, paused off screen
const mq = $('.mq-t');
if (mq && !rm) {
  const a = mq.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }], { duration: 32000, iterations: Infinity, easing: 'linear' });
  let ly = scrollY, dir = 1, rate = 1;
  new IntersectionObserver(([e]) => (e.isIntersecting ? a.play() : a.pause())).observe(mq.parentElement!);
  hooks.push((y) => {
    const dy = y - ly; ly = y;
    if (Math.abs(dy) > 0.5) dir = dy > 0 ? 1 : -1;
    const want = dir * (1 + Math.min(Math.abs(dy) / 6, 5));
    rate += (want - rate) * 0.12;
    if (Math.abs(a.playbackRate - rate) > 0.01) a.playbackRate = rate;
  });
}

// ---- shutter catalog: venetian swap between pinned panels; out keeps [s,1] of each slat, in fills [0,s]: they never overlap (no doubled frost)
const sc = $('.sc');
if (sc && !rm) {
  const ps = $$('.sc-p', sc), n = ps.length, pp = pps.find((p) => p.el === sc)!, c = $('.cnt-n', sc);
  let key = '';
  hooks.push(() => {
    const t = clamp(pp.p) * (n - 0.6); // last panel holds the final 0.6
    const k = Math.min(n - 2, Math.floor(t)), u = clamp((t - k - 0.2) / 0.6), s = ss(u);
    const cur = s >= 0.5 ? k + 1 : k;
    const kk = `${k},${s.toFixed(3)}`; if (kk === key) return; key = kk;
    ps.forEach((p, i) => {
      const vis = i === k || (i === k + 1 && s > 0);
      p.classList.toggle('v', vis);
      if (!vis) return;
      if (s <= 0 || s >= 1) { p.style.removeProperty('--a'); p.style.removeProperty('--b'); p.classList.remove('sl'); if (s >= 1 && i === k) p.classList.remove('v'); return; }
      p.classList.add('sl');
      p.style.setProperty('--a', i === k ? s.toFixed(4) : '0');
      p.style.setProperty('--b', i === k ? '1' : s.toFixed(4));
    });
    if (c) c.textContent = pad(cur);
    if (!sc.classList.contains('in') && pp.p > 0) sc.classList.add('in');
  });
}

// ---- sticky statements: one statement at a time; words stagger only the first time
const stt = $('.stt');
if (stt && !rm) {
  const ls = $$('.stt-l', stt), ds = $$('.stt-c i', stt), pp = pps.find((p) => p.el === stt)!;
  let cur = -1;
  hooks.push((y) => {
    if (y + vh * 0.55 < pp.top) return; // first statement is up as the section arrives: no empty sky before the pin
    const i = Math.min(ls.length - 1, Math.floor(clamp(pp.p) * ls.length * 0.999));
    if (i === cur) return;
    if (cur >= 0) ls[cur].classList.add('seen');
    cur = i;
    ls.forEach((l, j) => { l.classList.toggle('on', j === i); l.classList.toggle('past', j < i); });
    ds.forEach((d, j) => d.classList.toggle('on', j <= i));
  });
}

// ---- index table: one fill glides between rows (hover devices only)
const itt = $('.it-t');
if (itt && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const hl = $('.it-hl', itt)!;
  $$('.it-r', itt).forEach((r) => r.addEventListener('pointerenter', () => {
    hl.style.setProperty('--y', `${r.offsetTop}px`); hl.style.setProperty('--h', `${r.offsetHeight}px`);
    itt.classList.add('hov');
  }));
  itt.addEventListener('pointerleave', () => itt.classList.remove('hov'));
}

// ---- queued reveal: entries join a queue, one leaves every 90 ms
const q: Element[] = [];
let qt = 0;
const drain = () => { const el = q.shift(); if (el) el.classList.add('in'); qt = q.length ? window.setTimeout(drain, 90) : 0; };
const qio = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  const g = e.target.closest('.wn-g'); // tile grid reveals as one group: its bottom row can sit under the -10% line in a pinned window
  for (const el of g ? $$('.q', g) : [e.target]) if (!el.classList.contains('in') && !q.includes(el)) { q.push(el); qio.unobserve(el); }
  if (!qt) qt = window.setTimeout(drain, 0);
}), { rootMargin: '0px 0px -10% 0px' });
$$('.q').forEach((el) => qio.observe(el));

// ---- layout flip: Large / Small; FLIP on translate + scale, interruptible (reads the live rect)
const gf = $('.gf-g');
if (gf) {
  const bs = $$<HTMLButtonElement>('.gf-tg button'), cs = $$('.gf-c', gf);
  bs.forEach((b) => b.addEventListener('click', () => {
    if (gf.dataset.l === b.dataset.l) return;
    const r0 = cs.map((c) => c.getBoundingClientRect());
    cs.forEach((c) => c.getAnimations().forEach((a) => a.cancel()));
    gf.dataset.l = b.dataset.l; bs.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (rm) { measure(); return; }
    cs.forEach((c, i) => {
      const r1 = c.getBoundingClientRect(), a = r0[i];
      c.animate([{ transform: `translate(${a.left - r1.left}px,${a.top - r1.top}px) scale(${a.width / r1.width},${a.height / r1.height})` }, { transform: 'none' }],
        { duration: 620, easing: 'cubic-bezier(0.77, 0, 0.175, 1)', delay: i * 30 }); // MV-6 ease-in-out: moving on screen
    });
    setTimeout(measure, 700);
  }));
}

// ---- burst (spread, spread→bento): pinned stage; [data-bt] tiles fly in from a golden-angle ring and settle into their own slots, inner tiles first;
//   [data-bx] extras start in the ring and fly off. .mv drops the frost while anything moves (b30: frost re-sampling doubles p95); .dn once settled
type Burst = { el: HTMLElement; top: number; h: number; p: number; run: () => number; settle: () => number };
const bursts: Burst[] = [];
const SETTLE = 0.9; // max delay 0.3 + 0.6 run
$$('[data-burst]').forEach((el) => {
  const st = $('[data-stage]', el)!, ts = $$('[data-bt]', el), xs = $$('[data-bx]', el), g = $('.bn2-g', el);
  let B: { dx: number; dy: number; rot: number; del: number }[] = [], X: { x: number; y: number; rot: number }[] = [], key = '';
  const rv = +(el.dataset.run || 0); // fixed run in screens (spread→bento: the rest of the pin is the hold)
  const b: Burst = { el, top: 0, h: 0, p: -1, run: () => (rv ? rv * vh : (b.h - vh) * 0.8 + vh * 0.5), settle: () => b.top - vh * 0.5 + SETTLE * b.run() };
  bursts.push(b);
  const fit = () => {
    if (g) g.dataset.on = '-1';
    ts.forEach((c) => (c.style.transform = 'none'));
    const sr = st.getBoundingClientRect(), cx = sr.left + sr.width / 2, cy = sr.top + sr.height / 2, R = Math.hypot(vw, vh) * 0.4;
    B = ts.map((c, i) => {
      const r = c.getBoundingClientRect(), fx = r.left + r.width / 2 - cx, fy = r.top + r.height / 2 - cy;
      const a = i * 2.39996 + 0.6, rr = R * (0.45 + 0.55 * ((i * 0.618) % 1));
      return { dx: Math.cos(a) * rr - fx, dy: Math.sin(a) * rr * 0.78 - fy, rot: ((i * 37) % 50) - 25, del: Math.hypot(fx, fy) };
    });
    const m = Math.max(...B.map((x) => x.del)) || 1; B.forEach((x) => (x.del = (x.del / m) * 0.3));
    X = xs.map((_, k) => { const a = (k + ts.length) * 2.39996 + 0.6, rr = R * (0.5 + 0.5 * (((k + ts.length) * 0.618) % 1)); return { x: Math.cos(a) * rr, y: Math.sin(a) * rr * 0.78, rot: ((k * 53) % 40) - 20 }; });
    b.top = top(el); b.h = el.offsetHeight; key = '';
  };
  fits.push(fit);
  if (rm) { el.classList.add('dn'); return; }
  hooks.push((y) => {
    const p = clamp((y + vh * 0.5 - b.top) / b.run());
    const k0 = p.toFixed(4); if (k0 === key) return; key = k0; b.p = p;
    ts.forEach((c, i) => {
      const t = B[i], e = eo(clamp((p - t.del) / 0.6)), k = 1 - e;
      c.style.transform = k < 0.0005 ? 'none' : `translate3d(${(t.dx * k).toFixed(1)}px,${(t.dy * k).toFixed(1)}px,0) rotate(${(t.rot * k).toFixed(2)}deg) scale(${(0.6 + 0.4 * e).toFixed(3)})`;
      c.style.setProperty('--cap', clamp((e - 0.85) / 0.15).toFixed(2));
    });
    const ex = eo(clamp((p - 0.15) / 0.6)); // extras: hold in the ring, then fly out past the edges
    xs.forEach((x, k) => {
      const s = X[k], f = 1 + 1.6 * ex;
      x.style.transform = `translate3d(${(s.x * f).toFixed(1)}px,${(s.y * f).toFixed(1)}px,0) rotate(${(s.rot * (1 + ex)).toFixed(2)}deg) scale(${(0.6 - 0.2 * ex).toFixed(3)})`;
      x.style.opacity = (1 - ex).toFixed(3);
    });
    const done = p >= SETTLE;
    el.classList.toggle('mv', p > 0 && !done);
    if (done !== el.classList.contains('dn')) { el.classList.toggle('dn', done); if (!done && g) { g.dataset.on = '-1'; } }
  });
});

// ---- bento+: the live tile takes the room (grid tracks per data-on, CSS), a glass light follows the cursor through a spring (MV-24), detail reveals
//   hover devices: pointer + focus; touch: the tile nearest the centre (pinned burst: by progress once settled)
const bg2 = $('.bn2-g');
if (bg2) {
  const cs = $$('.bn2-c', bg2), sec = bg2.closest<HTMLElement>('.bn2')!, isB = 'burst' in sec.dataset;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const ok = () => !isB || sec.classList.contains('dn');
  const set = (i: number) => { if (!ok()) i = -1; if (bg2.dataset.on !== String(i)) bg2.dataset.on = String(i); cs.forEach((c, j) => c.classList.toggle('on', j === i)); };
  // light: target + spring per tile
  const L = cs.map(() => ({ tx: 0, ty: 0, x: 0, y: 0, w: 1, h: 1, act: false }));
  if (fine) {
    cs.forEach((c, i) => {
      c.addEventListener('pointerenter', (e) => { const r = c.getBoundingClientRect(); L[i].x = L[i].tx = e.clientX - r.left; L[i].y = L[i].ty = e.clientY - r.top; L[i].w = r.width; L[i].h = r.height; L[i].act = true; set(i); });
      c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); L[i].tx = e.clientX - r.left; L[i].ty = e.clientY - r.top; L[i].w = r.width; L[i].h = r.height; });
    });
    bg2.addEventListener('pointerleave', () => { L.forEach((l) => (l.act = false)); set(-1); });
    hooks.push(() => {
      for (let i = 0; i < cs.length; i++) {
        const l = L[i]; if (!l.act) continue;
        l.x += (l.tx - l.x) * 0.16; l.y += (l.ty - l.y) * 0.16;
        cs[i].style.setProperty('--x', `${l.x.toFixed(1)}px`); cs[i].style.setProperty('--y', `${l.y.toFixed(1)}px`);
        cs[i].style.setProperty('--dx', ((0.5 - l.x / l.w) * 14).toFixed(2)); cs[i].style.setProperty('--dy', ((0.5 - l.y / l.h) * 10).toFixed(2)); // media drifts against the cursor
      }
    });
  } else if (isB) {
    const bb = bursts.find((x) => x.el === sec)!;
    let cur = -2;
    hooks.push((y) => { // hold = settle .. pin end, split evenly
      const s0 = bb.settle(), q = (y - s0) / Math.max(1, bb.top + bb.h - vh - s0);
      const i = y < s0 ? -1 : Math.min(cs.length - 1, Math.floor(clamp(q) * cs.length * 0.999)); if (i !== cur) { cur = i; set(i); }
    });
  } else pick(cs, set);
  bg2.addEventListener('focusin', (e) => { const c = (e.target as HTMLElement).closest<HTMLElement>('.bn2-c'); if (c) set(cs.indexOf(c)); });
  bg2.addEventListener('focusout', (e) => { if (!bg2.contains(e.relatedTarget as Node)) set(-1); });
  if (!fine) cs.forEach((c) => { c.style.setProperty('--x', '50%'); c.style.setProperty('--y', '24%'); });
}

// ---- b32 window: tabs = projects. One go(i) for both modes (-1 = new tab page). Scroll mode derives i from the pinned run, so the scroll position is the only state
//   new tab page <-> project: the page grows from / shrinks into its tile (clip-path FLIP); project <-> project: pages slide in tab order (CSS, retargets mid-way)
const wn = $('.wn');
if (wn) {
  const sm = wn.dataset.wn === 'scroll' && !rm; // reduced: no pin, click behaviour
  const w = $('.wn-w', wn)!, pv = $('.wn-pv', wn)!, nt = $('.wn-nt', wn)!, cn = $('.wn-cn', wn);
  const P = $$('.wn-p', wn), TB = $$('.wn-tb', wn), TW = $$('.wn-tw', wn), U = $$('.wn-u', wn), tiles = $$('.wn-t', wn), N = tiles.length;
  const pg = (o: number) => P.find((p) => +p.dataset.o! === o)!;
  const pp = pps.find((p) => p.el === wn);
  const open = new Set<number>();
  // skins: browser history over tabs; closed tabs drop out (purge), so back and forward land only on open tabs
  const hs: number[] = [-1], bk = $<HTMLButtonElement>('.wn-bk', wn), fw = $<HTMLButtonElement>('.wn-fw', wn), rl = $('.wn-rl svg', wn), hair = $('.wn-hair', wn);
  let hi = 0, rla: Animation[] = [];
  const nav = () => { if (bk) bk.disabled = hi <= 0; if (fw) fw.disabled = hi >= hs.length - 1; };
  const purge = (o: number) => {
    const n: number[] = []; let k = 0;
    hs.forEach((v, j) => { if (v === o || v === n[n.length - 1]) { if (j <= hi) k++; } else n.push(v); });
    hs.splice(0, hs.length, ...n); hi = Math.max(0, hi - k);
  };
  let cur = -1, ft: Animation | null = null, secTop = 0, rk = '', sk = '';
  fits.push(() => { secTop = top(wn); });
  if (root.classList.contains('one')) { // b33: no frost while the page scrolls (CPU blur re-sampling: p95 33 -> 17 ms); frosts back 180 ms after the last scroll
    let st = 0;
    addEventListener('scroll', () => { if (!st) w.classList.add('scr'); else clearTimeout(st); st = window.setTimeout(() => { w.classList.remove('scr'); st = 0; }, 180); }, { passive: true });
  }
  // tile box as an inset() of the page area; measured against the new tab page box, so its own slide offset cancels out
  const inset = (o: number) => {
    const r = tiles[o].getBoundingClientRect(), b = nt.getBoundingClientRect();
    return `inset(${(r.top - b.top).toFixed(1)}px ${(b.right - r.right).toFixed(1)}px ${(b.bottom - r.bottom).toFixed(1)}px ${(r.left - b.left).toFixed(1)}px round 18px)`;
  };
  // full: the demo video plays only while its tab is current and the window is on screen (MO-30); reduced motion waits for the button
  const V = $$<HTMLVideoElement>('.wn-bd video', wn);
  let vwant = !rm, von = false;
  const vsync = () => V.forEach((v) => {
    const b = v.parentElement!.querySelector('.wn-pl')!;
    b.toggleAttribute('data-on', vwant); b.setAttribute('aria-label', vwant ? 'Pause video' : 'Play video');
    if (vwant && von && v.closest('.wn-p')!.classList.contains('cur')) v.play().catch(() => {}); else v.pause();
  });
  if (V.length) new IntersectionObserver(([e]) => { von = e.isIntersecting; vsync(); }, { threshold: 0.2 }).observe(w);
  // skins: the playhead follows currentTime; no transition on the loop's jump back
  V.forEach((v) => { const tl = v.parentElement!.querySelector<HTMLElement>('.wn-tl'); if (!tl) return; let last = 0;
    v.addEventListener('timeupdate', () => { const t = v.duration ? v.currentTime / v.duration : 0; tl.classList.toggle('jp', t < last); last = t; tl.style.setProperty('--vt', t.toFixed(4)); }); });
  // desk view (?tap=1, a phone has no hover): first tap shows the tile's hover look, second tap opens
  if (root.classList.contains('tapv')) document.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('.wn-t'), was = !!t?.classList.contains('hv');
    tiles.forEach((x) => x.classList.remove('hv'));
    if (t && !was) { t.classList.add('hv'); e.preventDefault(); e.stopPropagation(); }
  }, true);
  const settle = () => { // end of a FLIP: drop holds without a visible slide
    P.forEach((p) => { p.classList.add('ft'); p.classList.remove('hold'); p.style.zIndex = ''; });
    ft?.cancel(); ft = null; w.classList.remove('mv');
    requestAnimationFrame(() => requestAnimationFrame(() => P.forEach((p) => p.classList.remove('ft'))));
  };
  const go = (i: number, h = true) => {
    if (i === cur) return;
    const prev = cur; cur = i;
    if (h) { hs.splice(hi + 1); hs.push(i); hi = hs.length - 1; } nav();
    if (ft) settle();
    if (i >= 0 && !open.has(i)) { open.add(i); TW[i].classList.add('op'); }
    const flip = !rm && (prev === -1) !== (i === -1);
    if (flip) {
      const o = i === -1 ? prev : i, page = pg(o), grow = i !== -1, cl = inset(o);
      P.forEach((p) => p.classList.add('ft'));
      (grow ? nt : page).classList.add('hold');
      if (!grow) page.style.zIndex = '3';
      w.classList.add('mv');
      ft = grow
        ? page.animate([{ clipPath: cl }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { duration: 520, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'both' })
        : page.animate([{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: cl }], { duration: 380, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'both' }); // exit faster (MO-7)
      ft.onfinish = settle;
    }
    P.forEach((p) => { const o = +p.dataset.o!; p.classList.toggle('cur', o === i); p.classList.toggle('l', o < i); p.classList.toggle('r', o > i); });
    TB.forEach((t) => { const on = +t.dataset.o! === i; t.classList.toggle('cur', on); (t.matches('button') ? t : $('.wn-tab', t)!).toggleAttribute('aria-current', on); });
    TW.forEach((t, j) => t.classList.toggle('on', j === i));
    U.forEach((u) => u.classList.toggle('cur', +u.dataset.o! === i));
    w.toggleAttribute('data-lt', i >= 0);
    const skin = i >= 0 ? pg(i).dataset.sk : undefined; if (skin) w.dataset.sk = skin; else delete w.dataset.sk; // the bar takes the open tab's look
    if (cn) cn.textContent = String(i + 1);
    if (V.length) vsync();
  };
  // reload: the page entrance plays again (rise + fade, 60 ms stagger), the hair sweeps like a load bar, the video starts over
  const reload = () => {
    rla.forEach((a) => a.cancel()); // also drops the sweep's held end state
    const p = cur < 0 ? nt : pg(cur), ez = 'cubic-bezier(0.23, 1, 0.32, 1)';
    const parts = $$(cur < 0 ? '.meta, .wn-g > li' : '.wn-bh, .wn-bm, .wn-f', p);
    rla = parts.map((el, k) => el.animate(rm ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }], { duration: rm ? 200 : 460, delay: rm ? 0 : 90 + k * 60, easing: ez, fill: 'backwards' }));
    if (!rm && rl) rla.push(rl.animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 520, easing: ez }));
    if (!rm && hair) rla.push(hair.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 600 }), hair.firstElementChild!.animate([{ scale: '0 1' }, { scale: '1 1' }], { duration: 420, easing: ez, fill: 'forwards' }));
    const v = $<HTMLVideoElement>('video', p); if (v) { v.currentTime = 0; vsync(); }
  };
  // scroll mode: steps = new tab page + one per project
  const S = N + 1;
  const stepY = (o: number) => pp!.top + ((o + 1 + 0.4) / S) * Math.max(1, pp!.h - vh);
  const to = (o: number) => {
    if (!sm) { go(o); return; }
    const y = stepY(o); if (L) L.scrollTo(y, { duration: 1.1 }); else scrollTo(0, y);
  };
  wn.addEventListener('click', (e) => {
    const t = e.target as HTMLElement, x = t.closest<HTMLElement>('[data-x]');
    if (t.closest('.wn-pl')) { vwant = !vwant; vsync(); return; }
    if (x) { // close: drop the tab and its history entries
      const o = +x.dataset.x!; open.delete(o); TW[o].classList.remove('op');
      purge(o);
      if (cur === o) { // /one: land on the page before it in history (forward stays); lab pages: nearest open tab, left first
        const l = [...open].filter((k) => k < o), r = [...open].filter((k) => k > o);
        go(bk ? hs[hi] : l.length ? Math.max(...l) : r.length ? Math.min(...r) : -1, false);
      }
      nav(); return;
    }
    const n = t.closest<HTMLElement>('[data-nv]');
    if (n) {
      const d = n.dataset.nv;
      if (d === 'reload') reload();
      else if (d === 'back' && hi > 0) go(hs[--hi], false);
      else if (d === 'fwd' && hi < hs.length - 1) go(hs[++hi], false);
      return;
    }
    const b = t.closest<HTMLElement>('[data-open], .wn-tab, .wn-pt');
    if (b) to(+(b.dataset.open ?? b.dataset.o!));
  });
  hooks.push((y) => {
    const r = rm ? 1 : clamp((y + vh - secTop) / (vh * 0.8)), k = r.toFixed(3); // arrival: rise 12svh, frost off until it lands
    if (k !== rk) { rk = k; w.style.setProperty('--rp', k); w.classList.toggle('rise', r < 1); }
    if (!sm || !pp) return;
    const t = clamp(pp.p) * S * 0.9999, f = Math.floor(t), s = (t - f).toFixed(3);
    if (s !== sk) { sk = s; w.style.setProperty('--sub', s); }
    go(f - 1);
  });
  // phone, click mode: swipe the page sideways to change project; tracks 1:1 after a 10px lock (GS-2, GS-5)
  if (!sm) {
    let sx = 0, sy = 0, st = 0, lock = 0, dx = 0, id = -1;
    pv.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch' || cur < 0) return; sx = e.clientX; sy = e.clientY; st = e.timeStamp; lock = 0; dx = 0; id = e.pointerId; });
    pv.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const x = e.clientX - sx, y = e.clientY - sy;
      if (!lock && Math.hypot(x, y) > 10) { lock = Math.abs(x) > Math.abs(y) ? 1 : -1; if (lock === 1) pv.setPointerCapture(id); }
      if (lock !== 1) return;
      dx = x; const p = pg(cur), edge = (cur === 0 && x > 0) || (cur === N - 1 && x < 0);
      p.style.transition = 'none'; p.style.translate = `${(edge ? x * 0.3 : x).toFixed(1)}px 0`; // resist at the ends
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return; id = -1; if (lock !== 1) return;
      const p = pg(cur); p.style.transition = ''; p.style.translate = '';
      const v = dx / Math.max(1, e.timeStamp - st), n = cur + (dx < 0 ? 1 : -1);
      if ((Math.abs(dx) > pv.offsetWidth * 0.22 || Math.abs(v) > 0.45) && n >= 0 && n < N) go(n);
    };
    pv.addEventListener('pointerup', end); pv.addEventListener('pointercancel', end);
  }
}

// ---- day/night toggle (/one): the head script picked the start; a choice holds for this visit; crossfade where view transitions exist
const tb = $<HTMLButtonElement>('.tod');
if (tb) {
  const lab = () => tb.setAttribute('aria-label', root.dataset.tod === 'day' ? 'Switch to night' : 'Switch to day');
  lab();
  tb.addEventListener('click', () => {
    const n = root.dataset.tod === 'day' ? 'night' : 'day';
    try { sessionStorage.setItem('tod', n); } catch { /* private mode: holds until reload */ }
    const f = () => { root.dataset.tod = n; root.dataset.todSrc = 'toggle'; lab(); $<HTMLLinkElement>('link[rel=icon]')?.setAttribute('href', n === 'day' ? '/favicon-day.svg' : '/favicon.svg'); }; // tab icon follows the sky
    const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (!rm && d.startViewTransition) d.startViewTransition(f); else f();
  });
}

// ---- reveals: once, on first entry
const reveal = (el: Element) => requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); } }), { rootMargin: '0px 0px -14% 0px' });
const sky = Promise.all([fm?.cue, enter(root)]); // b44 lab: the sky's entrance first (none without ?en=)
$$('.rv').forEach((el) => (el.id === 'top' ? sky.then(() => reveal(el)) : io.observe(el))); // hero: after the sky settles
// b39: the day clip ends in night; by Contact the scrim and header take the night tint (one.css html.ct)
const ct = $('#contact'); if (ct) new IntersectionObserver(([e]) => root.classList.toggle('ct', e.isIntersecting), { rootMargin: '0px 0px -40% 0px' }).observe(ct);

if (!rm) {
  const lenis = new Lenis({ lerp: 0.085, smoothWheel: true }); L = lenis;
  const target = (h: string) => {
    const el = h.length > 1 ? $(h) : null; if (!el) return null;
    const bu = bursts.find((x) => x.el === el); if (bu) return bu.settle() + 2; // land on the settled grid
    const p = pps.find((x) => x.el === el && x.m === 'through'); return top(el) + (p ? 2 : 0);
  };
  $$<HTMLAnchorElement>('.hd nav a').forEach((a) => a.addEventListener('click', (e) => {
    const y = target(a.getAttribute('href')!); if (y == null) return;
    e.preventDefault(); lenis.scrollTo(y, { duration: 1.6 });
  }));
  measure();
  const jump = () => { const y = location.hash ? target(location.hash) : null; if (y != null) lenis.scrollTo(y, { immediate: true, force: true }); };
  jump(); addEventListener('load', () => requestAnimationFrame(() => { measure(); jump(); }), { once: true }); addEventListener('hashchange', jump);
  frame(); root.classList.add('ready');
  addEventListener('resize', () => { measure(); frame(); });
  document.fonts?.ready.then(() => { measure(); frame(); });
  const loop = (now: number) => { lenis.raf(now); frame(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
} else {
  // reduced: pickers and steps still mark state on scroll, no motion
  measure(); frame(); root.classList.add('ready');
  addEventListener('scroll', frame, { passive: true }); addEventListener('resize', () => { measure(); frame(); });
}
