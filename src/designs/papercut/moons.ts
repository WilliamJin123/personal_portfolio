// one small paper moon per entry, its cut-out drawn from the entry's motif
import { C, Piece, circle, ellipse, rect, rng, roundRect, star, xf, type P } from './paper';

export const MW = 124, MH = 104, MR = 44; // logical size, disk radius
const cx = 62, cy = 52;
const S = 2.6;

type Pal = { base: string; a: string; b: string };
const PALS: Pal[] = [
  { base: C.sky, a: C.cream, b: C.coral },
  { base: C.coral, a: C.cream, b: C.butter },
  { base: C.mint, a: C.cream, b: C.lilacD },
  { base: C.butter, a: C.cream, b: C.coralD },
  { base: C.lilac, a: C.cream, b: C.mintD },
];

const wave = (x0: number, x1: number, f: (x: number) => number, n = 40): P[] =>
  Array.from({ length: n + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / n; return [x, f(x)] as P; });
const band = (x0: number, x1: number, top: (x: number) => number, bot: (x: number) => number): P[] =>
  [...wave(x0, x1, top), ...wave(x0, x1, bot).reverse()];

const M: Record<string, (p: Piece, c: Pal) => void> = {
  autobrowse(p, c) {
    // page frames, a recorded cursor path through them
    [[30, 28], [46, 40], [62, 52]].forEach(([x, y], i) => {
      p.cut(roundRect(x, y, 32, 24, 3), c.a, 0.7, 0.3);
      p.cut(rect(x + 3, y + 3, 26, 4), i === 2 ? c.b : C.skyD, 0.2, 0);
    });
    for (let i = 0; i < 6; i++) { const t = i / 6, x = 40 + t * 44, y = 38 + t * 34 + Math.sin(t * 6) * 3; p.strip([[x, y], [x + 4, y + 3]], C.ink2, 1.8, 0.2); }
    p.cut([[86, 74], [86, 90], [90, 86], [94, 93], [97, 91], [93, 84], [99, 84]], C.ink, 0.8, 0.1);
  },
  'food-for-good'(p, c) {
    // week grid filling by score
    const fill = [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0];
    for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) {
      const x = 32 + k * 10.6, y = 30 + r * 11, on = fill[(r * 6 + k) % fill.length];
      p.cut(roundRect(x, y, 8, 8.5, 1.5), on ? (r === 0 ? c.b : c.a) : 'rgba(253,246,232,.45)', on ? 0.5 : 0, 0.2);
    }
    p.cut(roundRect(53.2, 63, 8, 8.5, 1.5), c.b, 1.1, 0.2);
  },
  backtrack(p, c) {
    // ring of waveform; the last stretch lifted out
    const r = rng(4);
    p.cut(circle(cx, cy, 15), c.a, 0.6, 0.3);
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2 - Math.PI / 2, h = 5 + r() * 11, last = i >= 24, o = last ? 4 : 0;
      const r0 = 19 + o, r1 = r0 + h;
      p.strip([[cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]], last ? c.b : c.a, 3, last ? 0.9 : 0.35, 'butt');
    }
  },
  'solana-sdk'(p, c) {
    // two keys meet; a spark where they touch
    const key = (flip: number, col: string) => {
      const s = flip, k: P[] = [[-30, -3], [-6, -3], [-6, 3], [-12, 3], [-12, 8], [-16, 8], [-16, 3], [-20, 3], [-20, 7], [-24, 7], [-24, 3], [-30, 3]];
      p.cut(xf(circle(-36, 0, 9), cx, cy + s * 8, flip > 0 ? 0 : Math.PI), col, 0.8, 0.3);
      p.hole(xf(circle(-36, 0, 3.6), cx, cy + s * 8, flip > 0 ? 0 : Math.PI), 0.1);
      p.cut(xf(k, cx, cy + s * 8, flip > 0 ? 0 : Math.PI), col, 0.8, 0.2);
    };
    key(1, c.a); key(-1, c.b);
    p.cut(star(cx, cy, 8, 2.6, 4), C.butterL, 1, 0.1);
  },
  csc(p, c) {
    // an answer bubble, two cited sources tied to it
    p.cut([...roundRect(24, 18, 76, 30, 8), [58, 48], [48, 58], [48, 48]], c.a, 0.9, 0.3);
    p.strip([[34, 28], [86, 28]], C.ink2, 2.4, 0, 'butt');
    p.strip([[34, 37], [70, 37]], C.ink2, 2.4, 0, 'butt');
    p.strip([[52, 58], [38, 68]], c.b, 3, 0.4);
    p.strip([[56, 58], [80, 68]], c.b, 3, 0.4);
    ([[26, 66], [68, 66]] as P[]).forEach(([x, y]) => {
      p.cut(rect(x, y, 26, 22), c.a, 0.8, 0.2);
      p.strip([[x + 4, y + 7], [x + 22, y + 7]], c.b, 2.4, 0, 'butt');
      p.strip([[x + 4, y + 14], [x + 18, y + 14]], C.ink2, 1.8, 0, 'butt');
    });
  },
  tract(p, c) {
    // commit DAG: a branch leaves and merges back
    const main: P[] = [[24, 60], [42, 60], [62, 60], [82, 60], [100, 60]];
    p.strip(main, c.a, 3.2, 0.4);
    p.strip([[42, 60], [52, 38], [72, 38], [82, 60]], c.b, 3.2, 0.6);
    main.forEach(([x, y], i) => p.cut(circle(x, y, i === 3 ? 6.5 : 5), i === 3 ? c.b : c.a, 0.7, 0.2));
    [[52, 38], [72, 38]].forEach(([x, y]) => p.cut(circle(x, y, 5), c.b, 0.9, 0.2));
  },
  'swarm-rag'(p, c) {
    // five graph nodes; ants walk the strongest trail
    const N: P[] = [[30, 40], [62, 24], [94, 44], [44, 76], [82, 78]];
    [[0, 1], [1, 2], [1, 4], [2, 4]].forEach(([a, b]) => p.strip([N[a], N[b]], 'rgba(253,246,232,.8)', 2.4, 0));
    const trail = [0, 3, 4, 2];
    for (let i = 0; i < 3; i++) p.strip([N[trail[i]], N[trail[i + 1]]], c.b, 5, 0.5);
    N.forEach(([x, y], i) => p.cut(circle(x, y, 8), trail.includes(i) && i !== 1 ? c.b : c.a, 0.8, 0.2));
    ([[0.5, 0], [0.5, 1], [0.5, 2]] as [number, number][]).forEach(([t, s2]) => {
      const a = N[trail[s2]], b = N[trail[s2 + 1]], ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
      p.cut(ellipse(x, y, 4.2, 2.6, ang, 14), C.ink, 0.4, 0);
      p.cut(circle(x + Math.cos(ang) * 4.6, y + Math.sin(ang) * 4.6, 2.2, 12), C.ink, 0.3, 0);
    });
  },
  'kan-cppn'(p, c) {
    // smooth colour fields from (x, y): stacked spline bands
    const cols = [c.a, C.butter, C.coral, C.lilac, C.mintL];
    for (let i = 0; i < 5; i++) {
      const y0 = 12 + i * 17;
      p.cut(band(10, 114, (x) => y0 + Math.sin(x * 0.07 + i) * 7 + Math.cos(x * 0.031 * (i + 1)) * 5, () => 104), cols[i], 0.7, 0.3);
    }
  },
  stitch(p, c) {
    // timeline tracks; the agent's playhead
    const tr = [[[24, 40], [48, 20], [72, 26]], [[30, 30], [64, 36]], [[22, 22], [48, 30], [82, 18]]];
    tr.forEach((row, r) => row.forEach(([x, w], k) => p.cut(roundRect(x, 34 + r * 13, w - 2, 10, 2), (r + k) % 3 === 1 ? c.b : c.a, 0.6, 0.2)));
    p.strip([[66, 26], [66, 80]], C.ink, 2, 0.6, 'butt');
    p.cut([[60, 22], [72, 22], [66, 30]], C.ink, 0.6, 0.1);
  },
  hiya(p, c) {
    // FM: a carrier bent by a modulator
    p.strip(wave(18, 106, (x) => 34 + Math.sin(x * 0.09) * 5, 50), c.b, 2.4, 0.4);
    let ph = 0; const pts: P[] = [];
    for (let i = 0; i <= 90; i++) { const x = 18 + i * (88 / 90); ph += 0.3 + 0.22 * Math.sin(x * 0.09); pts.push([x, 62 + Math.sin(ph) * 10]); }
    p.strip(pts, c.a, 4, 0.8);
  },
  batch(p, c) {
    // version chain forks into a variant and folds back
    const card = (x: number, y: number, col: string) => p.cut(roundRect(x - 6, y - 7, 12, 14, 2.5), col, 0.7, 0.2);
    p.strip([[22, 58], [40, 58], [52, 40], [74, 40], [86, 58], [104, 58]], 'rgba(253,246,232,.8)', 2, 0.2);
    p.strip([[40, 58], [52, 72], [74, 72], [86, 58]], 'rgba(253,246,232,.8)', 2, 0.2);
    [[22, 58], [40, 58]].forEach(([x, y]) => card(x, y, c.a));
    [[52, 40], [74, 40]].forEach(([x, y]) => card(x, y, c.b));
    [[52, 72], [74, 72]].forEach(([x, y]) => card(x, y, c.a));
    card(86, 58, c.b); card(104, 58, c.a);
  },
  volleyclip(p, c) {
    // a long VOD strip; two plays cut out and lifted
    const rot = -0.32;
    p.cut(xf(rect(-70, -13, 140, 26), cx, cy + 4, rot), c.a, 0.6, 0.4);
    for (let i = 0; i < 14; i++) {
      const x = -64 + i * 10;
      p.cut(xf(rect(x, -10.5, 4, 3), cx, cy + 4, rot), C.ink2, 0, 0);
      p.cut(xf(rect(x, 7.5, 4, 3), cx, cy + 4, rot), C.ink2, 0, 0);
    }
    [[-22, -2], [16, 0]].forEach(([x, dy]) => {
      p.hole(xf(rect(x, -6, 14, 12), cx, cy + 4, rot), 0);
      p.cut(xf(rect(x - 2, -8 - 9, 16, 13), cx, cy + 4 + dy, rot), c.b, 1.2, 0.2);
    });
  },
  'ualberta-energy-mechatronics-lab'(p, c) {
    // gear + bolt
    const g: P[] = [];
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, r = i % 5 < 2 ? 28 : 23; g.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    p.cut(g, c.a, 0.8, 0.2);
    p.hole(circle(cx, cy, 12), 0.2);
    p.cut([[cx + 3, cy - 20], [cx - 9, cy + 3], [cx - 1, cy + 3], [cx - 4, cy + 20], [cx + 9, cy - 3], [cx + 1, cy - 3]], c.b, 1.1, 0.2);
  },
  'jindon-international'(p, c) {
    // the full stack: three slabs
    const slab = (y: number, col: string) => p.cut([[cx, y - 11], [cx + 26, y], [cx, y + 11], [cx - 26, y]], col, 0.9, 0.3);
    slab(66, c.b); slab(52, c.a); slab(38, C.butterL);
  },
};

