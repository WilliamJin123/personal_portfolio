// comet over a cloud sea; on scroll the camera tilts up and the head spends one fragment per card, each streaking to the card's dock
import { boot, $, $$, clamp, ease, mix, docTop, root } from '../b6/shell';
import { createSky, type SkyState } from '../b6/banksky';
import { createStill } from '../b6/still';

let sky: ReturnType<typeof createSky> | NonNullable<ReturnType<typeof createStill>> | null = null;
try { const c = $<HTMLCanvasElement>('#sky'); sky = createStill(c) ?? createSky(c, [0.44, 0.4], [0.64, 0.5]); } catch { root.classList.add('no-gl'); }

const cv = $<HTMLCanvasElement>('#frag');
const cx = cv.getContext('2d')!;
const cards = $$('.card');
const N = cards.length;
let ax: number[] = [], ay: number[] = [], col: number[] = [];
let yW = 1, yEnd = 2, dpr = 1;
const st: SkyState & { lift: number } = { lift: 0, pitch: 0, night: 0, head: [0, 0], ang: 0, len: 300, split: 1, glow: 1 };
const on: boolean[] = new Array(N).fill(false);
const launch = (i: number, H: number, phone: boolean) => H * (phone ? 0.98 : 0.98 - col[i] * 0.05); // anchor screen y at take-off
const FLY = 0.32; // flight, in viewport heights of scroll

function bez(s: number[], c: number[], e: number[], t: number): [number, number] {
  const u = 1 - t;
  return [u * u * s[0] + 2 * u * t * c[0] + t * t * e[0], u * u * s[1] + 2 * u * t * c[1] + t * t * e[1]];
}

boot({
  measure({ W, H, phone }) {
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const lefts = [...new Set(cards.map((c) => Math.round(c.getBoundingClientRect().left)))].sort((a, b) => a - b);
    ax = []; ay = []; col = [];
    for (const c of cards) {
      const b = c.getBoundingClientRect();
      ax.push(b.left); ay.push(docTop(c)); col.push(lefts.indexOf(Math.round(b.left)));
    }
    yW = Math.max(1, docTop($('.grid')) - H);
    yEnd = Math.max(yW + 1, ay[N - 1] - launch(N - 1, H, phone) + H * FLY);
    sky?.size(W, H);
  },
  frame(y, t, { W, H, phone }) {
    const q = clamp(y / yW), e = ease(q);
    const w = clamp((y - yW) / (yEnd - yW));
    // head: hero spot -> drifts right to left over the catalog as it spends itself
    const h0: [number, number] = phone ? [W * 0.76, H * 0.6] : [W * 0.77, H * 0.3];
    const d: [number, number] = [mix(W * (phone ? 0.8 : 0.86), W * (phone ? 0.2 : 0.14), w), H * (phone ? 0.16 : 0.2)];
    const gone = ease(clamp((y - yEnd) / (H * 0.7))); // spent: slips off the left edge
    const hx = mix(mix(h0[0], d[0], e), -W * 0.25, gone), hy = mix(h0[1], d[1], e) - gone * H * 0.06;

    let spent = 0;
    const ps: number[] = [];
    for (let i = 0; i < N; i++) {
      const p = clamp((launch(i, H, phone) - (ay[i] - y)) / (H * FLY));
      ps.push(p); spent += p;
    }
    spent /= N;

    st.lift = e;
    st.pitch = (phone ? 0.5 : 0.42) * e + 0.12 * w;
    st.night = clamp(0.8 * e + 0.2 * w);
    st.head[0] = hx; st.head[1] = hy;
    st.ang = mix(-0.55, -0.32, e);
    st.len = mix(phone ? W * 0.7 : W * 0.36, 230, e) * (1 - 0.55 * spent);
    st.split = 1 - spent;
    st.glow = mix(1.15, 0.9, e) * (1 - 0.5 * spent);
    sky?.render(t, st);

    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, W, H);
    cx.lineCap = 'round';
    for (let i = 0; i < N; i++) {
      const p = ps[i];
      const lit = p >= 1;
      if (lit !== on[i]) { cards[i].classList.toggle('on', lit); on[i] = lit; }
      if (p <= 0 || p >= 1) continue;
      const s = [hx, hy], en = [ax[i], ay[i] - y];
      const dx = en[0] - s[0], dy = en[1] - s[1], sg = (i % 2 ? 1 : -1) * 0.22;
      const c = [s[0] + dx * 0.5 - dy * sg, s[1] + dy * 0.5 + dx * sg];
      const k = ease(p), tl = Math.min(k, 0.3);
      // tapered streak: 16 segments, thin and faint at the tail
      for (let j = 0; j < 16; j++) {
        const a0 = k - tl * (1 - j / 16), a1 = k - tl * (1 - (j + 1) / 16);
        const [x0, y0] = bez(s, c, en, a0), [x1, y1] = bez(s, c, en, a1);
        const f = (j + 1) / 16;
        cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1);
        cx.lineWidth = 0.4 + 1.6 * f; cx.strokeStyle = `rgba(255, ${Math.round(214 + 30 * f)}, ${Math.round(170 + 70 * f)}, ${(0.85 * f * f).toFixed(3)})`;
        cx.stroke();
      }
      const [fx, fy] = bez(s, c, en, k);
      const g = cx.createRadialGradient(fx, fy, 0, fx, fy, 12);
      g.addColorStop(0, 'rgba(255, 248, 235, 1)'); g.addColorStop(0.25, 'rgba(255, 214, 166, 0.55)'); g.addColorStop(1, 'rgba(255, 190, 140, 0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(fx, fy, 12, 0, Math.PI * 2); cx.fill();
    }
  },
});
