// Tract: commit DAG of model context; branches fork, take commits, merge back (LLM-resolved merges in red)
import { GeoSim, SW, SH, rng, ease, clamp } from '../sim';
import type { Draw2D } from '../draw2d';
import { tmp } from '../draw2d';
import { P, fade, a } from '../palette';

interface Commit { col: number; lane: number; parents: number[]; merge: boolean; born: number }
const DX = 22, LANES = [0, -1, 1, -2, 2], LY = 38; // lane spacing px
const RATE = .62; // s per column

export class Tract extends GeoSim {
  commits: Commit[] = []; heads = new Map<number, number>(); // lane → commit idx
  r = rng(3); col = 0; acc = 0;
  constructor() {
    super();
    this.add(0, [], false);
    for (let i = 0; i < 40; i++) this.tick();
    for (const c of this.commits) c.born = -9;
  }
  add(lane: number, parents: number[], merge: boolean) {
    this.commits.push({ col: this.col, lane, parents, merge, born: this.t });
    this.heads.set(lane, this.commits.length - 1);
  }
  tick() {
    this.col++;
    const open = [...this.heads.keys()].filter(l => l !== 0);
    const free = LANES.filter(l => l !== 0 && !this.heads.has(l));
    const u = this.r();
    if (open.length && u < .3) { // merge a branch into main
      const l = open[Math.floor(this.r() * open.length)];
      this.add(0, [this.heads.get(0)!, this.heads.get(l)!], true); this.heads.delete(l);
      this.heads.set(0, this.commits.length - 1);
    } else if (free.length && u < .52 && open.length < 3) { // fork
      const l = free[Math.floor(this.r() * free.length)];
      this.add(l, [this.heads.get(0)!], false);
    } else if (open.length && u < .85) { // work on a branch
      const l = open[Math.floor(this.r() * open.length)];
      this.add(l, [this.heads.get(l)!], false);
    } else this.add(0, [this.heads.get(0)!], false);
    // trim old
    if (this.commits.length > 80) {
      const cut = 20; this.commits = this.commits.slice(cut);
      for (const c of this.commits) c.parents = c.parents.map(p => p - cut);
      for (const [l, i] of this.heads) this.heads.set(l, i - cut);
    }
  }
  step(dt: number) {
    this.t += dt; this.acc += dt;
    while (this.acc >= RATE) { this.acc -= RATE; this.tick(); }
  }
  draw(d: Draw2D) {
    const shift = this.col * DX + (this.acc / RATE) * DX - (SW - 56);
    const X = (c: number) => c * DX - shift, Y = (l: number) => SH / 2 + l * LY;
    // lane rails
    for (const l of LANES) d.rect(0, Y(l), SW, 1, P.hair);
    const pts = tmp(64);
    const curve = (x0: number, y0: number, x1: number, y1: number, w: number, c: [number, number, number, number]) => {
      if (Math.abs(y0 - y1) < .5) { d.line(x0, y0, x1, y1, w, c); return; }
      // ease-in-out bend over the last column
      const bx = Math.max(x0, x1 - DX); const n = 14;
      pts[0] = x0; pts[1] = y0;
      for (let i = 0; i < n; i++) { const t = i / (n - 1); pts[2 + i * 2] = bx + (x1 - bx) * t; pts[3 + i * 2] = y0 + (y1 - y0) * ease(t); }
      d.poly(pts, n + 1, w, c);
    };
    for (const c of this.commits) {
      const x1 = X(c.col), y1 = Y(c.lane); if (x1 < -DX * 2) continue;
      const g = clamp((this.t - c.born) / .35);
      for (const p of c.parents) {
        const pc = this.commits[p]; if (!pc) continue;
        const x0 = X(pc.col), y0 = Y(pc.lane);
        const isMergeIn = c.merge && pc.lane !== 0;
        const col = isMergeIn ? fade(P.red, .9) : pc.lane === 0 && c.lane === 0 ? P.mid : P.dim;
        const xe = x0 + (x1 - x0) * g, ye = y0 + (y1 - y0) * g;
        curve(x0, y0, g < 1 ? xe : x1, g < 1 ? ye : y1, isMergeIn ? 1.4 : 1.2, col);
      }
    }
    for (const c of this.commits) {
      const x = X(c.col), y = Y(c.lane); if (x < -10) continue;
      const g = ease(clamp((this.t - c.born) / .35 - .5));
      if (g <= 0) continue;
      if (c.merge) { d.ring(x, y, 5.5 * g, 1.2, P.red); d.disc(x, y, 2.2 * g, P.red); }
      else if (c.lane === 0) d.disc(x, y, 3.4 * g, P.ink);
      else { d.disc(x, y, 3.2 * g, P.bg); d.ring(x, y, 3.4 * g, 1.2, P.mid); }
    }
    // HEAD marker on main tip
    const h = this.commits[this.heads.get(0)!];
    if (h) { const x = X(h.col), y = Y(0); d.rect(x - .5, y - 16, 1, 8, P.ink); d.tri(x - 3, y - 20, x + 3, y - 20, x, y - 15, P.ink); }
    // left fade: content sliding out
    for (let i = 0; i < 24; i++) d.rect(i, 0, 1, SH, a(P.bg, 1 - i / 24));
  }
}
