// terminal: bipartite work graph (projects <-> stack) + 3D force layout
import { work } from '../content';

export interface Graph {
  ids: string[]; // node id (project id or tech name)
  labels: string[];
  proj: number; // nodes [0, proj) are projects, rest tech
  edges: Uint16Array; // pairs (project, tech)
  deg: Uint8Array;
  pos: Float32Array;
  vel: Float32Array;
  alpha: number;
}

// seeded rng: same first frame every load
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function build(): Graph {
  const ids: string[] = work.map((w) => w.id);
  const labels: string[] = work.map((w) => w.title);
  const tech = new Map<string, number>();
  const e: number[] = [];
  work.forEach((w, i) =>
    w.stack.forEach((s) => {
      if (!tech.has(s)) {
        tech.set(s, ids.length);
        ids.push(s);
        labels.push(s);
      }
      e.push(i, tech.get(s)!);
    }),
  );
  const n = ids.length;
  const deg = new Uint8Array(n);
  for (const k of e) deg[k]++;
  const pos = new Float32Array(n * 3);
  const r = rng(7);
  // random ball; springs pull it into shape over ~4 s
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1, t = r() * Math.PI * 2, rad = 2.6 * Math.cbrt(r());
    const q = Math.sqrt(1 - u * u);
    pos[i * 3] = rad * q * Math.cos(t); pos[i * 3 + 1] = rad * u; pos[i * 3 + 2] = rad * q * Math.sin(t);
  }
  return { ids, labels, proj: work.length, edges: new Uint16Array(e), deg, pos, vel: new Float32Array(n * 3), alpha: 1 };
}

const REST = 1.25; // spring length
const REP = 0.7; // repulsion
const GRAV = 0.06;
const VMAX = 0.06; // per step; keeps the settle slow and stable

// one velocity-Verlet-ish step; returns kinetic energy
export function step(g: Graph, push?: (i: number, f: Float32Array) => void): number {
  const { pos, vel, edges, deg } = g;
  const n = pos.length / 3;
  const a = g.alpha;
  const f = new Float32Array(3);
  for (let i = 0; i < n; i++) {
    const ix = i * 3;
    let fx = 0, fy = 0, fz = 0;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const jx = j * 3;
      const dx = pos[ix] - pos[jx], dy = pos[ix + 1] - pos[jx + 1], dz = pos[ix + 2] - pos[jx + 2];
      const d2 = dx * dx + dy * dy + dz * dz + 0.01;
      const s = REP / (d2 * Math.sqrt(d2));
      fx += dx * s; fy += dy * s; fz += dz * s;
    }
    fx -= pos[ix] * GRAV; fy -= pos[ix + 1] * GRAV; fz -= pos[ix + 2] * GRAV;
    vel[ix] += fx * a; vel[ix + 1] += fy * a; vel[ix + 2] += fz * a;
    if (push) {
      f[0] = f[1] = f[2] = 0;
      push(i, f);
      vel[ix] += f[0]; vel[ix + 1] += f[1]; vel[ix + 2] += f[2];
    }
  }
  for (let k = 0; k < edges.length; k += 2) {
    const i = edges[k] * 3, j = edges[k + 1] * 3;
    const dx = pos[j] - pos[i], dy = pos[j + 1] - pos[i + 1], dz = pos[j + 2] - pos[i + 2];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6;
    const s = ((d - REST) / d) * 0.12 * a;
    // hubs move less (d3 bias)
    const bi = deg[edges[k + 1]] / (deg[edges[k]] + deg[edges[k + 1]]);
    vel[i] += dx * s * bi; vel[i + 1] += dy * s * bi; vel[i + 2] += dz * s * bi;
    vel[j] -= dx * s * (1 - bi); vel[j + 1] -= dy * s * (1 - bi); vel[j + 2] -= dz * s * (1 - bi);
  }
  let ke = 0, cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < n * 3; i += 3) {
    vel[i] *= 0.82; vel[i + 1] *= 0.82; vel[i + 2] *= 0.82;
    const v2 = vel[i] ** 2 + vel[i + 1] ** 2 + vel[i + 2] ** 2;
    if (v2 > VMAX * VMAX) { const k = VMAX / Math.sqrt(v2); vel[i] *= k; vel[i + 1] *= k; vel[i + 2] *= k; }
    pos[i] += vel[i]; pos[i + 1] += vel[i + 1]; pos[i + 2] += vel[i + 2];
    ke += vel[i] ** 2 + vel[i + 1] ** 2 + vel[i + 2] ** 2;
    cx += pos[i]; cy += pos[i + 1]; cz += pos[i + 2];
  }
  cx /= n; cy /= n; cz /= n;
  for (let i = 0; i < n * 3; i += 3) { pos[i] -= cx; pos[i + 1] -= cy; pos[i + 2] -= cz; }
  g.alpha = Math.max(0.012, a * 0.992);
  return ke;
}
