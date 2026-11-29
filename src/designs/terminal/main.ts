// terminal: readouts, ls table keyboard nav, copy, figure wiring
import { site } from '../content';
import { mountGlyph } from './glyph';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll(s)] as T[];
const R = Object.fromEntries($$('[data-r]').map((e) => [e.dataset.r!, e]));
const G = Object.fromEntries($$('[data-g]').map((e) => [e.dataset.g!, e]));
const set = (el: HTMLElement | undefined, v: string) => { if (el && el.textContent !== v) el.textContent = v; };

// panel fits under the ledger at load
const lg = $('.ledger');
const setLg = () => document.documentElement.style.setProperty('--lg-h', `${lg.offsetHeight}px`);
setLg();
new ResizeObserver(setLg).observe(lg);

// readouts
const t0 = performance.now();
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: site.tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const day = new Intl.DateTimeFormat('en-GB', { timeZone: site.tz, weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
const zone = new Intl.DateTimeFormat('en-US', { timeZone: site.tz, timeZoneName: 'short' });
const p2 = (n: number) => String(n).padStart(2, '0');
let cx = 0, cy = 0, fps = 0, fN = 0, fT = 0, lastSlow = 0;

function tickSlow(now: number) {
  const d = new Date();
  const tz = zone.formatToParts(d).find((p) => p.type === 'timeZoneName')?.value ?? '';
  set(R.clock, `${clock.format(d)} ${tz}`);
  set(R.date, day.format(d));
  const s = Math.floor((now - t0) / 1000);
  set(R.up, `${p2(Math.floor(s / 3600))}:${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}`);
}
function tickFast() {
  set(R.x, String(Math.round(cx)).padStart(4, '0'));
  set(R.y, String(Math.round(cy)).padStart(4, '0'));
  const max = document.documentElement.scrollHeight - innerHeight;
  set(R.scroll, `${String(Math.round(max > 0 ? (scrollY / max) * 100 : 0)).padStart(3, '0')}%`);
}
addEventListener('pointermove', (e) => { cx = e.clientX; cy = e.clientY; }, { passive: true });

if (reduced) {
  // 1 Hz everything
  set(R.fps, 'off');
  const t = () => { tickSlow(performance.now()); tickFast(); };
  t();
  setInterval(t, 1000);
} else {
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    fN++;
    if (now - fT >= 500) { fps = Math.round((fN * 1000) / (now - fT)); fN = 0; fT = now; set(R.fps, String(fps).padStart(2, '0')); }
    if (now - lastSlow >= 250) { lastSlow = now; tickSlow(now); }
    tickFast();
  };
  tickSlow(t0);
  fT = t0;
  requestAnimationFrame(loop);
}

// current section -> pwd + nav
const navA = $$<HTMLAnchorElement>('.st-nav a[href^="#"]');
const secs = $$('[data-pwd]');
const vis = new Map<Element, number>();
const so = new IntersectionObserver((es) => {
  es.forEach((e) => vis.set(e.target, e.intersectionRatio));
  let best: HTMLElement | null = null, b = 0;
  secs.forEach((s) => { const r = vis.get(s) ?? 0; if (r > b) { b = r; best = s; } });
  if (!best) return;
  const pwd = (best as HTMLElement).dataset.pwd!;
  set(R.pwd, pwd);
  navA.forEach((a) => (a.getAttribute('href') === `#${(best as HTMLElement).id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
}, { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1], rootMargin: '-30px 0px -30% 0px' });
secs.forEach((s) => so.observe(s));

// figure
const canvas = $<HTMLCanvasElement>('canvas.gl');
let fig: ReturnType<typeof mountGlyph> | null = null;
try {
  fig = mountGlyph({
    canvas,
    reduced,
    colors: { ink: '#e9e7e2', dim: '#6c6b68', sig: '#ff4f2e', bg: '#0b0b0b' },
    onHover: (i) => set(G.node, i >= 0 && fig ? fig.labels[i] : active >= 0 ? items[active].querySelector('.c-name')!.textContent! : '—'),
    onPick: (id) => {
      const i = items.findIndex((li) => li.dataset.id === id);
      if (i < 0) return;
      focusRow(i);
      open(i, true);
      items[i].scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    },
    onStats: (s) => {
      set(G.yaw, `${String(Math.round(s.yaw)).padStart(3, '0')}°`);
      set(G.energy, s.energy.toFixed(4));
      set(G.grid, `${s.cols}×${s.rows}@${s.dpr}x`);
    },
  });
} catch {
  canvas.closest('.panel')?.classList.add('no-gl');
}

// ls table: roving focus, one open row
const items = $$<HTMLLIElement>('.ls-item');
const btns = items.map((li) => $<HTMLButtonElement>('.ls-row', li));
let active = -1;
function focusRow(i: number, move = true) {
  i = Math.max(0, Math.min(items.length - 1, i));
  btns.forEach((b, k) => (b.tabIndex = k === i ? 0 : -1));
  items.forEach((li, k) => li.classList.toggle('on', k === i));
  active = i;
  if (move) btns[i].focus({ preventScroll: false });
  fig?.select(items[i].dataset.id!);
  set(G.node, items[i].querySelector('.c-name')!.textContent!);
}
function open(i: number, force?: boolean) {
  items.forEach((li, k) => {
    const b = btns[k];
    const x = $<HTMLElement>('.ls-x', li);
    const on = k === i ? (force ?? b.getAttribute('aria-expanded') !== 'true') : false;
    b.setAttribute('aria-expanded', String(on));
    x.hidden = !on;
  });
}
btns.forEach((b, i) => {
  b.addEventListener('click', () => { focusRow(i, false); open(i); });
  b.addEventListener('focus', () => { if (active !== i) focusRow(i, false); });
  b.addEventListener('mouseenter', () => fig?.select(items[i].dataset.id!));
});
$('.ls').addEventListener('mouseleave', () => fig?.select(active >= 0 && $('.ls').contains(document.activeElement) ? items[active].dataset.id! : null));
$('.ls').addEventListener('focusout', (e) => {
  if (!$('.ls').contains((e as FocusEvent).relatedTarget as Node)) {
    items.forEach((li) => li.classList.remove('on'));
    fig?.select(null);
  }
});
$('.ls').addEventListener('focusin', () => { if (active >= 0) items[active].classList.add('on'); });

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target as HTMLElement;
  if (t.closest('input, textarea, [contenteditable]')) return;
  const inList = !!t.closest('.ls');
  const k = e.key;
  const down = k === 'j' || (inList && k === 'ArrowDown');
  const up = k === 'k' || (inList && k === 'ArrowUp');
  if (down || up) {
    e.preventDefault();
    focusRow(inList ? active + (down ? 1 : -1) : Math.max(active, 0));
    btns[active].scrollIntoView({ block: 'nearest', behavior: 'auto' });
  } else if (inList && k === 'Escape') {
    open(-1);
  } else if (inList && (k === 'Home' || k === 'End')) {
    e.preventDefault();
    focusRow(k === 'Home' ? 0 : items.length - 1);
  }
});

// copy email
const cp = $<HTMLButtonElement>('.cmd-copy');
const cpl = $('[data-copy-label]', cp);
let cpT = 0;
cp.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(cp.dataset.copy!);
    cpl.textContent = 'copied';
  } catch {
    cpl.textContent = 'select ↑';
  }
  clearTimeout(cpT);
  cpT = window.setTimeout(() => (cpl.textContent = 'copy'), 1800);
});
