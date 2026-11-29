// cut-paper toolkit: scissor-wobble outlines, layered fills with baked drop shadows, one grain tile
export type P = [number, number];

export const C = {
  ink: '#2b2840', ink2: '#4c4766',
  coral: '#f3a796', coralD: '#e08671', butter: '#f6d98c', butterL: '#fbebc0',
  mint: '#a7dcbf', mintD: '#7cc4a1', mintL: '#cdeedb',
  sky: '#a9cdef', skyD: '#82b2e0', lilac: '#cbb9ea', lilacD: '#a893d6',
  cream: '#fdf6e8', bark: '#c98a74',
};
const SHADOW = 'rgba(58,42,104,0.30)';

export function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e6) / 1e6; };
}

// resample + wobble: low-freq sines (hand cut) + tiny jitter (fibres)
export function rough(pts: P[], amp: number, seed: number, closed = true, step = 4): P[] {
  const r = rng(seed), out: P[] = [];
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  const n = pts.length, segs = closed ? n : n - 1;
  let s = 0;
  for (let i = 0; i < segs; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L, ny = dx / L, k = Math.max(1, Math.round(L / step));
    for (let j = 0; j < k; j++) {
      const t = j / k; s += L / k;
      const w = amp * (0.55 * Math.sin(s * 0.06 + ph[0]) + 0.3 * Math.sin(s * 0.17 + ph[1]) + 0.15 * Math.sin(s * 0.41 + ph[2]) + 0.3 * (r() - 0.5));
      out.push([a[0] + dx * t + nx * w, a[1] + dy * t + ny * w]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

export const circle = (cx: number, cy: number, r: number, n = Math.max(20, Math.round(r * 1.2))): P[] =>
  Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as P; });
export const ellipse = (cx: number, cy: number, rx: number, ry: number, rot = 0, n = 48): P[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)] as P;
  });
// lobed blob: canopy, cloud
export const blob = (cx: number, cy: number, r: number, lobes: number, depth: number, seed: number, n = 64): P[] => {
  const ph = rng(seed)() * 6.28;
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, rr = r * (1 + depth * Math.abs(Math.sin(a * lobes / 2 + ph)) - depth * 0.5);
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as P;
  });
};
export const rect = (x: number, y: number, w: number, h: number): P[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
export const roundRect = (x: number, y: number, w: number, h: number, r: number): P[] => {
  const out: P[] = [];
  const cs: [number, number, number][] = [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]];
  for (const [cx, cy, a0] of cs) for (let k = 0; k <= 4; k++) { const a = ((a0 + k * 22.5) * Math.PI) / 180; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return out;
};
export const star = (cx: number, cy: number, ro: number, ri: number, pts: number, rot = -Math.PI / 2): P[] =>
  Array.from({ length: pts * 2 }, (_, i) => { const r = i % 2 ? ri : ro, a = rot + (i * Math.PI) / pts; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as P; });
export const xf = (pts: P[], dx: number, dy: number, rot = 0, s = 1): P[] =>
  pts.map(([x, y]) => [dx + (x * Math.cos(rot) - y * Math.sin(rot)) * s, dy + (x * Math.sin(rot) + y * Math.cos(rot)) * s]);

const path = (pts: P[]) => {
  const p = new Path2D(); p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  p.closePath(); return p;
};

// one paper piece = one canvas; logical units, scale s px/unit, pad leaves room for shadow
export class Piece {
  readonly c: HTMLCanvasElement;
  readonly g: CanvasRenderingContext2D;
  seed = 1;
  constructor(readonly w: number, readonly h: number, readonly s: number, readonly pad = 12) {
    this.c = document.createElement('canvas');
    this.c.width = Math.ceil((w + pad * 2) * s); this.c.height = Math.ceil((h + pad * 2) * s);
    this.g = this.c.getContext('2d')!;
    this.g.setTransform(s, 0, 0, s, pad * s, pad * s);
    this.g.lineJoin = 'round';
  }
  private shadow(lift: number) {
    const g = this.g, s = this.s;
    g.shadowColor = SHADOW; g.shadowBlur = 4.5 * lift * s; g.shadowOffsetX = 1.6 * lift * s; g.shadowOffsetY = 2.4 * lift * s;
  }
  // fill a cut shape; lift = height above what is under it
  cut(pts: P[], color: string, lift = 1, amp = 0.6) {
    const p = path(amp > 0 ? rough(pts, amp, this.seed++) : pts), g = this.g;
    g.save(); if (lift > 0) this.shadow(lift); g.fillStyle = color; g.fill(p); g.restore();
    // cut edge catches light, top-left
    g.save(); g.clip(p); g.translate(0.7, 0.7); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; g.stroke(p); g.restore();
    return p;
  }
  // paper strip along a line
  strip(pts: P[], color: string, width: number, lift = 0.6, cap: CanvasLineCap = 'round') {
    const g = this.g, p = new Path2D(); p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
    g.save(); if (lift > 0) this.shadow(lift); g.strokeStyle = color; g.lineWidth = width; g.lineCap = cap; g.stroke(p); g.restore();
  }
  hole(pts: P[], amp = 0.5) {
    const g = this.g; g.save(); g.globalCompositeOperation = 'destination-out'; g.fill(path(amp > 0 ? rough(pts, amp, this.seed++) : pts)); g.restore();
  }
  clip(pts: P[], fn: () => void) { const g = this.g; g.save(); g.clip(path(pts)); fn(); g.restore(); }
  // draw another piece (already cut) as one lifted layer
  stamp(o: Piece, x: number, y: number, lift = 1) {
    const g = this.g; g.save(); this.shadow(lift);
    g.drawImage(o.c, x - o.pad, y - o.pad, o.w + o.pad * 2, o.h + o.pad * 2); g.restore();
  }
}

// paper grain tile: speckle + fibres, grey around 0.5
let grainC: HTMLCanvasElement | null = null;
export function grain() {
  if (grainC) return grainC;
  const N = 192, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d')!, d = g.createImageData(N, N), r = rng(7);
  for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (r() - 0.5) * 70; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  g.lineCap = 'round';
  for (let i = 0; i < 260; i++) {
    const x = r() * N, y = r() * N, a = r() * Math.PI, L = 3 + r() * 9;
    g.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.16)'; g.lineWidth = 0.6 + r() * 0.6;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * L * 0.5 + r() * 2, y + oy + Math.sin(a) * L * 0.5, x + ox + Math.cos(a) * L, y + oy + Math.sin(a) * L); g.stroke();
    }
  }
  return (grainC = c);
}
