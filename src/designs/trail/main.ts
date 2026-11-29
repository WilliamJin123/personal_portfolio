// comet crosses the hero, then parks its head at the right edge of a pinned rail; the catalog slides left under it, the tail grows with progress
import { boot, $, $$, clamp, ease, mix, docTop, root } from '../b6/shell';
import { createSky, type SkyState } from '../b6/banksky';
import { createStill } from '../b6/still';

let sky: ReturnType<typeof createSky> | NonNullable<ReturnType<typeof createStill>> | null = null;
try { const c = $<HTMLCanvasElement>('#sky'); sky = createStill(c) ?? createSky(c, [0.2, 0.22], [0.3, 0.4]); } catch { root.classList.add('no-gl'); }

const work = $('.work'), pin = $('.pin'), track = $('.track'), head = $('.w-head'), count = $('#count');
const cards = $$('.card');
let secTop = 0, travel = 1, railOff = 300, headX = 0, dockX: number[] = [], step = 0, isPhone = false;
const st: SkyState & { lift: number } = { lift: 0, pitch: 0, night: 0, head: [0, 0], ang: 0, len: 400, split: 0.4, glow: 1.1 };
const on: boolean[] = new Array(cards.length).fill(false);
let lastN = -1;

function glide(p: number) {
  const n = travel / step, k = p * n, i = Math.floor(k), f = k - i;
  return Math.min(1, ((i + ease(clamp((f - 0.2) / 0.6))) * step) / travel);
}

boot({
  measure({ W, H, phone }) {
    railOff = head.offsetTop + head.offsetHeight + (phone ? 30 : 44);
    pin.style.setProperty('--rail', `${railOff}px`);
    travel = Math.max(1, track.scrollWidth - W);
    work.style.height = `${H + travel}px`;
    const tallest = Math.max(...cards.filter((c) => c.offsetLeft + c.offsetWidth > travel).map((c) => c.offsetHeight)); // cards in view at the end
    work.style.marginBottom = `${-Math.max(0, H - railOff - tallest - (phone ? 24 : 40))}px`; // next section rises into the empty bottom of the stage
    step = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : 1; isPhone = phone;
    secTop = docTop(work);
    dockX = cards.map((c) => c.offsetLeft);
    headX = W - (phone ? 20 : 40);
    sky?.size(W, H);
  },
  frame(y, t, { W, H, phone }) {
    const a = ease(clamp(y / secTop));
    const raw = clamp((y - secTop) / travel);
    // phone: each card dwells in full view, then glides to the next
    const prog = isPhone ? glide(raw) : raw;
    const pinTop = Math.min(Math.max(secTop - y, 0), secTop + travel - y);
    track.style.transform = `translate3d(${(-prog * travel).toFixed(1)}px, 0, 0)`;

    // head: hero crossing -> rides the rail at the right edge
    const h0: [number, number] = phone ? [W * 0.74, H * 0.17] : [W * 0.7, H * 0.2];
    st.head[0] = mix(h0[0], headX, a); st.head[1] = mix(h0[1], pinTop + railOff, a);
    st.ang = mix(Math.PI + 0.2, Math.PI, a);
    st.len = mix(phone ? W * 0.95 : W * 0.85, mix(W * 0.35, W * 1.25, prog), a); // the tail is the progress
    st.split = mix(0.5, 0.15, a);
    st.glow = 1.1;
    st.lift = a;
    st.pitch = 0.28 * a;
    st.night = clamp(mix(0.35, 0.85, a) + 0.1 * prog);
    sky?.render(t, st);

    let n = 0;
    for (let i = 0; i < cards.length; i++) {
      const x = dockX[i] - prog * travel;
      const lit = a >= 0.999 && x < headX - 6;
      if (lit) n++;
      if (lit !== on[i]) {
        cards[i].style.setProperty('--d', lit ? `${(clamp((headX - x) / W) * 0.6).toFixed(2)}s` : '0s'); // cards lit at once sweep right to left
        cards[i].classList.toggle('on', lit); on[i] = lit;
      }
    }
    if (n !== lastN) { count.textContent = String(n).padStart(2, '0'); lastN = n; }
  },
});
