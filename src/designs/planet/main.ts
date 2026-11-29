// scroll story: scroll -> eased stop index -> planet, titles, captions, callouts
import Lenis from 'lenis';
import { createScene, type PlanetScene } from './scene';
import { STOPS } from './picks';

const root = document.documentElement;
const reduce = root.classList.contains('rm');
const N = STOPS.length;
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll(s)) as T[];
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// clock
const clock = $('#clock');
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZoneName: 'short' });
const tick = () => { clock.textContent = fmt.format(new Date()).replace(',', ''); };
tick(); setInterval(tick, 1000);

// grain tile, made once
{
  const c = document.createElement('canvas'); c.width = c.height = 160;
  const x = c.getContext('2d')!; const d = x.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) { const v = 150 + Math.random() * 105; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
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
let sc: PlanetScene | null = null;
try { sc = createScene(canvas, STOPS, mobile); } catch { root.classList.add('no-gl'); }

const story = $('#work');
const stage = $('.stage');
let W = innerWidth, H = innerHeight, storyTop = story.offsetTop, vh = stage.offsetHeight || H;
const maxDpr = Math.min(devicePixelRatio || 1, 2);
let dpr = mobile ? Math.min(maxDpr, 1.75) : maxDpr;
function measure() {
  W = innerWidth; H = innerHeight; storyTop = story.offsetTop; vh = stage.offsetHeight || H;
  sc?.setDpr(dpr); sc?.resize(W, H);
}
measure();
addEventListener('resize', () => { measure(); if (reduce) still(); });

// scroll position in stop units: 0 hero, 1..N landmarks, N+1 pulled back
const sOf = (y: number) => (y < storyTop ? y / storyTop : 1 + (y - storyTop) / vh);
const ease = (s: number) => { const i = Math.floor(s); return i + ss(0.18, 0.82, s - i); };
const goTo = (i: number) => {
  const y = storyTop + i * vh;
  if (lenis) lenis.scrollTo(y, { duration: 1.4 }); else scrollTo({ top: y });
};
$$('[data-go]').forEach((a) => a.addEventListener('click', (e) => { if (reduce) return; e.preventDefault(); goTo(+a.dataset.go!); }));

const glWrap = $('.gl');
const setBg = (c0: { getStyle(): string }, c1: { getStyle(): string }) => {
  glWrap.style.setProperty('--b0', c0.getStyle()); glWrap.style.setProperty('--b1', c1.getStyle());
};

// reduced motion: still frames, rendered once
function still() {
  if (!sc) return;
  const imgs = $$<HTMLImageElement>('.still img');
  const w = mobile ? 780 : 1200, h = mobile ? 585 : 750;
  sc.setDpr(1); sc.resize(w, h); sc.setBias(0.12);
  STOPS.forEach((_, i) => { sc!.setState(i + 1, 3); sc!.render(); imgs[i].src = canvas.toDataURL('image/png'); });
  sc.setDpr(dpr); sc.resize(W, H); sc.setBias(0.34);
  const { bg0, bg1 } = sc.setState(0, 0); setBg(bg0, bg1); sc.render();
}

if (reduce) {
  still();
} else {
  lenis = new Lenis({ anchors: true, lerp: 0.1 });
  const ttls = $$('.ttl'), caps = $$('.cap'), idx = $$<HTMLAnchorElement>('.index a');
  const track = $('.track'), index = $('.index'), also = $('.also');
  const svg = $<SVGSVGElement>('#callouts'), lbls = $$<HTMLButtonElement>('.lbl');
  const NS = 'http://www.w3.org/2000/svg';
  const paths = STOPS.map(() => { const p = document.createElementNS(NS, 'path'); svg.appendChild(p); return p; });
  let lw: number[] = [];
  const widths = () => (lw = lbls.map((l) => l.offsetWidth));
  widths(); document.fonts?.ready.then(widths); addEventListener('resize', widths);
  const dots = STOPS.map(() => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', '2'); svg.appendChild(c); return c; });

  let e = sOf(scrollY), last = performance.now(), t = 0, active = -2, slow = 0, frames = 0;
  let visible = true, wasPast = false;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });

  const loop = (now: number) => {
    requestAnimationFrame(loop);
    lenis!.raf(now);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!visible) return;
    const s = sOf(lenis!.animatedScroll ?? scrollY);
    const past = s > N + 1.5;
    if (past !== wasPast) { root.classList.toggle('past', past); wasPast = past; }
    if (s > N + 2.02) return; // scene covered by about/contact
    t += dt;
    const target = Math.min(N + 1, ease(Math.max(0, s)));
    e += (target - e) * (1 - Math.exp(-dt * 7));
    if (Math.abs(target - e) < 1e-4) e = target;

    if (sc) {
      const { bg0, bg1 } = sc.setState(e, t);
      setBg(bg0, bg1);
      sc.render();
    }

    // titles: solid in front, outlined neighbours on an arc
    const pos = e - 1;
    track.style.opacity = String(ss(0.35, 0.8, e) * (1 - ss(N + 0.1, N + 0.55, e)));
    const spread = mobile ? 0.8 : 0.74;
    ttls.forEach((el, i) => {
      const off = i - pos, a = Math.abs(off);
      if (a > 2.2) { el.style.visibility = 'hidden'; return; }
      el.style.visibility = 'visible';
      const fill = 1 - ss(0.12, 0.55, a);
      el.style.color = `rgba(20,21,22,${fill})`;
      el.style.opacity = String(1 - ss(1.0, 2.0, a) * 0.95 - ss(0.4, 1, a) * 0.35);
      el.style.transform = `translate3d(${off * spread * W}px,0,${-a * 160}px) rotateY(${-off * 26}deg) scale(${1 - Math.min(a, 1.5) * 0.12})`;
    });

    // caption + index
    const k = e > 0.55 && e < N + 0.4 ? Math.round(Math.min(N - 1, Math.max(0, pos))) : -1;
    if (k !== active) {
      caps.forEach((c, i) => c.classList.toggle('on', i === k));
      idx.forEach((a, i) => a.setAttribute('aria-current', String(i === k)));
      active = k;
    }
    index.style.opacity = String(ss(0.6, 0.9, e) * (1 - ss(N + 0.2, N + 0.6, e)));
    also.classList.toggle('on', e > N + 0.7);

    // callouts: hero and pulled-back views
    const cv = (1 - ss(0.04, 0.35, e)) + ss(N + 0.55, N + 0.95, e);
    if (sc && cv > 0.01) {
      STOPS.forEach((_, i) => {
        const p = sc!.project(i, W, H);
        const o = cv * ss(0.12, 0.42, p.facing);
        const rise = mobile ? 18 : 30, run = mobile ? 14 : 26, room = rise + run + 12 + lw[i];
        let dir = p.x < W / 2 ? -1 : 1;
        if (dir < 0 && p.x - room < 8) dir = 1; else if (dir > 0 && p.x + room > W - 8) dir = -1;
        const ex = p.x + dir * rise, ey = p.y - rise;
        paths[i].setAttribute('d', `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}H${(ex + dir * run).toFixed(1)}`);
        paths[i].style.opacity = String(o);
        dots[i].setAttribute('cx', p.x.toFixed(1)); dots[i].setAttribute('cy', p.y.toFixed(1));
        dots[i].style.opacity = String(o);
        const lb = lbls[i];
        lb.style.transform = `translate(${(dir > 0 ? ex + run + 6 : ex - run - 6 - lw[i]).toFixed(1)}px, ${(ey - 9).toFixed(1)}px)`;
        lb.style.opacity = String(o);
        lb.dataset.off = o < 0.5 ? '1' : '0';
      });
    } else if (cv <= 0.01) {
      paths.forEach((p) => (p.style.opacity = '0')); dots.forEach((d) => (d.style.opacity = '0')); lbls.forEach((l) => { l.style.opacity = '0'; l.dataset.off = '1'; });
    }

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
