// Food For Good: shifts fill a week grid by weighted score; per-volunteer load evens out (Gini falls)
import { GeoSim, rng, clamp, ease } from '../sim';
import type { Draw2D } from '../draw2d';
import { P, fade, mix, a } from '../palette';

const COLS = 7, ROWS = 6, GX = 18, GY = 34, CW = 30, CH = 26, VOL = 8;
const STEP = .32;

export class Ffg extends GeoSim {
  r = rng(4); cells: { v: number; t: number }[] = []; load: number[] = []; avail: number[][] = [];
  order: number[] = []; k = 0; acc = 0; hold = 0; cand: number[] = [];
  shown: number[] = new Array(VOL).fill(0);
  constructor() { super(); this.reset(); }
  reset() {
    this.cells = Array.from({ length: COLS * ROWS }, () => ({ v: -1, t: 0 }));
    this.load = new Array(VOL).fill(0);
    this.avail = Array.from({ length: VOL }, () => Array.from({ length: COLS * ROWS }, () => this.r()));
    // fill by day, shift
    this.order = []; for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) this.order.push(r * COLS + c);
    this.k = 0; this.hold = 0;
  }
  score(v: number, cell: number) { return this.avail[v][cell] * 1.2 - this.load[v] * .45; }
  step(dt: number) {
    this.t += dt;
    for (let i = 0; i < VOL; i++) this.shown[i] += (this.load[i] - this.shown[i]) * clamp(dt * 8);
    if (this.k >= this.order.length) { this.hold += dt; if (this.hold > 2.6) this.reset(); return; }
    this.acc += dt;
    const cell = this.order[this.k];
    if (!this.cand.length) {
      const s = [...Array(VOL).keys()].sort((p, q) => this.score(q, cell) - this.score(p, cell));
      this.cand = s.slice(0, 3);
    }
    if (this.acc >= STEP) {
      this.acc = 0; const v = this.cand[0];
      this.cells[cell] = { v, t: this.t }; this.load[v]++; this.k++; this.cand = [];
    }
  }
  gini() {
    const x = [...this.load].sort((p, q) => p - q), n = x.length, s = x.reduce((p, q) => p + q, 0);
    if (!s) return 0; let g = 0; x.forEach((v, i) => (g += (2 * (i + 1) - n - 1) * v)); return g / (n * s);
  }
  draw(d: Draw2D) {
    const out = clamp((this.hold - 2) / .6);
    // day ticks
    for (let c = 0; c < COLS; c++) d.rect(GX + c * CW + 2, GY - 12, c >= 5 ? 6 : 10, 3, c >= 5 ? P.faint : P.dim);
    for (let r = 0; r < ROWS; r++) d.rect(GX - 10, GY + r * CH + CH / 2 - 1, 5, 2, P.faint);
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
      const i = r * COLS + c, x = GX + c * CW, y = GY + r * CH, cell = this.cells[i];
      d.box(x, y, CW - 2, CH - 2, 1, P.hair);
      if (cell.v < 0) continue;
      const g = ease(clamp((this.t - cell.t) / .25)) * (1 - out);
      const tone = mix(P.faint, P.mid, cell.v / (VOL - 1));
      d.rect(x + 2, y + 2, (CW - 6) * g, CH - 6, fade(tone, .55));
      d.rect(x + 5, y + 6, (8 + (cell.v * 5) % 12) * g, 2, fade(P.ink, g));
      d.rect(x + 5, y + 12, 6 * g, 2, fade(P.dim, g));
      const flash = 1 - clamp((this.t - cell.t) / .5);
      if (flash > 0) d.box(x, y, CW - 2, CH - 2, 1, a(P.red, flash));
    }
    // candidates scoring the open cell
    if (this.cand.length && this.k < this.order.length) {
      const i = this.order[this.k], c = i % COLS, r = Math.floor(i / COLS), x = GX + c * CW, y = GY + r * CH;
      d.box(x, y, CW - 2, CH - 2, 1, P.red);
      const p = clamp(this.acc / STEP);
      this.cand.forEach((v, j) => {
        const s = clamp(this.score(v, i) * .5 + .5);
        d.rect(x + 3, y + 4 + j * 6, (CW - 8) * s * ease(p * 1.6), 3, j === 0 ? P.red : P.dim);
      });
    }
    // load per volunteer
    const bx = 254, by = 34, bw = 110, bh = 13;
    const max = Math.max(6, ...this.shown);
    d.rect(bx - 8, 22, 1, 200, P.hair);
    for (let v = 0; v < VOL; v++) {
      const y = by + v * (bh + 5);
      d.rect(bx, y + 4, 8, 3, mix(P.faint, P.mid, v / (VOL - 1)));
      d.rect(bx + 14, y + 5, bw - 14, 1, P.hair);
      d.rect(bx + 14, y + 3, (bw - 14) * this.shown[v] / max * (1 - out), 5, P.ink);
    }
    // gini meter: red marker heads to 0 as load evens out
    const gy = 206, g = this.gini() * (1 - out);
    d.rect(bx, gy, bw, 1, P.faint);
    for (let i = 0; i <= 4; i++) d.rect(bx + i * bw / 4, gy - 3, 1, 3, P.faint);
    const gx = bx + clamp(g / .5) * bw;
    d.tri(gx - 3, gy + 7, gx + 3, gy + 7, gx, gy + 2, P.red);
  }
}
