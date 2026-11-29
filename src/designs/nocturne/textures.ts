// surfaces: one painter per motif on an equirect canvas (u wraps). crisp vector marks; the shader adds relief
import type { Look } from './data';

type Ctx = CanvasRenderingContext2D;
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const hex = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgba = (h: string, a: number) => `rgba(${hex(h).join(',')},${a})`;

interface P { x: Ctx; W: number; H: number; s: number; L: Look; r: () => number }

// draw f three times so marks wrap across the u seam
const wrap = (p: P, f: (dx: number) => void) => { f(0); f(-p.W); f(p.W); };
const band = (p: P, y0: number, y1: number) => [p.H * y0, p.H * y1] as const;
// k nearest by linear scan (no sort)
function knn(pts: [number, number][], k: number, sy = 1) {
  return pts.map(([ax, ay], i) => {
    const best: [number, number][] = [];
    for (let j = 0; j < pts.length; j++) {
      if (j === i) continue;
      const d = (pts[j][0] - ax) ** 2 + ((pts[j][1] - ay) * sy) ** 2;
      if (best.length < k || d < best[best.length - 1][1]) { best.push([j, d]); best.sort((a, b) => a[1] - b[1]); if (best.length > k) best.pop(); }
    }
    return best.map((b) => b[0]);
  });
}

function base(p: P) {
  const { x, W, H, L, r } = p;
  x.fillStyle = L.base; x.fillRect(0, 0, W, H);
  // broad latitude belts, very faint
  for (let i = 0; i < 26; i++) {
    const y = r() * H, h = (6 + r() * 40) * p.s;
    x.fillStyle = rgba(r() > 0.5 ? L.ink : '#ffffff', 0.025 + r() * 0.04);
    x.fillRect(0, y, W, h);
  }
  // fine latitude hairlines near the poles: survey marks
  x.strokeStyle = rgba(L.ink, 0.16); x.lineWidth = 1.2 * p.s;
  for (let k = 1; k < 6; k++) { for (const y of [H * k * 0.035, H * (1 - k * 0.035)]) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); } }
}

