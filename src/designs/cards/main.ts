// film sky + comet parked high once the clip ends; one script per work layout; live sims via paint()
import gsap from 'gsap';
import { boot, $, $$, clamp, docTop, reduce, isPhone, go, type View } from '../b6/shell';
import { filmSky } from './filmsky';
import { paint } from './paint';
import './copy';

const sec = $('#work'), layout = sec.dataset.layout!;
const sky = filmSky(sec);
type Hook = { measure?(v: View): void; frame?(y: number, v: View): void };
const hooks: Hook[] = [];

// re-run the title line reveal of a shown article
const replay = (el: Element) => {
  if (reduce) return;
  const lines = $$('.lm-line', el);
  if (lines.length) gsap.fromTo(lines, { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.06 });
};
const press = (btns: HTMLElement[], on: (b: HTMLElement) => boolean) => btns.forEach((b) => b.setAttribute('aria-pressed', String(on(b))));

if (layout === 'index') {
  const ix = $('.ix'), items = $$('.ix-it'), float = $('.ix-float'), fv = $$('.ix-f', float);
  const vbtn = $$('[data-v]', ix);
  vbtn.forEach((b) => b.addEventListener('click', () => { ix.dataset.view = b.dataset.v!; press(vbtn, (x) => x === b); }));
  items.forEach((li) => {
    const row = $('.ix-row', li), d = $('.ix-d', li);
    d.inert = true;
    const toggle = () => {
      const open = row.getAttribute('aria-expanded') !== 'true';
      row.setAttribute('aria-expanded', String(open)); li.classList.toggle('open', open); d.inert = !open;
      if (open) replay(d);
    };
    row.addEventListener('click', toggle);
    $('.ix-card', li).addEventListener('click', toggle);
  });
  // cursor preview: follows with lag, shows the hovered build
  let tx = 0, ty = 0, x = 0, y = 0, on = -1, shown = false;
  const list = $('.ix-list');
  list.addEventListener('pointermove', (e) => {
    tx = e.clientX; ty = e.clientY;
    const li = (e.target as Element).closest<HTMLElement>('.ix-it');
    const i = li && !li.classList.contains('open') ? +li.dataset.i! : -1;
    if (i !== on) { on = i; fv.forEach((f, k) => f.classList.toggle('on', k === i)); float.classList.toggle('on', i >= 0); }
    if (!shown) { x = tx; y = ty; shown = true; }
  });
  list.addEventListener('pointerleave', () => { on = -1; float.classList.remove('on'); fv.forEach((f) => f.classList.remove('on')); });
  hooks.push({ frame() {
    if (ix.dataset.view !== 'list' || isPhone()) return;
    x += (tx - x) * 0.14; y += (ty - y) * 0.14;
    float.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${clamp((tx - x) * 0.04, -6, 6).toFixed(2)}deg)`;
  } });
}

if (layout === 'browser') {
  const br = $('.br'), tabs = $$('.br-tab', br), vis = $$('.br-vis', br), arts = $$('.br-art', br), cards = $$('.br-card', br);
  const tbtn = $$('.br-top [data-tab]', br), mbtn = $$('.br-top [data-mode]', br);
  let cur = 0;
  const pool = () => tabs.filter((t) => t.dataset.kind === br.dataset.tab).map((t) => +t.dataset.i!);
  const set = (i: number) => {
    cur = i;
    tabs.forEach((t, k) => (k === i ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')));
    vis.forEach((v, k) => v.classList.toggle('on', k === i));
    arts.forEach((a, k) => (a.hidden = k !== i));
    replay(arts[i]);
  };
  const tab = (k: string) => {
    br.dataset.tab = k; press(tbtn, (b) => b.dataset.tab === k);
    for (const el of [...tabs, ...cards]) el.hidden = el.dataset.kind !== k;
    set(pool()[0]);
  };
  const mode = (m: string) => { br.dataset.mode = m; press(mbtn, (b) => b.dataset.mode === m); };
  tabs.forEach((t) => t.addEventListener('click', () => set(+t.dataset.i!)));
  cards.forEach((c) => c.addEventListener('click', () => { set(+c.dataset.i!); mode('list'); }));
  tbtn.forEach((b) => b.addEventListener('click', () => tab(b.dataset.tab!)));
  mbtn.forEach((b) => b.addEventListener('click', () => mode(b.dataset.mode!)));
  const step = (d: number) => { const p = pool(), k = p.indexOf(cur); set(p[(k + d + p.length) % p.length]); };
  $$('[data-step]', br).forEach((b) => b.addEventListener('click', () => step(+b.dataset.step!)));
  addEventListener('keydown', (e) => {
    const r = br.getBoundingClientRect();
    if (r.top > innerHeight * 0.5 || r.bottom < innerHeight * 0.5 || (e.target as Element).closest('input, textarea')) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });
  tab('projects');
}

if (layout === 'deck') {
  const pin = $('.dk-pin'), arts = $$('.dk-art'), vis = $$('.dk-vis'), dots = $$('.dk-dots button'), count = $('.dk-count b');
  const n = arts.length; let top = 0, len = 1, cur = -1;
  dots.forEach((b) => b.addEventListener('click', () => go.to(top + ((+b.dataset.i! + 0.5) / n) * len)));
  hooks.push({
    measure(v) { top = docTop(pin); len = Math.max(1, pin.offsetHeight - v.H); },
    frame(y) {
      const i = Math.min(n - 1, Math.floor(clamp((y - top) / len) * n));
      if (i === cur) return;
      const dir = i > cur ? 1 : -1; cur = i;
      pin.style.setProperty('--dir', String(dir));
      arts.forEach((a, k) => { a.classList.toggle('on', k === i); a.classList.toggle('past', k < i); });
      vis.forEach((v, k) => { v.classList.toggle('on', k === i); v.classList.toggle('past', k < i); });
      dots.forEach((d, k) => (k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));
      count.textContent = String(i + 1).padStart(2, '0');
      replay(arts[i]);
    },
  });
}

if (layout === 'grid') {
  const dlg = $<HTMLDialogElement>('.gd-dlg'), arts = $$('.gd-art', dlg);
  $$('.gd-card').forEach((c) => c.addEventListener('click', () => {
    const i = +c.dataset.i!;
    arts.forEach((a, k) => (a.hidden = k !== i));
    dlg.showModal(); dlg.scrollTop = 0; replay(arts[i]);
  }));
  $('.gd-x', dlg).addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
}

if (layout === 'stack') {
  // card i shrinks back as card i+1 slides over it
  const cards = $$('.st-card'); let tops: number[] = [], stick: number[] = [];
  hooks.push({
    measure() {
      const list = $('.st'), gap = parseFloat(getComputedStyle(list).rowGap) || 0;
      let t = docTop(list); tops = []; stick = [];
      for (const c of cards) { tops.push(t); stick.push(parseFloat(getComputedStyle(c).top) || 0); t += c.offsetHeight + gap; }
    },
    frame(y) {
      cards.forEach((c, i) => {
        if (i === cards.length - 1) return;
        const a = tops[i] - stick[i], b = tops[i + 1] - stick[i + 1];
        const k = clamp((y - a) / Math.max(1, b - a));
        c.style.setProperty('--k', k.toFixed(3));
      });
    },
  });
}

boot({
  measure(v) { sky.measure(v); hooks.forEach((h) => h.measure?.(v)); },
  frame(y, t, v) { sky.frame(y, t, v); hooks.forEach((h) => h.frame?.(y, v)); },
});

paint($$<HTMLCanvasElement>('canvas[data-sim]'), reduce);

// duo: switching night/day keeps you in the work section
const duo = document.querySelector('.duo');
if (duo) {
  duo.querySelectorAll('a:not([aria-current])').forEach((a) => a.addEventListener('click', () => {
    sessionStorage.setItem('duo', scrollY > sky.top - innerHeight * 0.5 ? 'work' : 'top');
  }));
  if (sessionStorage.getItem('duo') === 'work') requestAnimationFrame(() => go.to(docTop(sec), true));
  sessionStorage.removeItem('duo');
}
