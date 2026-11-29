// plate video: plays only on screen (MO-30); reduced motion waits for the button
import { $, $$, reduce } from '../b6/shell';

export function plateVideos() {
  for (const fig of $$('.rp-video')) {
    const v = $<HTMLVideoElement>('video', fig), b = $<HTMLButtonElement>('.rp-play', fig);
    let want = !reduce, vis = false;
    const sync = () => {
      b.toggleAttribute('data-on', want);
      b.setAttribute('aria-label', want ? 'Pause video' : 'Play video');
      if (want && vis) v.play().catch(() => {}); else v.pause();
    };
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; sync(); }, { threshold: 0.2 }).observe(fig);
    b.addEventListener('click', () => { want = !want; sync(); });
    sync();
  }
}
