// Swarm RAG: ant colony on a graph; pheromone finds the query→answer path
import { GeoSim, SW, SH, rng, clamp } from '../sim';
import type { Draw2D } from '../draw2d';
import { P, fade, mix, a } from '../palette';

interface Ant { at: number; to: number; s: number; path: number[]; back: boolean; len: number }

export class Swarm extends GeoSim {
  nx: number[] = []; ny: number[] = [];
  adj: number[][] = []; ea: number[] = []; eb: number[] = []; el: number[] = []; tau: number[] = []; edgeOf = new Map<number, number>();
  heat: number[] = [];
  src = 0; dst = 0; ants: Ant[] = []; r = rng(7); gen = 0; age = 0;
  constructor() { super(); this.build(11); }
  build(seed: number) {
    const r = (this.r = rng(seed));
    const nx: number[] = [], ny: number[] = [];
    // jittered grid → even spread
    const cols = 13, rows = 8, mx = 26, my = 22;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      if (r() < .16) continue;
      nx.push(mx + (i + .5 + (r() - .5) * .8) * (SW - 2 * mx) / cols);
      ny.push(my + (j + .5 + (r() - .5) * .8) * (SH - 2 * my) / rows);
    }
    const n = nx.length; this.nx = nx; this.ny = ny;
    this.adj = nx.map(() => []); this.ea = []; this.eb = []; this.el = []; this.tau = []; this.edgeOf.clear();
    const add = (i: number, j: number) => {
      const k = Math.min(i, j) * 1000 + Math.max(i, j); if (this.edgeOf.has(k)) return;
      this.edgeOf.set(k, this.ea.length); this.ea.push(i); this.eb.push(j);
      this.el.push(Math.hypot(nx[i] - nx[j], ny[i] - ny[j])); this.tau.push(.08);
      this.adj[i].push(j); this.adj[j].push(i);
    };
    for (let i = 0; i < n; i++) {
      const d = nx.map((x, j) => [Math.hypot(x - nx[i], ny[j] - ny[i]), j]).sort((p, q) => p[0] - q[0]);
      const k = 2 + (r() < .45 ? 1 : 0);
      for (let m = 1; m <= k; m++) add(i, d[m][1]);
    }
    // join components so every node is reachable
    const comp = () => { const c = new Array(n).fill(-1); let k = 0; for (let i = 0; i < n; i++) { if (c[i] >= 0) continue; const st = [i]; c[i] = k; while (st.length) { const u = st.pop()!; for (const v of this.adj[u]) if (c[v] < 0) { c[v] = k; st.push(v); } } k++; } return [c, k] as const; };
    for (let guard = 0; guard < 40; guard++) {
      const [c, k] = comp(); if (k <= 1) break;
      let best = 1e9, bi = 0, bj = 0;
      for (let i = 0; i < n; i++) if (c[i] === 0) for (let j = 0; j < n; j++) if (c[j] !== 0) { const dd = Math.hypot(nx[i] - nx[j], ny[i] - ny[j]); if (dd < best) { best = dd; bi = i; bj = j; } }
      add(bi, bj);
    }
    // query on the left edge, answer on the right
    let s = 0, t = 0;
    for (let i = 0; i < n; i++) {
      if (nx[i] - Math.abs(ny[i] - SH * .55) * .4 < nx[s] - Math.abs(ny[s] - SH * .55) * .4) s = i;
      if (nx[i] + Math.abs(ny[i] - SH * .4) * -.4 > nx[t] + Math.abs(ny[t] - SH * .4) * -.4) t = i;
    }
    this.src = s; this.dst = t; this.heat = nx.map(() => 0);
    this.ants = []; this.age = 0;
  }
  e(i: number, j: number) { return this.edgeOf.get(Math.min(i, j) * 1000 + Math.max(i, j))!; }
  pick(ant: Ant) {
    const i = ant.at, nb = this.adj[i]; let tot = 0; const w: number[] = [];
    const tx = this.nx[this.dst], ty = this.ny[this.dst];
    for (const j of nb) {
      const back = ant.path.length > 1 && ant.path[ant.path.length - 2] === j;
      const ex = this.nx[j] - this.nx[i], ey = this.ny[j] - this.ny[i], el = Math.hypot(ex, ey) || 1;
      const gx = tx - this.nx[i], gy = ty - this.ny[i], gl = Math.hypot(gx, gy) || 1;
      const eta = Math.exp(1.7 * (ex * gx + ey * gy) / (el * gl)); // lean toward the answer
      const v = Math.pow(this.tau[this.e(i, j)], 2) * eta * (back ? .04 : 1) * (ant.path.includes(j) ? .2 : 1);
      w.push(v); tot += v;
    }
    let u = this.r() * tot;
    for (let k = 0; k < nb.length; k++) { u -= w[k]; if (u <= 0) return nb[k]; }
    return nb[nb.length - 1];
  }
  spawn(): Ant { const a: Ant = { at: this.src, to: this.src, s: 1, path: [this.src], back: false, len: 0 }; return a; }
  step(dt: number) {
    this.t += dt; this.age += dt;
    if (this.age > 26) this.build(11 + ++this.gen * 13);
    if (this.ants.length < 46 && this.r() < dt * 9) this.ants.push(this.spawn());
    for (let k = 0; k < this.tau.length; k++) this.tau[k] = Math.max(.08, this.tau[k] * (1 - dt * .28));
    for (let k = 0; k < this.heat.length; k++) this.heat[k] *= 1 - dt * 1.5;
    const speed = 105;
    for (let q = this.ants.length - 1; q >= 0; q--) {
      const ant = this.ants[q];
      const L = Math.hypot(this.nx[ant.to] - this.nx[ant.at], this.ny[ant.to] - this.ny[ant.at]) || 1;
      ant.s += speed * dt / L;
      if (ant.s < 1) continue;
      // arrived at node
      ant.at = ant.to; ant.s = 0; this.heat[ant.at] = 1;
      if (!ant.back) {
        if (ant.at === this.dst) { ant.back = true; }
        else if (ant.path.length > 30) { this.ants.splice(q, 1); continue; }
        else { ant.to = this.pick(ant); ant.len += this.el[this.e(ant.at, ant.to)]; ant.path.push(ant.to); continue; }
      }
      // walk home, laying pheromone
      ant.path.pop();
      if (!ant.path.length) { this.ants.splice(q, 1); continue; }
      const nxt = ant.path[ant.path.length - 1];
      if (ant.path.length === 0) continue;
      const ed = this.e(ant.at, nxt); this.tau[ed] = Math.min(4, this.tau[ed] + Math.pow(330 / ant.len, 3) * .9);
      ant.to = nxt;
      if (ant.at === this.src) { this.ants.splice(q, 1); }
    }
  }
  draw(d: Draw2D) {
    const { nx, ny } = this;
    const fadeIn = clamp(this.age * 2) * clamp((26 - this.age) * 1.5);
    for (let k = 0; k < this.ea.length; k++) {
      const i = this.ea[k], j = this.eb[k];
      d.line(nx[i], ny[i], nx[j], ny[j], 1, fade(P.faint, fadeIn));
    }
    for (let k = 0; k < this.ea.length; k++) {
      const p = clamp((this.tau[k] - .12) / 2.6); if (p <= .02) continue;
      const i = this.ea[k], j = this.eb[k];
      d.line(nx[i], ny[i], nx[j], ny[j], .8 + p * 1.9, fade(mix(P.redDim, P.red, p), (.35 + p * .65) * fadeIn));
    }
    for (let i = 0; i < nx.length; i++) {
      const h = this.heat[i];
      d.disc(nx[i], ny[i], 1.5 + h * .6, fade(mix(P.dim, P.ink, h), fadeIn));
    }
    for (const ant of this.ants) {
      const x = nx[ant.at] + (nx[ant.to] - nx[ant.at]) * ant.s, y = ny[ant.at] + (ny[ant.to] - ny[ant.at]) * ant.s;
      d.disc(x, y, 1.6, ant.back ? fade(P.red, fadeIn) : fade(P.ink, fadeIn));
    }
    const pulse = .5 + .5 * Math.sin(this.t * 3);
    d.ring(nx[this.src], ny[this.src], 6, 1, fade(P.ink, fadeIn));
    d.ring(nx[this.dst], ny[this.dst], 6, 1, fade(P.red, fadeIn));
    d.ring(nx[this.dst], ny[this.dst], 9 + pulse * 3, 1, a(P.red, (1 - pulse) * .6 * fadeIn));
    d.disc(nx[this.dst], ny[this.dst], 2.4, fade(P.red, fadeIn));
    d.disc(nx[this.src], ny[this.src], 2.4, fade(P.ink, fadeIn));
  }
}
