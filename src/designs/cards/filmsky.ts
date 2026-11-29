// film sky + comet parked high once the clip ends; shared by cards and apps pages
// batch 22: with #sky2 (Page alt), the other time's still is built on idle and swapped in place (swap()): no page load, scroll kept
import { $, clamp, ease, mix, docTop, root, go, type View } from '../b6/shell';
import { createSky, type SkyState } from '../comet/sky';
import { createStill } from '../b6/still';

type Still = NonNullable<ReturnType<typeof createStill>>;
export const FADE = +(document.querySelector<HTMLElement>('.sk')?.dataset.fade ?? 700) || 700; // ms; sky crossfade, matches --sw-t (b22.css); pop: 1200

export function filmSky(sec: HTMLElement) {
  let sky: ReturnType<typeof createSky> | Still | null = null;
  try { const c = $<HTMLCanvasElement>('#sky'); sky = createStill(c) ?? createSky(c); } catch { root.classList.add('no-gl'); }
  const st: SkyState & { lift: number } = { lift: 0, tilt: 0, night: 0, head: [0, 0], ang: 0, len: 400, split: 0, glow: 1 };
  const k = { top: 0 };
  let view: View | null = null, t1 = 0;

  // ---- swap: two canvases; the incoming one fades in on top at full opacity under it, so the page never dips to the CSS still
  const cvs = [$<HTMLCanvasElement>('#sky'), $<HTMLCanvasElement>('#sky2')];
  const stills: (Still | null)[] = [sky && 'aim' in sky ? sky : null, null];
  let cur = 0, fadeT = -1, from: number[] | null = null; // fadeT: fade start (ms), -1 idle
  const build = () => {
    if (stills[1] || !cvs[1] || !stills[0]) return;
    try { stills[1] = createStill(cvs[1], { alt: true }); if (view) stills[1]?.size(view.W, view.H); } catch { stills[1] = null; }
  };
  if (cvs[1] && stills[0]) { // after the active clip has its frames, or 2.5 s (its coarse pass is in by then); at once on intent (pointer or focus on the toggle)
    const t0 = performance.now();
    const wait = () => (stills[0]!.loaded || performance.now() - t0 > 2500 ? build() : setTimeout(wait, 500));
    if (document.readyState === 'complete') wait(); else addEventListener('load', wait, { once: true });
    const tg = document.querySelector('.tg');
    ['pointerenter', 'touchstart', 'focus'].forEach((e) => tg?.addEventListener(e, build, { once: true, passive: true }));
  }
  let aimAt = 0;

  const draw = (s: Still | ReturnType<typeof createSky> | null, t: number) => s?.render(t, st);
  const rgbMix = (f: number) => {
    const a = from, b = stills[cur]?.rgb;
    if (a && b) root.style.setProperty('--sky-rgb', a.map((v, i) => Math.round(mix(v, b[i], f))).join(' '));
  };

  return {
    get top() { return k.top; },
    get canSwap() { return !!(cvs[1] && stills[0]); },
    // resolves when the fade has started (false: no swap possible; the caller navigates instead)
    async swap(): Promise<boolean> {
      build();
      const next = stills[1 - cur];
      if (!next || fadeT >= 0) return !!next && fadeT >= 0;
      const prev = stills[cur]!;
      next.active = false;
      cvs[1 - cur].classList.add('hi'); cvs[cur].classList.remove('hi');
      // wait (max 600 ms; the coin flip covers it) for the true frame at this scroll point
      const w0 = performance.now();
      await new Promise<void>((done) => {
        const tick = () => { if (view) next.render(t1, st); if (next.ok || performance.now() - w0 > 600) done(); else requestAnimationFrame(tick); };
        tick();
      });
      root.dataset.sw = String(Math.round(performance.now() - w0)); // wait before the fade (ms); read by the perf check
      from = prev.rgb; prev.active = false;
      cur = 1 - cur; next.active = true;
      cvs[cur].classList.add('on');
      fadeT = performance.now();
      setTimeout(() => { cvs[1 - cur].classList.remove('on'); fadeT = -1; rgbMix(1); }, FADE + 40);
      go.draw(); // reduced motion: no loop; draw once
      return true;
    },
    measure(v: View) { view = v; k.top = docTop(sec); sky?.size(v.W, v.H); stills[1]?.size(v.W, v.H); },
    frame(y: number, t: number, v: View) {
      const { W, H, maxY, phone } = v;
      t1 = t;
      // comet: from the hero up to a distant spot high on the right
      const p = ease(clamp(y / (H * 1.2)));
      st.head[0] = mix(phone ? W * 0.74 : W * 0.73, W * 0.86, p);
      st.head[1] = mix(phone ? H * 0.6 : H * 0.42, H * 0.16, p);
      st.ang = mix(-0.64, -0.52, p);
      st.len = mix(phone ? W * 0.9 : W * 0.5, W * 0.14, p);
      st.split = 0.35 + 0.3 * p;
      st.glow = mix(1.15, 0.8, p);
      const y1 = Math.max(1, k.top - H * 0.5);
      const dawn = ease(clamp((y - (maxY - H * 1.3)) / (H * 1.3)));
      st.lift = ease(clamp(y / (H * 1.15)));
      st.tilt = mix(st.lift, 0.22, dawn);
      st.night = mix(clamp(0.85 * clamp(y / y1) + 0.15 * clamp((y - y1) / (H * 2))), 0.38, dawn);
      if (!cvs[1] || !stills[0]) { draw(sky, t); return; }
      // both draw only while fading; the hidden one keeps its frames near the scroll point
      draw(stills[cur], t);
      if (fadeT >= 0) { draw(stills[1 - cur], t); rgbMix(ease(clamp((performance.now() - fadeT) / FADE))); }
      else if (stills[1 - cur] && t - aimAt > 0.3) { aimAt = t; stills[1 - cur]!.aim(); }
    },
  };
}
