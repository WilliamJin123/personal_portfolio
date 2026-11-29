// constellations from each project's motif; pure data, rendered to SVG at build time
// space: 480 x 360. m = magnitude 1 (bright) .. 4 (faint). star order = arrival order.
export interface Star { x: number; y: number; m: 1 | 2 | 3 | 4 }
export interface Link { a: number; b: number; f?: boolean } // f = faint, dashed
export interface Chart {
  stars: Star[];
  links: Link[];
  boxes?: { x: number; y: number; w: number; h: number }[]; // dashed boundaries
  guides?: string[]; // faint dashed path d
  label: string; // motif, atlas style
  greek: number[]; // star indices for α β γ
}

const W = 480, H = 360;
const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mag = (v: number): Star['m'] => (v > 0.92 ? 1 : v > 0.66 ? 2 : v > 0.3 ? 3 : 4) as Star['m'];
const chain = (from: number, to: number, f = false): Link[] => Array.from({ length: to - from }, (_, i) => ({ a: from + i, b: from + i + 1, f }));
const r1 = (n: number) => Math.round(n * 10) / 10;

function tract(): Chart {
  const r = rng(6); const s: Star[] = []; const l: Link[] = [];
  const main = 9;
  for (let i = 0; i < main; i++) { const x = 40 + i * 50; s.push({ x, y: 228 - i * 7 + (r() - 0.5) * 10, m: i === 0 || i === 6 || i === 8 ? 1 : i % 3 === 0 ? 2 : 3 }); }
  l.push(...chain(0, main - 1));
  // branch up from 1, merge at 5
  const b0 = s.length;
  [[118, 150], [168, 118], [222, 112], [262, 138]].forEach(([x, y]) => s.push({ x, y, m: 3 }));
  l.push({ a: 1, b: b0 }, ...chain(b0, b0 + 3), { a: b0 + 3, b: 5 });
  // branch down from 3, merge at 6
  const c0 = s.length;
  [[214, 282], [270, 300], [318, 262]].forEach(([x, y]) => s.push({ x, y, m: 3 }));
  l.push({ a: 3, b: c0 }, ...chain(c0, c0 + 2), { a: c0 + 2, b: 6 });
  // short open branch off 7
  const d0 = s.length;
  [[392, 120], [430, 92]].forEach(([x, y]) => s.push({ x, y, m: 4 }));
  l.push({ a: 7, b: d0 }, { a: d0, b: d0 + 1, f: true });
  return { stars: s, links: l, label: 'a commit DAG, branched and merged', greek: [6, 8, 0] };
}

function swarm(): Chart {
  const r = rng(7); const s: Star[] = [];
  // jittered grid of graph nodes
  for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 7; gx++) {
    if (r() < 0.12) continue;
    s.push({ x: 44 + gx * 66 + (r() - 0.5) * 40, y: 62 + gy * 78 + (r() - 0.5) * 44, m: 4 });
  }
  s.sort((p, q) => p.x - q.x);
  const l: Link[] = [];
  const d = (i: number, j: number) => Math.hypot(s[i].x - s[j].x, s[i].y - s[j].y);
  const seen = new Set<string>();
  s.forEach((_, i) => {
    const near = s.map((_, j) => j).filter((j) => j !== i).sort((a, b) => d(i, a) - d(i, b)).slice(0, 2);
    near.forEach((j) => { const k = i < j ? `${i}-${j}` : `${j}-${i}`; if (!seen.has(k)) { seen.add(k); l.push({ a: Math.min(i, j), b: Math.max(i, j), f: true }); } });
  });
  // strongest pheromone trail: greedy left to right through near nodes
  let cur = s.reduce((bi, p, i) => (Math.abs(p.y - 180) < Math.abs(s[bi].y - 180) && p.x < 120 ? i : bi), 0);
  const trail = [cur];
  while (true) {
    const next = s.map((_, j) => j).filter((j) => s[j].x > s[cur].x + 30 && d(cur, j) < 130).sort((a, b) => d(cur, a) - d(cur, b))[0];
    if (next === undefined) break;
    trail.push(next); cur = next;
  }
  trail.forEach((i, k) => (s[i].m = k === 0 || k === trail.length - 1 ? 1 : 2));
  trail.slice(1).forEach((j, k) => l.push({ a: trail[k], b: j }));
  return { stars: s, links: l, label: 'an ant trail across a graph', greek: [trail[0], trail[trail.length - 1], trail[2]] };
}

