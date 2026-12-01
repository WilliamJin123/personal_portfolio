// hero entrance (b44 "develop"): the sky develops from black, blurred to sharp, a slight zoom settling; then the hero text
//   sky hidden from first paint (head script: html.en) until its still decodes: no pop
//   blur = a 48 px copy of the still, upscaled; opacity + scale only (CSS filter blur on the full sky: 34% vs 24% dropped, CPU 4x no GPU)
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function enter(root: HTMLElement): Promise<void> {
  const i = document.querySelector<HTMLElement>('.jbg i');
  clearTimeout((window as Window & { __enT?: number }).__enT); // head fallback: only for a module that never runs
  if (!root.classList.contains('en') || root.classList.contains('en-done') || !i) { root.classList.add('en-go', 'en-done'); return Promise.resolve(); }
  const show = () => root.classList.add('en-go', 'en-done');
  const cs = getComputedStyle(i), src = cs.backgroundImage.match(/url\("?([^")]+)"?\)/)?.[1];
  if (!src) { show(); return Promise.resolve(); }
  const im = new Image(); im.src = src;
  return Promise.race([im.decode().then(() => true, () => false), wait(2500).then(() => false)]).then((ok) => {
    if (!ok || !im.naturalWidth) { show(); return; } // late or broken still: no entrance
    const c = document.createElement('canvas'), w = 48, h = Math.max(1, Math.round((w * im.naturalHeight) / im.naturalWidth));
    c.width = w; c.height = h;
    c.getContext('2d')!.drawImage(im, 0, 0, w, h);
    const b = document.createElement('b'); b.className = 'en-b';
    Object.assign(b.style, { backgroundImage: `url(${c.toDataURL('image/jpeg', 0.85)})`, backgroundSize: cs.backgroundSize, backgroundPosition: cs.backgroundPosition, transform: cs.transform === 'none' ? '' : cs.transform, transformOrigin: cs.transformOrigin });
    i.before(b);
    root.classList.add('en-go');
    return new Promise<void>((r) => {
      const f = (e: AnimationEvent) => { if (e.animationName === 'en-sharp') { i.removeEventListener('animationend', f); r(); } };
      i.addEventListener('animationend', f);
      setTimeout(r, 3000); // no animationend (reduced motion, hidden tab)
    }).then(() => { b.remove(); show(); });
  }).catch(show); // any failure: sky as is, never hidden
}
