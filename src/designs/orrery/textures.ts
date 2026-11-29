// surfaces: one 2D painter per motif, drawn on an equirect canvas (u wraps)
import { PAL } from './data';

const W = 512, H = 256;
type Ctx = CanvasRenderingContext2D;

// seeded rng, so every load paints the same moon
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const hex = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mix = (a: string, b: string, t: number) => {
  const x = hex(a), y = hex(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
};

function canvas(base: string) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  x.fillStyle = base; x.fillRect(0, 0, W, H);
  // faint latitude shading, so poles read calmer than the band
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(70,60,94,.08)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.lineCap = 'round'; x.lineJoin = 'round';
  return { c, x };
}
// draw at -W, 0, +W so marks cross the seam cleanly
const wrap = (x: Ctx, f: () => void) => { for (const dx of [-W, 0, W]) { x.save(); x.translate(dx, 0); f(); x.restore(); } };
const rr = (x: Ctx, a: number, b: number, w: number, h: number, r: number) => { x.beginPath(); x.roundRect(a, b, w, h, r); };

const ink = (a: number) => `rgba(70,60,94,${a})`;
const white = (a: number) => `rgba(255,253,248,${a})`;

const P: Record<string, (base: string) => HTMLCanvasElement> = {
  // page frames joined by a replayed dashed cursor path
  autobrowse(base) {
    const { c, x } = canvas(base); const r = rng(11);
    const frames: [number, number][] = [];
    for (let i = 0; i < 6; i++) frames.push([i * 85 + 10 + r() * 20, 70 + r() * 90]);
    wrap(x, () => {
      frames.forEach(([a, b]) => {
        rr(x, a, b, 54, 40, 4); x.fillStyle = white(0.55); x.fill();
        x.lineWidth = 1.5; x.strokeStyle = ink(0.35); x.stroke();
        x.fillStyle = mix(base, PAL.ink, 0.25); x.fillRect(a + 1, b + 1, 52, 7);
        x.fillStyle = ink(0.2); x.fillRect(a + 6, b + 14, 30, 3); x.fillRect(a + 6, b + 21, 22, 3); x.fillRect(a + 6, b + 28, 38, 3);
      });
      x.setLineDash([5, 6]); x.lineWidth = 2; x.strokeStyle = mix(PAL.rose, PAL.ink, 0.35);
      x.beginPath();
      frames.forEach(([a, b], i) => { const px = a + 40, py = b + 30; i ? x.lineTo(px, py) : x.moveTo(px, py); });
      x.lineTo(frames[0][0] + 40 + W, frames[0][1] + 30); x.stroke(); x.setLineDash([]);
      frames.forEach(([a, b]) => { x.beginPath(); x.arc(a + 40, b + 30, 5, 0, 7); x.strokeStyle = mix(PAL.rose, PAL.ink, 0.35); x.lineWidth = 2; x.stroke(); });
    });
    return c;
  },
  // a week grid filling by weighted scores
  'food-for-good'(base) {
    const { c, x } = canvas(base); const r = rng(5);
    const cols = 28, rows = 6, cw = W / cols, ch = 18, top = H / 2 - (rows * ch) / 2;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const s = r() * 0.6 + 0.4 * Math.sin((i / cols) * Math.PI * 4 + j) ** 2;
      rr(x, i * cw + 2, top + j * ch + 2, cw - 4, ch - 4, 3);
      if (s > 0.42) { x.fillStyle = s > 0.75 ? mix(PAL.peach, PAL.ink, 0.12) : mix(base, PAL.ink, 0.16); x.fill(); }
      else { x.strokeStyle = ink(0.22); x.lineWidth = 1; x.stroke(); }
    }
    x.fillStyle = ink(0.28); for (let i = 0; i <= cols; i += 4) x.fillRect(i * cw - 0.5, top - 10, 1, rows * ch + 20);
    return c;
  },
  // ring buffer of waveform; the last stretch lifted out in rose
  backtrack(base) {
    const { c, x } = canvas(base); const r = rng(3);
    const n = 128, bw = W / n;
    for (let i = 0; i < n; i++) {
      const a = (0.25 + 0.75 * Math.abs(Math.sin(i * 0.37) * Math.sin(i * 0.11 + 1))) * (0.6 + r() * 0.4);
      const h = a * 70, last = i > n - 22;
      x.fillStyle = last ? mix(PAL.rose, PAL.ink, 0.2) : mix(base, PAL.ink, 0.28);
      rr(x, i * bw + 1, H / 2 - h / 2 - (last ? 10 : 0), bw - 2, h, 1.5); x.fill();
    }
    return c;
  },
  // a code graph of symbols (used on both keys)
  'solana-sdk'(base) {
    const { c, x } = canvas(base); const r = rng(17);
    const pts = Array.from({ length: 34 }, () => [r() * W, 40 + r() * (H - 80)]);
    wrap(x, () => {
      x.strokeStyle = ink(0.28); x.lineWidth = 1.2;
      pts.forEach((p, i) => pts.slice(i + 1).forEach((q) => { if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 70) { x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke(); } }));
      pts.forEach((p, i) => { x.beginPath(); x.arc(p[0], p[1], i % 5 ? 3.5 : 6, 0, 7); x.fillStyle = i % 5 ? ink(0.45) : white(0.9); x.fill(); });
    });
    return c;
  },
  // paragraphs; threads run from one answer back to sources
  csc(base) {
    const { c, x } = canvas(base); const r = rng(29);
    const src: [number, number][] = [];
    for (let b = 0; b < 8; b++) {
      const a = b * 64 + 8, y0 = b % 2 ? 50 : 140;
      for (let l = 0; l < 6; l++) { x.fillStyle = ink(0.2); rr(x, a, y0 + l * 9, 34 + r() * 14, 4, 2); x.fill(); }
      src.push([a + 20, y0 + 22]);
    }
    const ax = 300, ay = 118;
    wrap(x, () => {
      x.lineWidth = 1.6;
      src.forEach(([a, b], i) => {
        x.strokeStyle = i % 3 === 0 ? mix(PAL.rose, PAL.ink, 0.3) : ink(0.3);
        x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo((ax + a) / 2, ay - 70 + (i % 2) * 140, a, b); x.stroke();
      });
      x.beginPath(); x.arc(ax, ay, 12, 0, 7); x.fillStyle = white(0.95); x.fill(); x.lineWidth = 2; x.strokeStyle = ink(0.4); x.stroke();
    });
    return c;
  },
  // commit DAG branching and merging
  tract(base) {
    const { c, x } = canvas(base);
    const lane = (y: number, off: number) => {
      x.lineWidth = 3; x.strokeStyle = ink(0.35);
      x.beginPath(); x.moveTo(-10, y); x.lineTo(W + 10, y); x.stroke();
      for (let k = 0; k < 4; k++) {
        const a = off + k * 128, b = a + 70;
        x.strokeStyle = mix(PAL.butter, PAL.ink, 0.35); x.lineWidth = 2.5;
        x.beginPath(); x.moveTo(a, y); x.bezierCurveTo(a + 18, y, a + 14, y - 26, a + 32, y - 26); x.lineTo(b - 30, y - 26);
        x.bezierCurveTo(b - 12, y - 26, b - 16, y, b, y); x.stroke();
        for (let d = a + 32; d < b - 28; d += 14) { x.beginPath(); x.arc(d, y - 26, 3.5, 0, 7); x.fillStyle = white(0.95); x.fill(); x.stroke(); }
      }
      for (let d = off % 20; d < W; d += 20) { x.beginPath(); x.arc(d, y, 4, 0, 7); x.fillStyle = white(0.95); x.fill(); x.lineWidth = 2; x.strokeStyle = ink(0.4); x.stroke(); }
    };
    wrap(x, () => { lane(100, 10); lane(176, 70); });
    return c;
  },
  // pheromone trails across a graph
  'swarm-rag'(base) {
    const { c, x } = canvas(base); const r = rng(41);
    const pts = Array.from({ length: 46 }, () => [r() * W, 30 + r() * (H - 60)]);
    wrap(x, () => {
      pts.forEach((p, i) => pts.slice(i + 1).forEach((q, j) => {
        const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d > 62) return;
        const strong = (i + j) % 4 === 0;
        x.strokeStyle = strong ? mix(PAL.butter, PAL.ink, 0.3) : ink(0.2); x.lineWidth = strong ? 3 : 1;
        x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke();
      }));
      pts.forEach((p) => { x.beginPath(); x.arc(p[0], p[1], 3, 0, 7); x.fillStyle = ink(0.5); x.fill(); });
    });
    return c;
  },
  // a CPPN image: smooth colour fields from (x, y, r), sampled on the sphere so there is no seam
  'kan-cppn'() {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d')!; const d = x.createImageData(W, H);
    const cols = [PAL.rose, PAL.butter, PAL.mint, PAL.powder, PAL.peach].map(hex);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const lo = (i / W) * Math.PI * 2, la = (j / H) * Math.PI;
      const px = Math.sin(la) * Math.cos(lo), py = Math.cos(la), pz = Math.sin(la) * Math.sin(lo);
      const rr2 = Math.sqrt(px * px + pz * pz);
      let v = Math.sin(px * 3.1 + Math.cos(py * 2.4) * 1.7) + Math.cos(pz * 2.7 - rr2 * 3) * 0.8 + Math.sin(py * 4 + px * 2) * 0.5;
      v = (v + 2.3) / 4.6 * 4; const k = Math.max(0, Math.min(3.999, v)), a = Math.floor(k), t = k - a;
      const s = t * t * (3 - 2 * t), o = (j * W + i) * 4;
      for (let ch = 0; ch < 3; ch++) d.data[o + ch] = cols[a][ch] + (cols[a + 1][ch] - cols[a][ch]) * s;
      d.data[o + 3] = 255;
    }
    x.putImageData(d, 0, 0);
    return c;
  },
  // timeline tracks with clips and a playhead
  stitch(base) {
    const { c, x } = canvas(base); const r = rng(7);
    const tints = [PAL.rose, PAL.butter, PAL.mint, PAL.peach, PAL.cream];
    for (let tr = 0; tr < 4; tr++) {
      const y = 64 + tr * 34; let a = r() * 30;
      x.fillStyle = ink(0.1); x.fillRect(0, y - 3, W, 28);
      while (a < W - 20) {
        const w = 30 + r() * 70;
        rr(x, a, y, Math.min(w, W - a - 4), 22, 4); x.fillStyle = mix(tints[Math.floor(r() * 5)], PAL.ink, 0.06); x.fill();
        x.strokeStyle = ink(0.3); x.lineWidth = 1; x.stroke(); a += w + 6 + r() * 14;
      }
    }
    x.fillStyle = mix(PAL.rose, PAL.ink, 0.4); x.fillRect(318, 48, 3, 160);
    return c;
  },
  // FM: carrier bent by a modulator, stacked
  hiya(base) {
    const { c, x } = canvas(base);
    for (let k = 0; k < 9; k++) {
      const y0 = 40 + k * 22, I = 0.6 + k * 0.35;
      x.strokeStyle = k % 3 === 1 ? mix(PAL.powder, PAL.ink, 0.35) : ink(0.3); x.lineWidth = k % 3 === 1 ? 2.4 : 1.4;
      x.beginPath();
      for (let i = 0; i <= W; i += 2) {
        const t = (i / W) * Math.PI * 2;
        const y = y0 + Math.sin(t * 8 + I * Math.sin(t * 2)) * 7;
        i ? x.lineTo(i, y) : x.moveTo(i, y);
      }
      x.stroke();
    }
    return c;
  },
  // version chains forking and folding back
  batch(base) {
    const { c, x } = canvas(base);
    wrap(x, () => {
      for (let row = 0; row < 3; row++) {
        const y = 70 + row * 58, off = row * 40;
        x.strokeStyle = ink(0.35); x.lineWidth = 2.5;
        x.beginPath(); x.moveTo(-10, y); x.lineTo(W + 10, y); x.stroke();
        for (let k = 0; k < 3; k++) {
          const a = off + k * 170 + 20;
          x.strokeStyle = mix(PAL.mint, PAL.ink, 0.35);
          x.beginPath(); x.moveTo(a, y); x.quadraticCurveTo(a + 30, y + 26, a + 60, y + 22); x.quadraticCurveTo(a + 90, y + 20, a + 110, y); x.stroke();
          [a + 44, a + 72].forEach((d) => { x.beginPath(); x.arc(d, y + 22, 4, 0, 7); x.fillStyle = mix(PAL.mint, '#ffffff', 0.4); x.fill(); x.stroke(); });
        }
        for (let d = off % 26; d < W; d += 26) { x.beginPath(); x.arc(d, y, 4.5, 0, 7); x.fillStyle = white(0.95); x.fill(); x.lineWidth = 2; x.strokeStyle = ink(0.4); x.stroke(); }
      }
    });
    return c;
  },
  // a long film strip; matching plays cut out
  volleyclip(base) {
    const { c, x } = canvas(base);
    const y = 78, h = 100;
    x.fillStyle = mix(base, PAL.ink, 0.42); x.fillRect(0, y, W, h);
    for (let i = 0; i < W; i += 16) { x.fillStyle = white(0.7); rr(x, i + 4, y + 6, 8, 8, 2); x.fill(); rr(x, i + 4, y + h - 14, 8, 8, 2); x.fill(); }
    for (let f = 0; f < 10; f++) {
      const a = f * 51.2 + 3, hit = f === 2 || f === 6 || f === 7;
      rr(x, a, y + 20, 45, h - 40, 3);
      x.fillStyle = hit ? mix(PAL.butter, '#ffffff', 0.2) : mix(base, '#ffffff', 0.25); x.fill();
      if (hit) { x.lineWidth = 2.5; x.strokeStyle = mix(PAL.rose, PAL.ink, 0.25); x.stroke(); }
      x.beginPath(); x.arc(a + 22, y + 50, 5, 0, 7); x.fillStyle = ink(hit ? 0.55 : 0.2); x.fill();
    }
    return c;
  },
};

export const paint = (id: string, base: string) => P[id](base);

// soft round glow for the star and sprites
export function glowCanvas(inner: string, outer: string) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d')!; const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(0.35, outer); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return c;
}