function backtrack(): Chart {
  const r = rng(3); const s: Star[] = []; const l: Link[] = [];
  const cx = 214, cy = 186, R = 122, N = 30, lift = 6;
  const a0 = -Math.PI / 2;
  for (let i = 0; i < N - lift; i++) {
    const a = a0 + (i / N) * Math.PI * 2;
    s.push({ x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, m: mag(Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.37)) * 0.8 + r() * 0.25) });
  }
  l.push(...chain(0, N - lift - 1));
  // last 5 minutes lifted out, offset along the bisector
  const b0 = s.length; const mid = a0 + ((N - lift / 2 - 0.5) / N) * Math.PI * 2;
  const ox = Math.cos(mid) * 58, oy = Math.sin(mid) * 58;
  for (let i = N - lift; i < N; i++) {
    const a = a0 + (i / N) * Math.PI * 2;
    s.push({ x: cx + Math.cos(a) * R + ox, y: cy + Math.sin(a) * R + oy, m: i === N - 1 ? 1 : 2 });
  }
  l.push(...chain(b0, b0 + lift - 1), { a: b0 - 1, b: b0, f: true }, { a: b0 + lift - 1, b: 0, f: true });
  const g = `M${r1(cx - 6)} ${cy}H${r1(cx + 6)}M${cx} ${r1(cy - 6)}V${r1(cy + 6)}`; // ring centre mark
  return { stars: s, links: l, guides: [g], label: 'a ring buffer, the last five minutes lifted out', greek: [b0 + lift - 1, 0, 12] };
}

function solana(): Chart {
  const s: Star[] = []; const l: Link[] = [];
  const key = (cx: number, dir: 1 | -1) => {
    const o = s.length; const cy = 196;
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + (dir > 0 ? Math.PI : 0); s.push({ x: cx + Math.cos(a) * 30, y: cy + Math.sin(a) * 30, m: i === 0 ? 2 : 3 }); }
    l.push(...chain(o, o + 6), { a: o + 6, b: o });
    const sh = s.length;
    for (let i = 1; i <= 4; i++) s.push({ x: cx + dir * (30 + i * 26), y: cy, m: 3 });
    l.push({ a: o, b: sh }, ...chain(sh, sh + 3));
    const t = s.length;
    s.push({ x: cx + dir * 82, y: cy + 24, m: 4 }, { x: cx + dir * 108, y: cy + 18, m: 4 });
    l.push({ a: sh + 1, b: t }, { a: sh + 2, b: t + 1 });
    return sh + 3;
  };
  const ea = key(80, 1), eb = key(400, -1);
  const m = s.length; s.push({ x: 240, y: 196, m: 1 });
  l.push({ a: ea, b: m }, { a: eb, b: m });
  // code graph of symbols, above
  const g0 = s.length;
  [[176, 74], [214, 54], [250, 86], [292, 62], [318, 100], [232, 122]].forEach(([x, y], i) => s.push({ x, y, m: i === 2 ? 2 : 4 }));
  [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [0, 5]].forEach(([a, b]) => l.push({ a: g0 + a, b: g0 + b, f: true }));
  l.push({ a: g0 + 5, b: m, f: true });
  return { stars: s, links: l, label: 'two keys meeting; a graph of symbols', greek: [m, 0, 13] };
}

function csc(): Chart {
  const s: Star[] = []; const l: Link[] = [];
  // answer: one line of words ending in a citation
  for (let i = 0; i < 4; i++) s.push({ x: 40 + i * 30, y: 186, m: i === 3 ? 1 : 3 });
  l.push(...chain(0, 3));
  const ans = 3;
  const srcY = [62, 124, 186, 248, 310];
  const cited = [0, 2, 3];
  srcY.forEach((y, k) => {
    const o = s.length; const n = 3 + (k % 2);
    for (let i = 0; i < n; i++) s.push({ x: 318 + i * 34, y: y + (i % 2 ? 4 : -2), m: cited.includes(k) && i === 0 ? 2 : 4 });
    l.push(...chain(o, o + n - 1, !cited.includes(k)));
    if (cited.includes(k)) l.push({ a: ans, b: o });
  });
  return { stars: s, links: l, label: 'an answer threaded back to its sources', greek: [3, 4, 11] };
}

