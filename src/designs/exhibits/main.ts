// entry: pick stage (desktop 3D) or flat (phone / reduced motion), wire panel + clock
import { makeSims, exhibits } from './registry';
import { stage } from './stage';
import { flat } from './flat';
import { site } from '../content';

const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll(s)] as T[];

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 760px)');
const isFlat = reduced.matches || narrow.matches;
for (const m of [reduced, narrow]) m.addEventListener('change', () => { if ((reduced.matches || narrow.matches) !== isFlat) location.reload(); });

// clock
const fmt = new Intl.DateTimeFormat('en-CA', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: site.tz, timeZoneName: 'short' });
const tick = () => $$('[data-clock]').forEach(el => (el.textContent = fmt.format(new Date())));
tick(); setInterval(tick, 20_000);

// panel
const panel = $('#panel'); const arts = $$('[data-detail]', panel);
let opener: HTMLElement | null = null; let closeHook = () => {};
let st: ReturnType<typeof stage> | null = null;
function open(i: number, from: HTMLElement | null) {
  opener = from ?? (document.activeElement as HTMLElement);
  arts.forEach((a, k) => (a.hidden = k !== i));
  panel.hidden = false; requestAnimationFrame(() => panel.classList.add('open'));
  document.documentElement.classList.add('panel-open');
  for (const el of $$('main, header.frame')) el.inert = true; // keep focus inside the dialog
  st?.setOpen(i);
  $('[data-close]', panel).focus({ preventScroll: true });
}
function close() {
  if (panel.hidden) return;
  panel.classList.remove('open'); document.documentElement.classList.remove('panel-open');
  for (const el of $$('main, header.frame')) el.inert = false;
  setTimeout(() => { if (!panel.classList.contains('open')) panel.hidden = true; }, 420);
  closeHook(); opener?.focus({ preventScroll: true });
}
$$('[data-close]').forEach(b => b.addEventListener('click', close));
addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
$$<HTMLButtonElement>('[data-open]').forEach(b => b.addEventListener('click', () => open(+b.dataset.open!, b)));

const sims = makeSims();
if (isFlat) {
  document.documentElement.classList.add('is-flat');
  flat(sims, $$<HTMLCanvasElement>('[data-flat-canvas]'), reduced.matches);
} else {
  document.documentElement.classList.add('is-stage');
  st = stage(sims, {
    section: $('#gallery'), canvas: $('#gl'), hero: $('#hero'), hint: $('[data-hint]'),
    captions: $$('[data-caption]'), ticks: $$<HTMLButtonElement>('[data-tick]'),
    open, onClose: fn => (closeHook = fn),
    labels: exhibits.map((w, i) => [String(i + 1).padStart(2, '0'), w.title, `${w.kind} · ${w.year}`]),
  });
  // in-page links scroll through lenis
  $$<HTMLAnchorElement>('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const t = document.querySelector(a.getAttribute('href')!); if (!t) return;
    e.preventDefault(); st!.lenis.scrollTo(t as HTMLElement, { duration: 1.2 });
  }));
}
