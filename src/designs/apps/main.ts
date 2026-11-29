// apps: film sky, live sims in each device, scene parallax + device tilt on scroll, stack shrink, launcher dialog
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { boot, $, $$, clamp, docTop, reduce } from '../b6/shell';
import { filmSky } from '../cards/filmsky';
import { paint } from '../cards/paint';
import { codeScenes } from './codescene';

gsap.registerPlugin(ScrollTrigger);
const sky = filmSky($('.aps'));
type Hook = { measure?(): void; frame?(y: number): void };
const hooks: Hook[] = [];

if (!reduce) {
  // scene drifts slower than the card; device straightens as the card arrives
  for (const a of $$('.ap-panel, .ap-split')) {
    gsap.fromTo($('.ap-bg', a), { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: a, start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo($('.ap-dev', a), { rotateX: 16, y: 60, opacity: 0.4 }, { rotateX: 0, y: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: a, start: 'top 90%', end: 'top 25%', scrub: 0.5 } });
    gsap.from($$('.ap-copy > *', a), { y: 24, opacity: 0, stagger: 0.06, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: a, start: 'top 70%' } });
  }
}

// stack: card i shrinks back as card i+1 slides over it
for (const list of $$('.apl-stack')) {
  const items = $$(':scope > li', list); let tops: number[] = [], stick: number[] = [];
  hooks.push({
    measure() {
      tops = items.map((li) => docTop(li)); stick = items.map((li) => parseFloat(getComputedStyle(li).top) || 0);
    },
    frame(y) {
      items.forEach((li, i) => {
        if (i === items.length - 1) return;
        const a = tops[i] - stick[i], b = tops[i + 1] - stick[i + 1];
        li.style.setProperty('--k', clamp((y - a) / Math.max(1, b - a)).toFixed(3));
      });
    },
  });
}

// today: a tile opens its full panel in a dialog
for (const sec of $$('.aps-today')) {
  const dlg = $<HTMLDialogElement>('.td-dlg', sec), arts = $$('.td-art', dlg);
  $$('.ap-tile', sec).forEach((t) => t.addEventListener('click', () => {
    const i = +t.dataset.i!;
    arts.forEach((a, k) => (a.hidden = k !== i));
    const open = () => { dlg.showModal(); dlg.scrollTop = 0; };
    const vt = (document as Document & { startViewTransition?: (f: () => void) => void }).startViewTransition;
    if (vt && !reduce) { t.style.viewTransitionName = 'ap'; vt.call(document, () => { t.style.viewTransitionName = ''; $('.ap', arts[i]).style.viewTransitionName = 'ap'; open(); }); }
    else open();
    dlg.addEventListener('close', () => { const p = $('.ap', arts[i]); if (p) p.style.viewTransitionName = ''; }, { once: true });
  }));
  $('.td-x', dlg).addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
}

boot({
  measure(v) { sky.measure(v); hooks.forEach((h) => h.measure?.()); },
  frame(y, t, v) { sky.frame(y, t, v); hooks.forEach((h) => h.frame?.(y)); },
});
paint($$<HTMLCanvasElement>('canvas[data-sim]'), reduce);
codeScenes($$<HTMLCanvasElement>('canvas[data-scene]'), reduce);