function autobrowse(): Chart {
  const boxes = [{ x: 30, y: 64, w: 128, h: 168 }, { x: 176, y: 116, w: 128, h: 168 }, { x: 322, y: 64, w: 128, h: 168 }];
  const pts: [number, number, Star['m']][] = [[62, 98, 2], [128, 140, 3], [74, 196, 3], [210, 156, 3], [276, 196, 2], [232, 252, 3], [350, 104, 3], [420, 150, 3], [372, 206, 1]];
  const s = pts.map(([x, y, m]) => ({ x, y, m }));
  const l = chain(0, s.length - 1);
  // compiled steps: a short row under the last frame
  const o = s.length;
  for (let i = 0; i < 4; i++) s.push({ x: 336 + i * 30, y: 316, m: 4 });
  l.push({ a: 8, b: o, f: true }, ...chain(o, o + 3));
  return { stars: s, links: l, boxes, label: 'recorded clicks across three pages', greek: [8, 0, 4] };
}

function ffg(): Chart {
  const r = rng(11); const s: Star[] = []; const l: Link[] = [];
  const cols = 7, rows = 4, x0 = 58, y0 = 78, dx = 61, dy = 66;
  const filled: number[][] = [];
  for (let y = 0; y < rows; y++) {
    filled.push([]);
    for (let x = 0; x < cols; x++) {
      const on = r() < 0.5 + 0.12 * Math.sin(x + y * 2);
      s.push({ x: x0 + x * dx, y: y0 + y * dy, m: on ? (r() > 0.85 ? 1 : 2) : 4 });
      if (on) filled[y].push(s.length - 1);
    }
  }
  filled.forEach((row) => row.slice(1).forEach((b, k) => l.push({ a: row[k], b })));
  const g = Array.from({ length: cols + 1 }, (_, i) => `M${r1(x0 - dx / 2 + i * dx)} ${y0 - dy / 2}V${y0 - dy / 2 + rows * dy}`).join('');
  const greek = s.map((p, i) => ({ p, i })).filter((o) => o.p.m === 1).map((o) => o.i).slice(0, 3);
  return { stars: s, links: l, guides: [g], label: 'shifts filling a week', greek };
}

function kan(): Chart {
  const s: Star[] = []; const l: Link[] = [];
  // cubic B-spline bases over 7 knots, sampled
  const knots = [0, 1, 2, 3, 4, 5, 6, 7];
  const B = (i: number, k: number, t: number): number => {
    if (k === 0) return t >= knots[i] && t < knots[i + 1] ? 1 : 0;
    const a = (t - knots[i]) / (knots[i + k] - knots[i]); const b = (knots[i + k + 1] - t) / (knots[i + k + 1] - knots[i + 1]);
    return a * B(i, k - 1, t) + b * B(i + 1, k - 1, t);
  };
  const X = (t: number) => 40 + (t / 7) * 400, Y = (v: number) => 296 - v * 300;
  const amp = [0.9, 0.62, 1.0, 0.75];
  for (let b = 0; b < 4; b++) {
    const o = s.length;
    for (let j = 0; j <= 8; j++) { const t = b + (j / 8) * 4 - 1e-6; const v = B(b, 3, t) * amp[b]; s.push({ x: X(t), y: Y(v), m: j === 4 ? (b === 2 ? 1 : 2) : j % 2 ? 4 : 3 }); }
    l.push(...chain(o, o + 8, b % 2 === 1));
  }
  const g = `M40 296H440` + knots.map((k) => `M${r1(X(k))} 296V304`).join('');
  return { stars: s, links: l, guides: [g], label: 'B-spline bases on a knot grid', greek: [22, 4, 31] };
}

function stitch(): Chart {
  const s: Star[] = []; const l: Link[] = [];
  const tracks = [[[40, 150], [176, 296], [330, 440]], [[70, 210], [240, 380]], [[40, 120], [150, 270], [300, 410]]];
  tracks.forEach((clips, t) => {
    const y = 128 + t * 64;
    clips.forEach(([a, b]) => {
      const o = s.length; const n = Math.max(2, Math.round((b - a) / 38));
      for (let i = 0; i <= n; i++) s.push({ x: a + ((b - a) * i) / n, y, m: i === 0 ? 2 : 3 });
      l.push(...chain(o, o + n));
    });
  });
  const ph = s.length; s.push({ x: 318, y: 70, m: 1 });
  const g = `M318 82V320`;
  return { stars: s, links: l, guides: [g, `M28 96H452M28 320H452`], label: 'clips on a timeline, one playhead', greek: [ph, 0, 10] };
}

