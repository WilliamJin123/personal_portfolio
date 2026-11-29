// batch 6 shell: clock, grain, line reveals, nav state, top bar, Lenis loop, pause on hidden tab, reduced motion
import Lenis from 'lenis';
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);
export const root = document.documentElement;
export const reduce = root.classList.contains('rm');
export const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => el.querySelector(s) as T;
export const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => Array.from(el.querySelectorAll(s)) as T[];
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
// scrub prelude: hero pinned for pre px while a film clip plays (p 0..1); pages see y, docTop, maxY with it removed
// reel: p runs over the whole page scroll instead; y: page scroll after the prelude
export const film = { pre: 0, p: 1, y: 0, reel: root.classList.contains('reel'), end: 1, until: 0,
  endOf: (u: number) => { void u; return 1; } }; // endOf: clip end (page y) for a given until; set in measure, so a second still keeps its own
export const docTop = (el: Element) => el.getBoundingClientRect().top + scrollY - film.pre;
export const isPhone = () => matchMedia('(max-width: 760px)').matches;
// smooth scroll to a page y (lenis once booted)
export const go = { to: (y: number, now = false) => { void now; scrollTo(0, y); }, draw: () => {} }; // draw: one frame now (reduced motion has no loop)

export interface View { W: number; H: number; maxY: number; phone: boolean }
export interface Opts {
  measure(v: View): void; // layout read; runs on load and resize
  frame(y: number, t: number, v: View): void; // every frame (reduced motion: on scroll only, t fixed)
  heroFade?: boolean; // default true
}

export function boot(o: Opts) {
  const clock = $('#clock');
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', hour12: false, timeZoneName: 'short' });
  const tick = () => { clock.textContent = fmt.format(new Date()).replace(',', ''); };
  tick(); setInterval(tick, 15000);

  { // grain tile
    const c = document.createElement('canvas'); c.width = c.height = 160;
    const x = c.getContext('2d')!; const d = x.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0);
    $('.grain').style.backgroundImage = `url(${c.toDataURL()})`;
  }

  const hero = $('.hero');
  const navA = $$<HTMLAnchorElement>('.f-nav a[href^="#"]');
  const navSec = navA.map((a) => $(a.getAttribute('href')!));
  const v: View = { W: innerWidth, H: innerHeight, maxY: 1, phone: false };
  let secY: number[] = [];
  function measure() {
    v.W = innerWidth; v.H = innerHeight; v.phone = isPhone();
    const pin = $('.prelude');
    film.pre = pin ? Math.max(0, pin.offsetHeight - hero.offsetHeight) : 0;
    o.measure(v); // first: pages may change layout (trail sets the pin height)
    v.maxY = Math.max(1, root.scrollHeight - v.H - film.pre);
    film.until = +($<HTMLCanvasElement>('#sky')?.dataset.until || 0);
    const work = $('#work'), wt = work ? docTop(work) : 0, wh = work?.offsetHeight ?? 0, sh = root.scrollHeight - v.H, H = v.H;
    film.endOf = (u) => Math.max(1, u && work ? wt + u * wh - H * 0.5 : sh);
    film.end = film.endOf(film.until);
    secY = navSec.map((s) => docTop(s));
  }

  let lastBar = -1, past = false, onNav = -1;
  function frame(sy: number, t: number) {
    const { H } = v;
    film.p = film.reel ? clamp(sy / film.end) : film.pre ? clamp(sy / film.pre) : 1;
    const y = (film.y = Math.max(0, sy - film.pre));
    o.frame(y, t, v);
    const bar = Math.round(clamp((y - H * 0.04) / (H * 0.18)) * 100) / 100;
    if (bar !== lastBar) { root.style.setProperty('--bar', String(bar)); lastBar = bar; }
    if (o.heroFade !== false) hero.style.opacity = String(1 - clamp((y - H * 0.05) / (H * 0.3)));
    const ps = y > H * 0.2;
    if (ps !== past) { root.classList.toggle('past', ps); past = ps; }
    let k = -1;
    for (let i = 0; i < secY.length; i++) if (y + H * 0.45 >= secY[i]) k = i;
    if (k !== onNav) { navA.forEach((a, i) => a.classList.toggle('on', i === k)); onNav = k; }
  }

  function reveals() {
    const els = $$('[data-rv]');
    const splits = els.map((el) => SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'lm-line' }));
    if (reduce) { $$('[data-fd]').forEach((el) => el.classList.add('in')); return; }
    splits.forEach((s) => gsap.set(s.lines, { yPercent: 110 }));
    const io = new IntersectionObserver((es) => {
      for (const e of es) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        const s = splits[els.indexOf(e.target as HTMLElement)];
        gsap.to(s.lines, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08, delay: (e.target as HTMLElement).closest('.hero') ? 0.15 : 0 });
      }
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach((el) => io.observe(el));
    const fio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); fio.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
    $$('[data-fd]').forEach((el) => fio.observe(el));
  }

  let lenis: Lenis | null = null, running = true;
  const t0 = performance.now();
  function loop(now: number) {
    if (!running) return;
    lenis?.raf(now);
    frame(lenis ? lenis.scroll : scrollY, (now - t0) / 1000);
    requestAnimationFrame(loop);
  }

  document.fonts.ready.then(() => {
    measure();
    reveals();
    root.classList.add('ready');
    if (reduce) {
      const draw = () => frame(scrollY, 4);
      go.draw = draw;
      addEventListener('scroll', draw, { passive: true });
      addEventListener('resize', () => { measure(); draw(); });
      draw();
      return;
    }
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
    go.to = (y, now = false) => lenis!.scrollTo(y, now ? { immediate: true } : { duration: 1.2 });
    navA.concat($$<HTMLAnchorElement>('.skip, .f-name')).forEach((a) => a.addEventListener('click', (e) => {
      const id = a.getAttribute('href'); if (!id?.startsWith('#')) return;
      e.preventDefault(); lenis!.scrollTo(id === '#top' ? 0 : id, { offset: id === '#work' ? -40 : -90, duration: 1.6 });
    }));
    let rt = 0;
    addEventListener('resize', () => { clearTimeout(rt); rt = window.setTimeout(measure, 120); });
    document.addEventListener('visibilitychange', () => {
      running = !document.hidden;
      if (running) requestAnimationFrame(loop);
    });
    requestAnimationFrame(loop);
  });
}
