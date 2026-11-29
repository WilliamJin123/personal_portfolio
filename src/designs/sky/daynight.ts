// batch 22: night/day in place; the sky crossfades (filmsky swap), the page flips data-time, the URL follows; scroll and text stay put
import { $$, root } from '../b6/shell';
import { FADE, type filmSky } from '../cards/filmsky';

export function dayNight(sky: ReturnType<typeof filmSky>) {
  const a = document.querySelector<HTMLAnchorElement>('a.tg[data-swap]');
  if (!a || !sky.canSwap) return; // plain link: the other page loads
  let turn = 0, busy = false;
  a.addEventListener('click', async (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (busy) return; // named exception: taps during the 0.7 s fade are dropped (MO-29); coin and sky would part ways
    busy = true;
    a.style.setProperty('--turn', `${++turn * 180}deg`); // coin turns at once; the sky follows when its frame is ready
    const ok = await sky.swap();
    if (!ok) { location.assign(a.href); return; }
    const now = root.dataset.time === 'night' ? 'day' : 'night', next = now === 'night' ? 'day' : 'night';
    const back = location.pathname;
    for (const el of [root, ...$$('[data-time]:not(canvas)')]) el.dataset.time = now;
    a.dataset.t = now;
    a.setAttribute('aria-label', `Switch to ${next}`); a.title = `Switch to ${next}`;
    history.replaceState(history.state, '', a.pathname + location.hash);
    a.href = back;
    setTimeout(() => (busy = false), FADE);
  });
}
