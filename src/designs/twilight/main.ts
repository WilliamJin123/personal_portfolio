// camera lifts off the sea and tilts up as the clouds part; the comet then draws one trail that snakes over each grid row, lighting cards
import { boot, $, $$, clamp, ease, mix, root, film } from '../b6/shell';
import { createSky, type SkyState } from './sky';
import { createStill } from '../b6/still';

let sky: ReturnType<typeof createSky> | NonNullable<ReturnType<typeof createStill>> | null = null;
try { const c = $<HTMLCanvasElement>('#sky'); sky = createStill(c) ?? createSky(c); } catch { root.classList.add('no-gl'); }

const cv = $<HTMLCanvasElement>('#trail');
const cx = cv.getContext('2d')!;
const cards = $$('.card');
const grid = $('.grid');

// path: samples (doc px) + cumulative length; keys map scan line -> arc length
let px: number[] = [], py: number[] = [], cum: number[] = [];
let keys: { scan: number; s: number }[] = [];
let lightS: number[] = [], lightP: [number, number][] = [];
let total = 1, yStart = 1, workLen = 1, dpr = 1;
const st: SkyState & { lift: number } = { lift: 0, alt: 0, pitch: 0, night: 0, clear: 0, head: [0, 0], ang: 0, len: 300, split: 0.3, glow: 1 };
let lit = -1;

