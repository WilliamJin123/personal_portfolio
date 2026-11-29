// scroll story: scroll -> eased stop index -> planet, sky, titles, captions; horizon overlay in hero + contact
import Lenis from 'lenis';
import { createScene, type NightScene } from './scene';
import { createHorizon } from './horizon';
import { STOPS } from './picks';

const root = document.documentElement;
const reduce = root.classList.contains('rm');
const N = STOPS.length;
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll(s)) as T[];
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// clock
const clock = $('#clock');
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', hour12: false, timeZoneName: 'short' });
const tick = () => { clock.textContent = fmt.format(new Date()).replace(',', ''); };
tick(); setInterval(tick, 15000);

// grain tile, made once
{
  const c = document.createElement('canvas'); c.width = c.height = 160;
  const x = c.getContext('2d')!; const d = x.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0);
  $('.grain').style.backgroundImage = `url(${c.toDataURL()})`;
}

// details sheet
const dlg = $<HTMLDialogElement>('#details');
let lenis: Lenis | null = null;
const openDetails = (i: number) => {
  $$('.d-item').forEach((el) => (el.hidden = el.dataset.i !== String(i)));
  dlg.setAttribute('aria-label', `${$$('.d-item .d-title')[i].textContent} details`);
  dlg.showModal(); lenis?.stop();
};
$$('[data-open]').forEach((b) => b.addEventListener('click', () => openDetails(+b.dataset.open!)));
dlg.addEventListener('close', () => lenis?.start());
dlg.addEventListener('click', (e) => { if (e.target === dlg || (e.target as HTMLElement).closest('[data-close]')) dlg.close(); });

const mobile = matchMedia('(max-width: 720px)').matches;
const canvas = $<HTMLCanvasElement>('#gl');
let sc: NightScene | null = null;
try { sc = createScene(canvas, STOPS, mobile); } catch { root.classList.add('no-gl'); }
const hz = createHorizon($<SVGSVGElement>('#hz'), reduce);

const story = $('#work'), stage = $('.stage'), ix = $('#index');
let W = innerWidth, H = innerHeight, storyTop = story.offsetTop, vh = stage.offsetHeight || H, ixTop = ix.offsetTop, ixBot = ixTop + ix.offsetHeight;
const maxDpr = Math.min(devicePixelRatio || 1, 2);
let dpr = mobile ? Math.min(maxDpr, 1.75) : maxDpr;
function measure() {
  W = innerWidth; H = innerHeight; storyTop = story.offsetTop; vh = stage.offsetHeight || H;
  ixTop = ix.offsetTop; ixBot = ixTop + ix.offsetHeight;
  sc?.resize(W, H, dpr); hz.layout(W, H);
}
measure();

// scroll in stop units: 0 hero, 1..N landmarks; past the index top: hero again (N+1)
const sOf = (y: number) => (y < storyTop ? y / storyTop : 1 + (y - storyTop) / vh);
const ease = (s: number) => { const i = Math.floor(s); return i + ss(0.18, 0.82, s - i); };
const goTo = (i: number) => {
  const y = storyTop + i * vh;
  if (lenis) lenis.scrollTo(y, { duration: 1.4 }); else scrollTo({ top: y });
};
$$('[data-go]').forEach((a) => a.addEventListener('click', (e) => { if (reduce) return; e.preventDefault(); goTo(+a.dataset.go!); }));

// pointer: smoothed -1..1 for parallax, raw px for the telescope
const ptr = { x: 0, y: 0 }, ptrT = { x: 0, y: 0 };
let ptrPx: { x: number; y: number } | null = null;
if (!reduce) {
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    ptrT.x = (e.clientX / W) * 2 - 1; ptrT.y = -((e.clientY / H) * 2 - 1);
    ptrPx = { x: e.clientX, y: e.clientY };
  }, { passive: true });
  document.addEventListener('pointerleave', () => { ptrT.x = ptrT.y = 0; ptrPx = null; });
}
const moonPx = () => {
  const m = sc!.sky.U.uMoon.value, a = W / H;
  return { x: (m.x / a * 0.5 + 0.5) * W, y: (0.5 - m.y * 0.5) * H };
};
const drawHz = (t: number, vis: number) => {
  if (!sc) return;
  hz.update(t, (phi) => sc!.horizon(phi, W, H), moonPx(), ptrPx, vis);
};