const P_: Record<string, (p: P) => void> = {
  'food-for-good'(p) {
    const { x, W, s, L, r } = p; const [y0, y1] = band(p, 0.3, 0.7);
    const cols = 56, rows = 9, cw = W / cols, rh = (y1 - y0) / rows;
    for (let c = 0; c < cols; c++) for (let k = 0; k < rows; k++) {
      const v = r(); const fill = v > 0.86 ? rgba(L.hi, 0.9) : rgba(L.ink, 0.06 + v * 0.42);
      x.fillStyle = fill; x.fillRect(c * cw + 3 * s, y0 + k * rh + 3 * s, cw - 6 * s, rh - 6 * s);
    }
    x.strokeStyle = rgba(L.ink, 0.5); x.lineWidth = 1.4 * s;
    for (let c = 0; c <= cols; c++) { x.lineWidth = (c % 7 ? 1.2 : 3) * s; x.beginPath(); x.moveTo(c * cw, y0 - (c % 7 ? 0 : 18 * s)); x.lineTo(c * cw, y1 + (c % 7 ? 0 : 18 * s)); x.stroke(); }
    x.lineWidth = 1.2 * s;
    for (let k = 0; k <= rows; k++) { x.beginPath(); x.moveTo(0, y0 + k * rh); x.lineTo(W, y0 + k * rh); x.stroke(); }
    // weekly fill level, a line above the grid
    x.strokeStyle = rgba(L.ink, 0.65); x.lineWidth = 2 * s; x.beginPath();
    for (let c = 0; c <= cols; c++) { const y = y0 - 40 * s - 30 * s * Math.abs(Math.sin(c * 0.7) * Math.cos(c * 0.23)); c ? x.lineTo(c * cw, y) : x.moveTo(0, y); }
    x.stroke();
  },
  csc(p) {
    const { x, W, s, L, r } = p; const [y0, y1] = band(p, 0.22, 0.78);
    const paras: [number, number][] = [];
    for (let i = 0; i < 34; i++) {
      const px = r() * W, py = y0 + r() * (y1 - y0 - 80 * s), n = 3 + Math.floor(r() * 5), w = (90 + r() * 80) * s;
      paras.push([px + w / 2, py + n * 7 * s]);
      x.fillStyle = rgba(L.ink, 0.42);
      wrap(p, (dx) => { for (let k = 0; k < n; k++) x.fillRect(px + dx, py + k * 14 * s, k === n - 1 ? w * (0.3 + r() * 0.5) : w, 4 * s); });
    }
    // the answer, with threads back to its sources
    const ax = W * 0.5, ay = (y0 + y1) / 2;
    x.fillStyle = rgba(L.hi, 0.95);
    for (let k = 0; k < 6; k++) x.fillRect(ax - 90 * s, ay - 40 * s + k * 15 * s, k === 5 ? 90 * s : 180 * s, 5 * s);
    x.lineWidth = 2 * s;
    paras.slice(0, 11).forEach(([px, py], i) => {
      let tx = px; if (Math.abs(tx - ax) > W / 2) tx += tx > ax ? -W : W;
      x.strokeStyle = rgba(i % 3 ? L.ink : L.hi, 0.85);
      x.beginPath(); x.moveTo(ax, ay); x.bezierCurveTo(ax + (tx - ax) * 0.3, ay - 120 * s, tx - (tx - ax) * 0.2, py - 80 * s, tx, py); x.stroke();
      x.beginPath(); x.arc(tx, py, 6 * s, 0, 6.283); x.stroke();
    });
  },
  'solana-sdk'(p) {
    const { x, W, H, s, L, r } = p;
    const nodes: [number, number][] = [];
    for (let i = 0; i < 260; i++) nodes.push([r() * W, H * (0.18 + r() * 0.64)]);
    x.lineWidth = 1.3 * s;
    const nn = knn(nodes, 3);
    nodes.forEach(([ax, ay], i) => {
      nn[i].forEach((j) => { const [bx, by] = nodes[j]; x.strokeStyle = rgba(L.ink, 0.38); x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); });
      x.fillStyle = rgba(i % 11 ? L.ink : L.hi, i % 11 ? 0.6 : 0.95);
      x.beginPath(); x.arc(ax, ay, (i % 11 ? 3.5 : 7) * s, 0, 6.283); x.fill();
    });
  },
  autobrowse(p) {
    const { x, W, s, L, r } = p; const [y0, y1] = band(p, 0.3, 0.68);
    const n = 9, fw = W / n, pts: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const fx = i * fw + 20 * s, fy = y0 + (i % 2) * 24 * s, w = fw - 40 * s, h = y1 - y0 - 30 * s;
      x.strokeStyle = rgba(L.ink, 0.7); x.lineWidth = 2 * s; x.strokeRect(fx, fy, w, h);
      x.beginPath(); x.moveTo(fx, fy + 22 * s); x.lineTo(fx + w, fy + 22 * s); x.stroke();
      x.fillStyle = rgba(L.ink, 0.5); for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(fx + (12 + k * 12) * s, fy + 11 * s, 3 * s, 0, 6.283); x.fill(); }
      x.fillStyle = rgba(L.ink, 0.3);
      for (let k = 0; k < 9; k++) x.fillRect(fx + 16 * s, fy + (44 + k * 22) * s, (w - 32 * s) * (0.35 + r() * 0.6), 5 * s);
      x.strokeStyle = rgba(L.ink, 0.6); x.strokeRect(fx + w * 0.55, fy + h - 60 * s, w * 0.35, 30 * s);
      pts.push([fx + w * (0.3 + r() * 0.4), fy + 40 * s + r() * (h - 80 * s)], [fx + w * 0.72, fy + h - 45 * s]);
    }
    x.strokeStyle = rgba(L.hi, 0.95); x.lineWidth = 2.4 * s; x.setLineDash([10 * s, 8 * s]);
    x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.lineTo(pts[0][0] + W, pts[0][1]); x.stroke(); x.setLineDash([]);
    pts.forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 9 * s, 0, 6.283); x.stroke(); x.fillStyle = rgba(L.hi, 1); x.beginPath(); x.arc(a, b, 3 * s, 0, 6.283); x.fill(); });
  },
  backtrack(p) {
    const { x, W, H, s, L } = p; const cy = H / 2;
    const n = 640, bw = W / n;
    for (let i = 0; i < n; i++) {
      const u = i / n, last = u > 11 / 12;
      const a = (0.25 + 0.75 * Math.abs(Math.sin(i * 0.071) * Math.sin(i * 0.013 + 1) + 0.3 * Math.sin(i * 0.53))) * H * 0.2;
      x.fillStyle = last ? rgba(L.hi, 0.95) : rgba(L.ink, 0.55);
      x.fillRect(i * bw + bw * 0.2, cy - a / 2, bw * 0.6, a);
    }
    x.strokeStyle = rgba(L.ink, 0.6); x.lineWidth = 1.4 * s;
    for (const y of [cy - H * 0.14, cy + H * 0.14]) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
    for (let m = 0; m < 60; m++) { const X = (m / 60) * W, t = m % 5 ? 8 : 22; x.beginPath(); x.moveTo(X, cy - H * 0.14); x.lineTo(X, cy - H * 0.14 - t * s); x.stroke(); }
    x.strokeStyle = rgba(L.hi, 1); x.lineWidth = 3 * s; x.beginPath(); x.moveTo(W * 11 / 12, cy - H * 0.17); x.lineTo(W * 11 / 12, cy + H * 0.17); x.stroke();
  },
  hiya(p) {
    const { x, W, H, s, L } = p;
    x.lineWidth = 1.6 * s;
    for (let k = 0; k < 34; k++) {
      const y0 = H * (0.16 + k * 0.02), I = 0.3 + 2.4 * Math.abs(Math.sin(k * 0.21)), A = H * 0.012;
      x.strokeStyle = rgba(k % 6 === 3 ? L.hi : L.ink, k % 6 === 3 ? 0.95 : 0.45);
      x.beginPath();
      for (let i = 0; i <= 1400; i++) { const u = i / 1400, y = y0 + A * Math.sin(6.283 * 12 * u + I * Math.sin(6.283 * 3 * u)); i ? x.lineTo(u * W, y) : x.moveTo(0, y); }
      x.stroke();
    }
  },
  batch(p) {
    const { x, W, H, s, L, r } = p;
    const lanes = [0.36, 0.44, 0.52, 0.6].map((v) => v * H);
    x.lineWidth = 3 * s;
    lanes.forEach((y, k) => { x.strokeStyle = rgba(L.ink, k === 1 ? 0.75 : 0.4); x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); });
    // forks that fold back
    for (let i = 0; i < 14; i++) {
      const a = r() * W, len = (120 + r() * 220) * s, from = lanes[1], to = lanes[r() > 0.5 ? 0 : 2 + Math.floor(r() * 2)];
      x.strokeStyle = rgba(i % 3 ? L.ink : L.hi, i % 3 ? 0.65 : 0.95); x.lineWidth = 2.4 * s;
      wrap(p, (dx) => {
        x.beginPath(); x.moveTo(a + dx, from); x.bezierCurveTo(a + dx + 40 * s, from, a + dx + 30 * s, to, a + dx + 70 * s, to);
        x.lineTo(a + dx + len - 70 * s, to); x.bezierCurveTo(a + dx + len - 30 * s, to, a + dx + len - 40 * s, from, a + dx + len, from); x.stroke();
      });
    }
    lanes.forEach((y, k) => {
      for (let i = 0; i < 70; i++) { const X = (i + r() * 0.5) * (W / 70); x.fillStyle = L.base; x.strokeStyle = rgba(L.ink, 0.8); x.lineWidth = 2 * s; x.beginPath(); x.arc(X, y, (k === 1 ? 6 : 4.5) * s, 0, 6.283); x.fill(); x.stroke(); }
    });
  },
  tract(p) {
    const { x, W, H, s, L, r } = p;
    const lanes = [0.3, 0.38, 0.46, 0.54, 0.62, 0.7].map((v) => v * H);
    const step = 34 * s; let lane = 2;
    const live = new Set([2]);
    for (let X = 0; X < W; X += step) {
      // branch or merge, 45 degree runs
      if (r() < 0.22) { const to = Math.max(0, Math.min(5, lane + (r() > 0.5 ? 1 : -1))); x.strokeStyle = rgba(L.ink, 0.7); x.lineWidth = 2.6 * s; x.beginPath(); x.moveTo(X, lanes[lane]); x.lineTo(X + step, lanes[to]); x.stroke(); live.add(to); }
      if (r() < 0.16 && live.size > 1) { const o = [...live].find((v) => v !== 2)!; x.strokeStyle = rgba(L.hi, 0.95); x.lineWidth = 2.6 * s; x.beginPath(); x.moveTo(X, lanes[o]); x.lineTo(X + step, lanes[2]); x.stroke(); live.delete(o); }
      live.forEach((k) => { x.strokeStyle = rgba(L.ink, k === 2 ? 0.8 : 0.5); x.lineWidth = (k === 2 ? 3.4 : 2.2) * s; x.beginPath(); x.moveTo(X, lanes[k]); x.lineTo(X + step, lanes[k]); x.stroke(); });
      live.forEach((k) => { if (r() < 0.55) { x.fillStyle = L.base; x.strokeStyle = rgba(L.ink, 0.9); x.lineWidth = 2 * s; x.beginPath(); x.arc(X, lanes[k], 6 * s, 0, 6.283); x.fill(); x.stroke(); } });
      lane = 2;
    }
  },
  volleyclip(p) {
    const { x, W, H, s, L, r } = p; const y0 = H * 0.4, y1 = H * 0.6;
    x.fillStyle = rgba(L.ink, 0.5); x.fillRect(0, y0, W, y1 - y0);
    const n = 48, fw = W / n;
    for (let i = 0; i < n; i++) {
      const cut = r() > 0.78;
      x.fillStyle = cut ? rgba(L.hi, 0.95) : L.base; x.fillRect(i * fw + 5 * s, y0 + 26 * s, fw - 10 * s, y1 - y0 - 52 * s);
      x.strokeStyle = rgba(L.ink, 0.55); x.lineWidth = 1.5 * s; // court lines in each frame
      x.beginPath(); x.moveTo(i * fw + 12 * s, y1 - 40 * s); x.lineTo(i * fw + fw - 12 * s, y1 - 40 * s); x.moveTo(i * fw + fw / 2, y1 - 40 * s); x.lineTo(i * fw + fw / 2, y0 + 50 * s); x.stroke();
      for (let k = 0; k < 4; k++) { x.fillStyle = L.base; x.fillRect(i * fw + (k + 0.3) * (fw / 4), y0 + 8 * s, fw / 8, 10 * s); x.fillRect(i * fw + (k + 0.3) * (fw / 4), y1 - 18 * s, fw / 8, 10 * s); }
      if (cut) { x.strokeStyle = rgba(L.hi, 1); x.lineWidth = 2.4 * s; x.beginPath(); x.moveTo(i * fw + 2 * s, y0 - 26 * s); x.lineTo(i * fw + 2 * s, y1 + 26 * s); x.moveTo(i * fw + fw - 2 * s, y0 - 26 * s); x.lineTo(i * fw + fw - 2 * s, y1 + 26 * s); x.stroke(); }
    }
  },
  'swarm-rag'(p) {
    const { x, W, H, s, L, r } = p;
    const nodes: [number, number][] = [];
    for (let i = 0; i < 1500; i++) { const v = r(); nodes.push([r() * W, H * (0.08 + 0.84 * (0.5 + (v - 0.5) * (0.6 + 0.4 * r())))]); }
    const nb = knn(nodes, 3, 1.4);
    x.strokeStyle = rgba(L.ink, 0.34); x.lineWidth = 0.9 * s;
    nb.forEach((js, i) => js.forEach((j) => { x.beginPath(); x.moveTo(nodes[i][0], nodes[i][1]); x.lineTo(nodes[j][0], nodes[j][1]); x.stroke(); }));
    // pheromone: a few walks laid in the highlight
    for (let t = 0; t < 18; t++) {
      let i = Math.floor(r() * nodes.length);
      x.strokeStyle = rgba(L.hi, 1 - t * 0.03); x.lineWidth = (3 - t * 0.08) * s; x.lineJoin = 'round'; x.beginPath(); x.moveTo(nodes[i][0], nodes[i][1]);
      const ang = r() * 6.283, ux = Math.cos(ang), uy = Math.sin(ang) * 0.5; // trails head one way, like a laid scent
      for (let k = 0; k < 60; k++) { const j = nb[i].reduce((bj, c) => { const sc = (nodes[c][0] - nodes[i][0]) * ux + (nodes[c][1] - nodes[i][1]) * uy + r() * 20 * s; return sc > bj[1] ? [c, sc] : bj; }, [nb[i][0], -1e9] as [number, number])[0]; if (Math.abs(nodes[j][0] - nodes[i][0]) > W / 2) { x.moveTo(nodes[j][0], nodes[j][1]); } else x.lineTo(nodes[j][0], nodes[j][1]); i = j; }
      x.stroke();
    }
    nodes.forEach(([a, b], i) => { x.fillStyle = rgba(L.ink, 0.75); x.beginPath(); x.arc(a, b, (i % 17 ? 1.5 : 3.2) * s, 0, 6.283); x.fill(); });
  },
  'kan-cppn'(p) {
    const { x, W, H } = p;
    const w = 1024, h = 512, img = x.createImageData(w, h), d = img.data;
    const pal = [hex('#2b2650'), hex('#9d8fe0'), hex('#f2b9a0'), hex('#f7eecb'), hex('#9fdcc4')];
    const f = (X: number, Y: number, Z: number) => {
      const r = Math.sqrt(X * X + Z * Z);
      const a = Math.sin(3.1 * X + 1.7 * Y) + Math.cos(2.3 * Z - 2.9 * Y * r);
      const b = Math.exp(-((X - 0.4) ** 2 + (Y - 0.2) ** 2) * 3) * 2.2 - Math.exp(-((Z + 0.5) ** 2 + (Y + 0.3) ** 2) * 4) * 1.6;
      return 1 / (1 + Math.exp(-(a * 0.9 + b + Math.sin(5 * r + 2 * Y))));
    };
    for (let j = 0; j < h; j++) {
      const lat = (0.5 - j / h) * Math.PI, cy = Math.sin(lat), cr = Math.cos(lat);
      for (let i = 0; i < w; i++) {
        const lon = (i / w) * 6.2832, X = cr * Math.cos(lon), Z = cr * Math.sin(lon);
        const v = f(X, cy, Z), t = v * (pal.length - 1), k = Math.min(pal.length - 2, Math.floor(t)), e = t - k;
        const c0 = pal[k], c1 = pal[k + 1];
        // contour hairlines every 1/12
        const q = Math.abs(((v * 12) % 1) - 0.5), line = q > 0.47 ? 0.55 : 1;
        const o = (j * w + i) * 4;
        d[o] = (c0[0] + (c1[0] - c0[0]) * e) * line; d[o + 1] = (c0[1] + (c1[1] - c0[1]) * e) * line; d[o + 2] = (c0[2] + (c1[2] - c0[2]) * e) * line; d[o + 3] = 255;
      }
    }
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.putImageData(img, 0, 0);
    x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, W, H);
  },
  stitch(p) {
    const { x, W, H, s, L, r } = p;
    const tracks = [0.38, 0.45, 0.52, 0.59].map((v) => v * H), th = H * 0.06;
    tracks.forEach((y, k) => {
      let X = r() * 40 * s;
      while (X < W) {
        const len = (60 + r() * 200) * s; const hi = r() > 0.8;
        x.fillStyle = hi ? rgba(L.hi, 0.95) : rgba(L.ink, 0.22 + k * 0.08); x.fillRect(X, y, len - 6 * s, th - 6 * s);
        x.strokeStyle = rgba(L.ink, 0.75); x.lineWidth = 1.6 * s; x.strokeRect(X, y, len - 6 * s, th - 6 * s);
        if (k < 2) for (let q = X + 20 * s; q < X + len - 20 * s; q += 26 * s) { x.beginPath(); x.moveTo(q, y + 6 * s); x.lineTo(q, y + th - 12 * s); x.stroke(); }
        X += len;
      }
    });
    x.strokeStyle = rgba(L.ink, 0.6); x.lineWidth = 1.2 * s;
    for (let m = 0; m < 120; m++) { const X = (m / 120) * W; x.beginPath(); x.moveTo(X, tracks[0] - 14 * s); x.lineTo(X, tracks[0] - (m % 10 ? 22 : 34) * s); x.stroke(); }
  },
};

export function paint(id: string, L: Look, W: number, seed: number) {
  const H = W / 2, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  const p: P = { x, W, H, s: W / 2048, L, r: rng(seed * 7919 + 13) };
  base(p);
  P_[id]?.(p);
  return c;
}

// soft radial glow for sprites
export function glowCanvas(stops: [number, string][], size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d')!, g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return c;
}
