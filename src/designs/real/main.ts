// batch 17 motion: every scroll-linked value runs in the shell's one rAF loop (Lenis-smoothed y); styles written on the moving part itself (FR-7)
import { boot, $, $$, clamp, docTop, reduce, mix, type View } from '../b6/shell';
import { filmSky } from '../cards/filmsky';
import { plateVideos } from './video';

const sec = $('.rw');
const motion = sec.dataset.motion;
const sky = filmSky(sec);
type Hook = { measure?(v: View): void; frame?(y: number, v: View): void };
const hooks: Hook[] = [];
const out3 = (t: number) => 1 - Math.pow(1 - t, 3); // enter: ease-out (MV-4)
const inout = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); // shape change: ease-in-out
const r3 = (n: number) => Math.round(n * 1000) / 1000;

plateVideos();

// unveil: the plate opens from an inset clip while the media inside settles from 1.16 to 1
if (motion === 'unveil' && !reduce) {
  const items = $$('.ru .rp-plate').map((el) => ({ el, m: $('.rp-m', el), top: 0, last: -1 }));
  hooks.push({
    measure() { items.forEach((it) => (it.top = docTop(it.el))); },
    frame(y, { H }) {
      for (const it of items) {
        const e = r3(out3(clamp((y + H - it.top) / (H * 0.8))));
        if (e === it.last) continue;
        it.last = e;
        it.el.style.clipPath = `inset(${(1 - e) * 14}% ${(1 - e) * 9}% round 10px)`;
        it.m.style.scale = String(1 + (1 - e) * 0.16);
      }
    },
  });
}

// pin: the copy block at the middle line picks the plate; plates crossfade, the counter rolls
if (motion === 'pin') {
  const its = $$('.rpn-it'), ps = $$('.rpn-p'), cols = $$('.rpn-col');
  let tops: number[] = [], on = -1;
  const set = (k: number) => {
    if (k === on) return;
    on = k;
    ps.forEach((p, i) => p.classList.toggle('on', i === k));
    cols.forEach((c) => (c.style.transform = `translateY(${-1.2 * k}em)`));
  };
  hooks.push({
    measure() { tops = its.map((el) => docTop(el)); },
    frame(y, { H, phone }) {
      const line = y + H * (phone ? 0.7 : 0.5);
      let k = 0;
      tops.forEach((t, i) => { if (line >= t) k = i; });
      set(k);
    },
  });
  set(0);
}

// zoom: each plate grows from a small card to full width while its stage is pinned
if (motion === 'zoom' && !reduce) {
  const st = $$('.rz-stage').map((el) => ({ el, box: $('.rz-box', el), top: 0, h: 0, last: -1 }));
  hooks.push({
    measure() { st.forEach((s) => { s.top = docTop(s.el); s.h = s.el.offsetHeight; }); },
    frame(y, { H, phone }) {
      for (const s of st) {
        const a = s.top - H * 0.55, b = s.top + (s.h - H) * 0.8;
        const z = r3(mix(phone ? 0.72 : 0.46, 1, inout(clamp((y - a) / (b - a)))));
        if (z === s.last) continue;
        s.last = z;
        s.box.style.scale = String(z);
      }
    },
  });
}

// rail: vertical scroll drives the strip; media inside each plate drifts against it
if (motion === 'rail' && !reduce) {
  const rr = $('.rr'), track = $('.rr-track'), bar = $('.rr-bar i'), n = $('.rr-n');
  const panels = $$('.rr-panel').map((el) => ({ el, m: $('.rp-m', el), x: 0, w: 0 }));
  const N = panels.length;
  let top = 0, span = 1, run = 0, W = 1, k = -1;
  hooks.push({
    measure(v) {
      top = docTop(rr); span = Math.max(1, rr.offsetHeight - v.H); W = v.W;
      run = Math.max(0, track.scrollWidth - v.W);
      panels.forEach((p) => { p.x = p.el.offsetLeft; p.w = p.el.offsetWidth; });
    },
    frame(y) {
      const p = clamp((y - top) / span), x = -p * run;
      track.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      bar.style.transform = `scaleX(${r3(p)})`;
      for (const q of panels) q.m.style.transform = `translate3d(${(-((q.x + x + q.w / 2 - W / 2) / W) * 4).toFixed(2)}%,0,0)`;
      const i = Math.round(p * (N - 1));
      if (i !== k) { k = i; n.textContent = `${String(i + 1).padStart(2, '0')} / ${String(N).padStart(2, '0')}`; }
    },
  });
}

// index: rows open in place; on a mouse, a preview of the hovered row follows the cursor
if (motion === 'index') {
  const its = $$('.ri-it');
  for (const it of its) {
    const b = $<HTMLButtonElement>('.ri-row', it);
    b.addEventListener('click', () => {
      const open = !it.classList.contains('open');
      it.classList.toggle('open', open);
      b.setAttribute('aria-expanded', String(open));
      if (open) fl?.classList.remove('on');
      setTimeout(() => dispatchEvent(new Event('resize')), 650); // page height changed: re-measure the sky
    });
  }
  const fl = matchMedia('(hover: hover) and (pointer: fine)').matches && !reduce ? $('.ri-float') : null;
  if (fl) {
    const fps = $$('.ri-fp', fl);
    const tgt = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
    let live = false;
    addEventListener('pointermove', (e) => { tgt.x = e.clientX; tgt.y = e.clientY; if (!live) { cur.x = tgt.x; cur.y = tgt.y; } }, { passive: true });
    its.forEach((it, i) => {
      const row = $('.ri-row', it);
      row.addEventListener('pointerenter', () => {
        if (it.classList.contains('open')) { fl.classList.remove('on'); return; }
        fps.forEach((p, j) => p.classList.toggle('on', j === i));
        fl.classList.add('on'); live = true;
      });
      row.addEventListener('pointerleave', () => fl.classList.remove('on'));
    });
    let last = performance.now();
    hooks.push({
      frame() {
        const now = performance.now(), dt = Math.min(64, now - last); last = now;
        const a = 1 - Math.exp(-dt / 90); // critically damped follow, frame-rate independent
        cur.x += (tgt.x - cur.x) * a; cur.y += (tgt.y - cur.y) * a;
        fl.style.transform = `translate3d(${(cur.x + 28).toFixed(1)}px,${(cur.y - 120).toFixed(1)}px,0)`;
      },
    });
  }
}

boot({
  measure(v) { sky.measure(v); hooks.forEach((h) => h.measure?.(v)); },
  frame(y, t, v) { sky.frame(y, t, v); hooks.forEach((h) => h.frame?.(y, v)); },
});