// reduced motion: still frames, rendered once
function still() {
  if (!sc) return;
  const imgs = $$<HTMLImageElement>('.still img');
  const w = mobile ? 780 : 1200, h = mobile ? 585 : 750;
  sc.resize(w, h, 1); sc.setBias(0.12);
  STOPS.forEach((_, i) => { sc!.setState(i + 1, 3, ptr); sc!.render(); imgs[i].src = canvas.toDataURL('image/png'); });
  sc.setBias(0.4); sc.resize(W, H, dpr);
  sc.setState(0, 0, ptr); sc.render();
  drawHz(0, 1);
}

if (reduce) {
  still();
  addEventListener('resize', () => { measure(); still(); });
} else {
  lenis = new Lenis({ anchors: true, lerp: 0.1 });
  addEventListener('resize', measure);
  document.fonts?.ready.then(measure);
  const ttls = $$('.ttl'), caps = $$('.cap'), idx = $$<HTMLAnchorElement>('.index a');
  const track = $('.track'), index = $('.index');

  let e = sOf(scrollY), last = performance.now(), t = 0, active = -2, slow = 0, frames = 0;
  let visible = true;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });

  const loop = (now: number) => {
    requestAnimationFrame(loop);
    lenis!.raf(now);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!visible) return;
    const y = lenis!.animatedScroll ?? scrollY;
    // index covers the whole view: nothing to draw
    const covered = y >= ixTop && y + H <= ixBot;
    root.classList.toggle('past', y > ixTop - H * 0.5);
    root.classList.toggle('onix', y > ixTop - 90 && y < ixBot - 90);
    if (covered) { e = N + 1; return; }
    t += dt;
    const k = 1 - Math.exp(-dt * 6);
    ptr.x += (ptrT.x - ptr.x) * k; ptr.y += (ptrT.y - ptr.y) * k;
    if (y < ixTop && e > N) e = N; // leaving contact upward: back to the last landmark under the index
    const target = y >= ixTop ? N + 1 : Math.min(N, ease(Math.max(0, sOf(y))));
    e += (target - e) * (1 - Math.exp(-dt * 7));
    if (Math.abs(target - e) < 1e-4) e = target;

    if (sc) {
      sc.setState(e, t, ptr);
      sc.render();
      drawHz(t, e >= N + 0.5 ? 1 : 1 - ss(0.02, 0.32, e));
    }

    // titles: solid in front, outlined neighbours on an arc
    const pos = e - 1;
    track.style.opacity = String(ss(0.35, 0.8, e) * (e > N + 0.5 ? 0 : 1));
    const spread = mobile ? 0.8 : 0.74;
    ttls.forEach((el, i) => {
      const off = i - pos, a = Math.abs(off);
      if (a > 2.2 || e > N + 0.5) { el.style.visibility = 'hidden'; return; }
      el.style.visibility = 'visible';
      const fill = 1 - ss(0.12, 0.55, a);
      el.style.color = `rgba(240,236,255,${fill})`;
      el.style.opacity = String(1 - ss(1.0, 2.0, a) * 0.95 - ss(0.4, 1, a) * 0.35);
      el.style.transform = `translate3d(${off * spread * W}px,0,${-a * 160}px) rotateY(${-off * 26}deg) scale(${1 - Math.min(a, 1.5) * 0.12})`;
    });

    const kk = e > 0.55 && e < N + 0.4 ? Math.round(Math.min(N - 1, Math.max(0, pos))) : -1;
    if (kk !== active) {
      caps.forEach((c, i) => c.classList.toggle('on', i === kk));
      idx.forEach((a, i) => a.setAttribute('aria-current', String(i === kk)));
      active = kk;
    }
    index.style.opacity = String(ss(0.6, 0.9, e) * (e > N + 0.5 ? 0 : 1));

    // DPR step-down on slow frames
    frames++;
    if (dt > 0.021) slow++;
    if (frames >= 60) {
      if (slow > 20 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); measure(); }
      frames = slow = 0;
    }
  };
  requestAnimationFrame(loop);
}
