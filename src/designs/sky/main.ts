// batch 18 motion: enters are triggered once (CSS transitions, one curve); scrubbed values run in the shell's one rAF loop (FR-7)
import { boot, $, $$, clamp, docTop, reduce, mix, type View } from '../b6/shell';
import { filmSky } from '../cards/filmsky';
import { plateVideos } from '../real/video';
import { dayNight } from './daynight';
import { idle, idleZ } from '../b6/still';

const sec = $('.sk');
const move = sec.dataset.move;
const sky = filmSky(sec);
dayNight(sky);
type Hook = { measure?(v: View): void; frame?(y: number, v: View): void };
const hooks: Hook[] = [];
const out3 = (t: number) => 1 - Math.pow(1 - t, 3);
const inout = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const q = (n: number, s = 0.02) => Math.round(n / s) * s; // quantize: fewer style writes

plateVideos();

// idle (pop): 1.6 s after the last scroll the sky pushes in 1.5% over 9 s; a scroll eases it back in 0.7 s (b6/still.ts idleZ)
if (move === 'pop' && !reduce) {
  let t = 0;
  const rest = () => { const n = performance.now(); idle.v0 = idleZ(n); idle.at = n; idle.back = -1; };
  const wake = () => { const n = performance.now(); if (idle.at >= 0) { idle.v0 = idleZ(n); idle.back = n; idle.at = -1; } clearTimeout(t); t = window.setTimeout(rest, 1600); };
  addEventListener('scroll', wake, { passive: true }); wake();
}

// one trigger per copy block and per plate; thread rows go with their date (copy too, where it sits beside the plate)
const railCopy = move === 'thread' && !matchMedia('(max-width: 900px)').matches; // sky.css stacks rows at 900
const enter = (railCopy ? [] : $$('.sk .rc')).concat(move === 'thread' ? [] : $$('.sk .rp-plate'), sec.classList.contains('sk-glass') ? $$('.sk .sk-it') : []); // pane .in: lit sweep, stars, orbit
if (reduce) enter.forEach((el) => el.classList.add('in'));
else {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: move === 'trail' ? '0px 0px -30% 0px' : '0px 0px -14% 0px' });
  enter.forEach((el) => io.observe(el));
}

// thread: the scroll draws the rail; a row lights when the rail head (62% down the screen) reaches its date
if (move === 'thread') {
  const wrap = $('.sk-wrap'), rail = $('.st-rail'), its = $$('.sk-it').map((el) => ({ el, top: 0, on: false }));
  let a = 0, b = 1, last = -1;
  hooks.push({
    measure() {
      its.forEach((it) => (it.top = docTop($('.st-dot', it.el)) + 4));
      a = its[0].top; b = its[its.length - 1].top;
      rail.style.top = `${a - docTop(wrap)}px`;
      rail.style.height = `${b - a}px`;
    },
    frame(y, { H }) {
      const head = reduce ? Infinity : y + H * 0.62;
      const tp = q(clamp((head - a) / (b - a)), 0.002);
      if (tp !== last) { last = tp; rail.style.setProperty('--tp', String(tp)); }
      for (const it of its) {
        const on = head >= it.top;
        if (on !== it.on) {
          it.on = on; it.el.classList.toggle('on', on);
          if (on) { it.el.classList.add('seen'); if (railCopy) $('.rc', it.el).classList.add('in'); } // plate and copy latch
        }
      }
    },
  });
}

// scene: the frame opens from a slit; the film inside holds at 2.39:1 (inset 18.6% of 3:2), then fills the frame
if (move === 'scene' && !reduce) {
  const ms = $$('.sk-scene .rp-plate').map((el) => ({ el, m: $('.rp-m', el), top: 0, h: 0, last: -1 }));
  const WIDE = 18.6;
  hooks.push({
    measure() { ms.forEach((p) => { p.top = docTop(p.el); p.h = p.el.offsetHeight; }); },
    frame(y, { H, phone }) {
      for (const p of ms) {
        const e = q(clamp((y + H - p.top) / (phone ? H * 0.7 : Math.min(H * 0.95, p.h + H * 0.35))), 0.004);
        if (e === p.last) continue;
        p.last = e;
        const fb = e < 0.4 ? mix(50, 0, out3(e / 0.4)) : 0; // frame: slit to full
        const lb = e < 0.55 ? WIDE : mix(WIDE, 0, inout((e - 0.55) / 0.45)); // film: 2.39:1, then full
        p.el.style.setProperty('--fb', `${fb.toFixed(2)}%`);
        p.m.style.setProperty('--lb', `${lb.toFixed(2)}%`);
        p.m.style.setProperty('--lz', (1 + (1 - e) * 0.12).toFixed(4));
      }
    },
  });
}

// focus: each plate and copy block gets --f (0 sharp, 1 soft) from its gap to the screen's middle line; a block across the line is sharp
if (move === 'focus' && !reduce) {
  const els = $$('.sk-focus .sk-media, .sk-focus .rc').map((el) => ({ el, a: 0, b: 0, last: -1 }));
  hooks.push({
    measure() { els.forEach((e) => { e.a = docTop(e.el); e.b = e.a + e.el.offsetHeight; }); },
    frame(y, { H }) {
      const c = y + H / 2;
      for (const e of els) {
        const d = clamp((Math.max(0, e.a - c, c - e.b) - H * 0.04) / (H * 0.34));
        const f = q(d * d * (3 - 2 * d));
        if (f === e.last) continue;
        e.last = f;
        e.el.style.setProperty('--f', String(f));
      }
    },
  });
}

// sheen: pane position on screen (-1 below, 0 centred, 1 above) moves its band; translate on the band itself (FR-7)
if (move === 'sheen' && !reduce) {
  const its = $$('.sk-sheen .sk-it').map((el) => ({ el, b: $('.sk-shine', el), mid: 0, h: 0, last: 9 }));
  hooks.push({
    measure() { its.forEach((it) => { it.h = it.el.offsetHeight; it.mid = docTop(it.el) + it.h / 2; }); },
    frame(y, { H }) {
      for (const it of its) {
        const s = q(clamp(((y + H / 2) - it.mid) / (H / 2 + it.h / 2), -1, 1), 0.004);
        if (s === it.last) continue;
        it.last = s;
        it.b.style.translate = `${(s * -24).toFixed(2)}% ${(s * -34).toFixed(2)}%`;
      }
    },
  });
}

boot({
  measure(v) { sky.measure(v); hooks.forEach((h) => h.measure?.(v)); },
  frame(y, t, v) { sky.frame(y, t, v); hooks.forEach((h) => h.frame?.(y, v)); },
});
