// b44 lab (?en=<name>): the sky's own entrance; the promise resolves when the hero text may go
//   sky hidden from first paint (head script adds html.en), shown only once the still is decoded: no pop
//   iris / develop / horizon: CSS on .jbg i; mark: comet-mark window grows (SVG mask); resolve: film frame pixel blocks to sharp
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const ended = (el: Element, name: string) => new Promise<void>((r) => {
  const f = (e: Event) => { if ((e as AnimationEvent).animationName === name) { el.removeEventListener('animationend', f); r(); } };
  el.addEventListener('animationend', f);
});
const frame = () => new Promise<number>((r) => requestAnimationFrame(r));
const ease = { in: (u: number) => u * u * u, out: (u: number) => 1 - (1 - u) ** 3, io: (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2) };
const tween = async (ms: number, f: (u: number) => void) => { const t0 = await frame(); for (let t = t0; ; t = await frame()) { const u = Math.min(1, (t - t0) / ms); f(u); if (u >= 1) return; } };

export function enter(root: HTMLElement): Promise<void> {
  const name = [...root.classList].find((c) => c.startsWith('en-') && c !== 'en-go' && c !== 'en-done')?.slice(3);
  const i = document.querySelector<HTMLElement>('.jbg i');
  if (!name || !i) return Promise.resolve();
  const jbg = i.parentElement!, cs = getComputedStyle(root);
  const src = getComputedStyle(i).backgroundImage.match(/url\("?([^")]+)"?\)/)?.[1];
  const still = src ? Object.assign(new Image(), { src }).decode().catch(() => {}) : Promise.resolve();
  const ready = Promise.race([still, wait(2500)]);
  const fx = () => parseFloat(cs.getPropertyValue('--fx')) * jbg.clientWidth, fy = () => parseFloat(cs.getPropertyValue('--fy')) * jbg.clientHeight;
  const done = () => { root.classList.add('en-go', 'en-done'); };

  if (name === 'iris' || name === 'develop') return ready.then(() => { root.classList.add('en-go'); return ended(i, `en-${name}`); }).then(done);

  if (name === 'horizon') {
    const l = document.createElement('b'); l.className = 'en-l'; jbg.append(l);
    return ready.then(() => { root.classList.add('en-go'); return ended(i, 'en-horizon'); }).then(() => { l.remove(); done(); });
  }

  if (name === 'mark') { // the tab icon's comet as a window onto the sky; its head sits on the photo's comet head (night) or the sun (day), then grows past the screen
    const W = jbg.clientWidth, H = jbg.clientHeight, x = fx(), y = fy(), bg = getComputedStyle(root).backgroundColor || '#070a1f'; // the page colour the hidden sky shows
    const ns = 'http://www.w3.org/2000/svg', s0 = Math.min(W, H) / 75; // mark ~ a third of the short side
    const s1 = (Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) / 2.8) * 1.15; // head circle (r 2.8) past every corner
    const o = document.createElement('div'); o.className = 'en-m';
    o.innerHTML = `<svg xmlns="${ns}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><mask id="enm" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/><g opacity="0"><path d="M28 2 10 25" stroke="#000" stroke-width="3.4" stroke-linecap="round"/><circle cx="10" cy="25" r="2.8"/></g></mask><rect width="${W}" height="${H}" fill="${bg}" mask="url(#enm)"/></svg>`;
    jbg.append(o);
    const g = o.querySelector('g')!, at = (s: number) => g.setAttribute('transform', `translate(${x} ${y}) scale(${s}) translate(-10 -25)`);
    at(s0);
    return ready.then(async () => {
      root.classList.add('en-go');
      await tween(600, (u) => { g.setAttribute('opacity', String(ease.out(u))); at(s0 * (0.9 + 0.1 * ease.out(u))); }); // the window fades open (main comet only: the red one opened as a stray blob)
      await wait(350);
      await tween(1300, (u) => at(s0 * (s1 / s0) ** ease.in(u))); // exponential in scale: even speed to the eye, then rushes past
      o.remove(); done();
    });
  }

  if (name === 'resolve') { // pixel blocks to sharp off the film's first frame (same crop as the still)
    const fm = jbg.querySelector<HTMLElement>('.fm'), cv = fm?.querySelector('canvas');
    if (!fm || !cv) return ready.then(done);
    return ready.then(async () => {
      for (let t = 0; !fm.classList.contains('on') && t < 2500; t += 50) await wait(50);
      if (!fm.classList.contains('on')) { done(); return; }
      const r = cv.getBoundingClientRect(), jr = jbg.getBoundingClientRect(), o = document.createElement('canvas'), sm = document.createElement('canvas');
      o.className = 'en-r'; o.width = cv.width; o.height = cv.height; Object.assign(o.style, { left: `${r.left - jr.left}px`, top: `${r.top - jr.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      jbg.append(o);
      const x = o.getContext('2d')!, sx = sm.getContext('2d')!;
      const step = (b: number) => { // b: block size in css px
        const k = (cv.width / r.width) * b, w = Math.max(1, Math.round(cv.width / k)), h = Math.max(1, Math.round(cv.height / k));
        sm.width = w; sm.height = h; sx.drawImage(cv, 0, 0, w, h);
        x.imageSmoothingEnabled = false; x.clearRect(0, 0, o.width, o.height); x.drawImage(sm, 0, 0, o.width, o.height);
      };
      const B = [48, 24, 12, 6, 3];
      step(B[0]); o.style.opacity = '0'; o.style.transition = 'opacity .35s'; await frame(); o.style.opacity = '1'; await wait(380);
      for (const b of B.slice(1)) { step(b); await wait(150); }
      root.classList.add('en-go'); await frame(); o.remove(); done();
    });
  }
  return Promise.resolve();
}
