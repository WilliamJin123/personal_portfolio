// hero asterism: sky stars brighten, link with hairlines, fade; polaris stays. no labels
import type * as THREE from 'three';

type Shape = { p: [number, number, number][]; l: [number, number][] }; // x, y in a unit box (y down), magnitude 1..3

export const SHAPES: Record<string, Shape> = {
  // little dipper, polaris first
  ursaMinor: { p: [[0.02, 0.1, 1], [0.2, 0.2, 3], [0.37, 0.31, 3], [0.52, 0.45, 2.5], [0.8, 0.5, 1.5], [0.86, 0.76, 2], [0.58, 0.72, 3]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] },
};

interface Live { stars: { w: THREE.Vector3; r: number; core: SVGCircleElement; halo: SVGCircleElement }[]; lines: { a: number; b: number; el: SVGLineElement; t0: number }[]; g: SVGGElement; t: number; end: number; keep: number; done?: boolean }

const NS = 'http://www.w3.org/2000/svg';
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x: number) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

const IN = 0.7, STEP = 0.2, DRAW = 0.8, HOLD = 2.6, OUT = 1.8;

export function createAsterisms(svg: SVGSVGElement, pick: (x: number, y: number) => THREE.Vector3, project: (p: THREE.Vector3) => { x: number; y: number }) {
  const live: Live[] = [];
  // keep: index of a star that stays lit after the rest fade (polaris)
  function spawn(name: string, box: { x: number; y: number; w: number; h: number }, opt: { color?: string; keep?: number } = {}) {
    const s = SHAPES[name];
    const g = document.createElementNS(NS, 'g');
    g.style.color = opt.color ?? '#cfd6ff';
    const lines = s.l.map(([a, b], i) => {
      const el = document.createElementNS(NS, 'line');
      el.setAttribute('class', 'ln');
      g.appendChild(el);
      return { a, b, el, t0: IN * 0.6 + i * STEP };
    });
    const stars = s.p.map(([x, y, m]) => {
      const halo = document.createElementNS(NS, 'circle'), core = document.createElementNS(NS, 'circle');
      const r = m <= 1 ? 1.7 : m <= 1.5 ? 1.4 : m <= 2 ? 1.2 : m <= 2.5 ? 1 : 0.85;
      halo.setAttribute('r', String(r * 6)); halo.setAttribute('class', 'ha');
      core.setAttribute('r', String(r)); core.setAttribute('class', 'co');
      g.append(halo, core);
      return { w: pick(box.x + x * box.w, box.y + y * box.h), r, core, halo };
    });
    svg.appendChild(g);
    const end = IN * 0.6 + (lines.length - 1) * STEP + DRAW + HOLD;
    live.push({ stars, lines, g, t: 0, end, keep: opt.keep ?? -1 });
  }

  // still frame: everything drawn, no timeline
  function still(name: string, box: { x: number; y: number; w: number; h: number }, opt: { color?: string; keep?: number } = {}) {
    spawn(name, box, opt);
    live[live.length - 1].t = live[live.length - 1].end - 0.001;
    live[live.length - 1].end = Infinity;
  }

  const gap = 5;
  function update(dt: number) {
    for (let k = live.length - 1; k >= 0; k--) {
      const L = live[k];
      L.t += dt;
      const t = L.t;
      const fade = L.done ? 0 : 1 - clamp((t - L.end) / OUT);
      const pts = L.stars.map((s) => project(s.w));
      L.stars.forEach((s, i) => {
        const on = clamp(t / IN);
        const a = i === L.keep ? ease(on) * (0.6 + 0.4 * fade) : ease(on) * fade;
        s.core.setAttribute('cx', pts[i].x.toFixed(1)); s.core.setAttribute('cy', pts[i].y.toFixed(1));
        s.halo.setAttribute('cx', pts[i].x.toFixed(1)); s.halo.setAttribute('cy', pts[i].y.toFixed(1));
        s.core.style.opacity = (0.9 * a).toFixed(3);
        s.halo.style.opacity = (a * (i !== L.keep ? 0.7 : L.done ? 0.35 : 1)).toFixed(3);
      });
      for (const ln of L.lines) {
        const p = pts[ln.a], q = pts[ln.b];
        const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy);
        if (len < gap * 2 + 2) { ln.el.style.opacity = '0'; continue; }
        const ux = dx / len, uy = dy / len;
        const x0 = p.x + ux * gap, y0 = p.y + uy * gap, span = len - gap * 2;
        const f = ease((t - ln.t0) / DRAW);
        ln.el.setAttribute('x1', x0.toFixed(1)); ln.el.setAttribute('y1', y0.toFixed(1));
        ln.el.setAttribute('x2', (x0 + ux * span * f).toFixed(1)); ln.el.setAttribute('y2', (y0 + uy * span * f).toFixed(1));
        ln.el.style.opacity = f > 0 ? fade.toFixed(3) : '0';
      }
      if (fade <= 0 && !L.done) {
        if (L.keep >= 0) { // drop all but the kept star
          L.lines.forEach((l) => l.el.remove());
          L.stars.forEach((s, i) => { if (i !== L.keep) { s.core.remove(); s.halo.remove(); } });
          L.stars = [L.stars[L.keep]]; L.lines = []; L.keep = 0; L.done = true;
        } else { L.g.remove(); live.splice(k, 1); }
      }
    }
  }
  // fade everything now (scroll away from the hero)
  function dismiss() { for (const L of live) if (!L.done && L.t < L.end) L.end = L.t; }
  return { spawn, still, update, dismiss, get active() { return live.length > 0; } };
}