const RINGS = new Set(['tract', 'ualberta-energy-mechatronics-lab', 'jindon-international', 'hiya']);

export function moon(id: string, i: number): Piece {
  const c = PALS[i % PALS.length];
  const p = new Piece(MW, MH, S, 14);
  const ring = RINGS.has(id), tilt = -0.24;
  const arc = (rx: number, ry: number, a0: number, a1: number): P[] =>
    Array.from({ length: 33 }, (_, k) => { const a = a0 + ((a1 - a0) * k) / 32, x = Math.cos(a) * rx, y = Math.sin(a) * ry; return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)] as P; });
  // back half: upper arc; front half: lower arc
  const ringBand = (half: -1 | 1): P[] => half < 0
    ? [...arc(60, 13, Math.PI, Math.PI * 2), ...arc(51, 9, Math.PI, Math.PI * 2).reverse()]
    : [...arc(60, 13, 0, Math.PI), ...arc(51, 9, 0, Math.PI).reverse()];
  if (ring) p.cut(ringBand(-1), C.cream, 0.6, 0.3);
  const disk = circle(cx, cy, MR, 72);
  p.cut(disk, c.base, ring ? 0.7 : 1.2, 0.7);
  p.clip(disk, () => (M[id] ?? M.tract)(p, c));
  if (ring) p.cut(ringBand(1), C.cream, 0.9, 0.3);
  return p;
}