function at(s: number): [number, number, number, number] {
  s = clamp(s, 0, total);
  let i = 1;
  while (i < cum.length - 1 && cum[i] < s) i++;
  const k = (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
  const dx = px[i] - px[i - 1], dy = py[i] - py[i - 1], l = Math.hypot(dx, dy) || 1;
  return [px[i - 1] + dx * k, py[i - 1] + dy * k, dx / l, dy / l];
}

function build(W: number, H: number, phone: boolean) {
  const g = grid.getBoundingClientRect();
  const m = phone ? 18 : 44, R = phone ? 18 : 34;
  const xL = g.left + (phone ? 30 : 28) - m, xR = g.right - (phone ? 30 : 28) + m;
  const gap = parseFloat(getComputedStyle(grid).rowGap) || 120;
  // rows by top
  const rows: { y: number; items: { el: HTMLElement; l: number; r: number }[] }[] = [];
  for (const el of cards) {
    const b = el.getBoundingClientRect(), top = b.top + scrollY - film.pre;
    let row = rows.find((r) => Math.abs(r.y - top) < 4);
    if (!row) rows.push((row = { y: top, items: [] }));
    row.items.push({ el, l: b.left, r: b.right });
  }
  px = []; py = []; cum = []; keys = []; lightS = new Array(cards.length).fill(0); lightP = new Array(cards.length);
  const push = (x: number, y: number) => {
    if (px.length) cum.push(cum[cum.length - 1] + Math.hypot(x - px[px.length - 1], y - py[py.length - 1])); else cum.push(0);
    px.push(x); py.push(y);
  };
  const arc = (cx0: number, cy0: number, a0: number, a1: number) => { for (let k = 1; k <= 8; k++) { const a = mix(a0, a1, k / 8); push(cx0 + Math.cos(a) * R, cy0 + Math.sin(a) * R); } };
  const lineY = rows.map((r) => r.y - gap / 2);
  rows.forEach((row, r) => {
    const dir = r % 2 ? -1 : 1, xs = dir > 0 ? xL : xR, xe = dir > 0 ? xR : xL, y = lineY[r];
    const last = r === rows.length - 1;
    if (r === 0) push(xs, y);
    const sH0 = cum[cum.length - 1];
    const x0 = px[px.length - 1];
    push(last ? xe : xe - dir * R, y);
    const sH1 = cum[cum.length - 1];
    const band = Math.min(H * 0.14, r < rows.length - 1 ? (lineY[r + 1] - y) * 0.3 : H * 0.14);
    keys.push({ scan: y - band, s: sH0 }, { scan: y + band, s: sH1 });
    for (const it of row.items) { // a card lights when the head reaches its leading edge
      const lx = dir > 0 ? it.l : it.r, i = cards.indexOf(it.el);
      lightS[i] = sH0 + Math.abs(lx - x0); lightP[i] = [lx, y];
    }
    if (!last) {
      const ny = lineY[r + 1];
      arc(xe - dir * R, y + R, -Math.PI / 2, dir > 0 ? 0 : -Math.PI);
      push(xe, ny - R);
      arc(xe - dir * R, ny - R, dir > 0 ? 0 : Math.PI, Math.PI / 2);
    }
  });
  total = cum[cum.length - 1] || 1;
  yStart = Math.max(1, keys[0].scan - H * 0.5);
  workLen = Math.max(1, keys[keys.length - 1].scan - keys[0].scan);
}

function sAt(scan: number) {
  if (scan <= keys[0].scan) return 0;
  for (let i = 1; i < keys.length; i++) if (scan <= keys[i].scan) {
    const a = keys[i - 1], b = keys[i];
    return mix(a.s, b.s, (scan - a.scan) / Math.max(1, b.scan - a.scan));
  }
  return total;
}

function draw(y: number, s: number, H: number) {
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.clearRect(0, 0, cv.width, cv.height);
  cx.translate(0, -y);
  cx.lineCap = 'round'; cx.lineJoin = 'round';
  const vis = (i: number) => py[i] > y - 60 && py[i] < y + H + 60;
  const stroke = (from: number, to: number, w: number, c: string) => {
    cx.beginPath(); let on = false;
    for (let i = 0; i < px.length; i++) {
      if (cum[i] < from) continue;
      if (cum[i] > to) { const [hx, hy] = at(to); cx.lineTo(hx, hy); break; }
      if (!on) { const [fx, fy] = at(from); cx.moveTo(fx, fy); on = true; }
      if (vis(i) || (i > 0 && vis(i - 1)) || (i < px.length - 1 && vis(i + 1))) cx.lineTo(px[i], py[i]); else cx.moveTo(px[i], py[i]);
    }
    cx.lineWidth = w; cx.strokeStyle = c; cx.stroke();
  };
  stroke(0, total, 1, 'rgba(220, 225, 255, 0.13)'); // the route ahead
  if (s > 0) {
    stroke(0, s, 7, 'rgba(170, 198, 255, 0.07)');
    stroke(0, s, 1.4, 'rgba(200, 215, 255, 0.62)');
    stroke(Math.max(0, s - 380), s, 2, 'rgba(255, 232, 205, 0.85)'); // fresh trail behind the head
  }
  for (let i = 0; i < lightP.length; i++) { // stations
    const [x, yy] = lightP[i]; if (yy < y - 20 || yy > y + H + 20) continue;
    const on = s >= lightS[i];
    cx.beginPath(); cx.arc(x, yy, on ? 3.5 : 3, 0, Math.PI * 2);
    if (on) { cx.fillStyle = '#ffd6a6'; cx.shadowColor = 'rgba(255, 214, 166, 0.9)'; cx.shadowBlur = 14; cx.fill(); cx.shadowBlur = 0; }
    else { cx.fillStyle = '#0b1030'; cx.fill(); cx.lineWidth = 1; cx.strokeStyle = 'rgba(220, 225, 255, 0.5)'; cx.stroke(); }
  }
}

boot({
  measure({ W, H, phone }) {
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    build(W, H, phone);
    sky?.size(W, H);
  },
  frame(y, t, { W, H, phone }) {
    const scan = y + H * 0.5;
    const q = clamp(y / yStart), e = ease(q);
    const w = clamp((y - yStart) / workLen);
    const s = sAt(scan);
    // camera: lifts toward the ceiling and tilts up; the clouds part into night over the work
    const o = 1 - (1 - q) * (1 - q); // ease-out: motion starts with the first scroll
    st.lift = o;
    st.alt = 0.55 * o + 0.12 * w;
    st.pitch = (phone ? 0.44 : 0.36) * o + 0.3 * ease(clamp((y - yStart) / (H * 1.4))); // horizon gone before the cards
    st.clear = clamp(0.7 * o + 0.3 * clamp((y - yStart) / (H * 1.2)));
    st.night = clamp(0.72 * q + 0.28 * clamp((y - yStart) / (H * 2.2)));
    // comet: rises on the right over the sea, swings left onto the trail, then rides it
    const hx = phone ? W * 0.72 : W * 0.74, hy = phone ? H * 0.2 : H * 0.28;
    if (q < 1) {
      const [x0, y0] = at(0);
      st.head[0] = mix(hx, x0, e); st.head[1] = mix(hy, y0 - (yStart), e);
      st.ang = mix(-0.5, -Math.PI, e);
      st.len = mix(phone ? W * 0.75 : W * 0.42, 150, e);
    } else {
      const [x, yy, tx, ty] = at(s);
      st.head[0] = x; st.head[1] = yy - y;
      st.ang = Math.atan2(-ty, -tx);
      st.len = 150;
    }
    st.split = 0.3 + 0.5 * e;
    st.glow = mix(1.15, 0.85, e);
    sky?.render(t, st);
    draw(y, q < 1 ? 0 : s, H);

    let n = 0; // count lit: reverse rows light right card first
    for (let i = 0; i < lightS.length; i++) if (q >= 1 && s >= lightS[i]) n++;
    if (n !== lit) { cards.forEach((c, i) => c.classList.toggle('lit', q >= 1 && s >= lightS[i])); lit = n; }
  },
});