function hiya(): Chart {
  const s: Star[] = []; const l: Link[] = [];
  const N = 44;
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1); const x = 36 + u * 408;
    const y = 200 + Math.sin(u * Math.PI * 2 * 3.2 + 2.6 * Math.sin(u * Math.PI * 2 * 1.1)) * 70;
    s.push({ x, y, m: Math.abs(y - 200) > 64 ? 2 : 3 });
  }
  s[21].m = 1;
  l.push(...chain(0, N - 1));
  // modulator, faint guide above
  const g = Array.from({ length: 41 }, (_, i) => { const u = i / 40; return `${i ? 'L' : 'M'}${r1(36 + u * 408)} ${r1(70 + Math.sin(u * Math.PI * 2 * 1.1) * 22)}`; }).join('');
  return { stars: s, links: l, guides: [g], label: 'a carrier bent by a modulator', greek: [21, 7, 36] };
}

function batch(): Chart {
  const s: Star[] = []; const l: Link[] = [];
  const add = (x: number, y: number, m: Star['m'] = 3) => (s.push({ x, y, m }), s.length - 1);
  const a = add(40, 190, 2), b = add(86, 184), base = add(132, 180, 1);
  l.push({ a, b }, { a: b, b: base });
  // fork: two variants
  const u = [add(176, 124), add(226, 104), add(276, 116)];
  const d = [add(176, 236), add(226, 262), add(276, 246)];
  l.push({ a: base, b: u[0] }, ...chain(u[0], u[2]), { a: base, b: d[0] }, ...chain(d[0], d[2]));
  const m = add(318, 180, 1);
  l.push({ a: u[2], b: m }, { a: d[2], b: m }, { a: base, b: m, f: true });
  const e = add(366, 176), f = add(414, 170, 2);
  l.push({ a: m, b: e }, { a: e, b: f });
  // a fork that stays a fork
  const k1 = add(392, 104, 4), k2 = add(436, 82, 4);
  l.push({ a: e, b: k1 }, { a: k1, b: k2 });
  return { stars: s, links: l, label: 'a fork folded back by a three-way merge', greek: [m, base, f] };
}

function volley(): Chart {
  const s: Star[] = []; const l: Link[] = [];
  const N = 26; const plays = [[4, 7], [12, 15], [19, 22]];
  const x = (i: number) => 32 + (i / (N - 1)) * 416;
  for (let i = 0; i < N; i++) s.push({ x: x(i), y: 262, m: 4 });
  l.push(...chain(0, N - 1, true));
  const g: string[] = [];
  plays.forEach(([a, b], k) => {
    const o = s.length;
    for (let i = a; i <= b; i++) s.push({ x: x(i), y: 126 + (k === 1 ? -14 : 0), m: i === a ? 1 : 2 });
    l.push(...chain(o, o + b - a));
    g.push(`M${r1(x(a))} 250V${140 + (k === 1 ? -14 : 0)}M${r1(x(b))} 250V${140 + (k === 1 ? -14 : 0)}`);
  });
  return { stars: s, links: l, guides: g, label: 'a long match, its plays cut out', greek: [N, N + 4, N + 8] };
}

export const CHARTS: Record<string, () => Chart> = {
  autobrowse, 'food-for-good': ffg, backtrack, 'solana-sdk': solana, csc, tract, 'swarm-rag': swarm, 'kan-cppn': kan, stitch, hiya, batch, volleyclip: volley,
};
export const VIEW = { w: W, h: H };

// link endpoints, trimmed so lines stop short of the stars (atlas style)
export const CORE = [0, 2.7, 1.9, 1.35, 0.95];
export function trim(p: Star, q: Star) {
  const dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1;
  const ga = Math.min(CORE[p.m] + 4.5, L * 0.3), gb = Math.min(CORE[q.m] + 4.5, L * 0.3);
  if (L < 6) return null;
  return `M${r1(p.x + (dx / L) * ga)} ${r1(p.y + (dy / L) * ga)}L${r1(q.x - (dx / L) * gb)} ${r1(q.y - (dy / L) * gb)}`;
}
