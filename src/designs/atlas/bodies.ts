// one engraved body per project, drawn from its motif. sphere r = 0.1, apparatus to ~0.32
import * as THREE from 'three';
import { hatchMaterial } from './hatch';
import { INK } from './data';

export interface Mats {
  line: THREE.LineBasicMaterial; faint: THREE.LineBasicMaterial; hot: THREE.LineBasicMaterial;
  dash: THREE.LineDashedMaterial; dots: THREE.ShaderMaterial; hotDots: THREE.ShaderMaterial;
}
export interface BodyObj { group: THREE.Group; spheres: THREE.ShaderMaterial[]; tick: (t: number) => void; }

const TAU = Math.PI * 2;
const SPH = new THREE.SphereGeometry(1, 64, 40);

export function dotMaterial(color: string, size: number) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uC: { value: new THREE.Color(color) }, uS: { value: size }, uDpr: { value: 1 }, uOp: { value: 1 } },
    vertexShader: 'uniform float uS; uniform float uDpr; varying float vS; void main(){ vS = uS*uDpr; gl_PointSize = vS; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 uC; uniform float uOp; varying float vS; void main(){ float r = length(gl_PointCoord-.5)*vS; float a = clamp(vS*.5-r, 0., 1.); if(a<.01) discard; gl_FragColor = vec4(uC, a*uOp);\n#include <colorspace_fragment>\n}',
  });
}

export function makeMats(): Mats {
  return {
    line: new THREE.LineBasicMaterial({ color: INK.lilac, transparent: true, opacity: 0.85 }),
    faint: new THREE.LineBasicMaterial({ color: INK.lilac, transparent: true, opacity: 0.4 }),
    hot: new THREE.LineBasicMaterial({ color: INK.peach, transparent: true, opacity: 0.95 }),
    dash: new THREE.LineDashedMaterial({ color: INK.peach, dashSize: 0.012, gapSize: 0.01, transparent: true, opacity: 0.9 }),
    dots: dotMaterial(INK.lilac, 3),
    hotDots: dotMaterial(INK.peach, 3.4),
  };
}

const segs = (pts: number[], m: THREE.Material) => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const l = new THREE.LineSegments(g, m); return l;
};
const dots = (pts: number[], m: THREE.Material) => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return new THREE.Points(g, m);
};
// polyline into segment pairs
function poly(out: number[], p: THREE.Vector3[] | number[][], close = false) {
  const P = p.map((q) => (q instanceof THREE.Vector3 ? q : new THREE.Vector3(q[0], q[1], q[2])));
  const n = close ? P.length : P.length - 1;
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % P.length]; out.push(a.x, a.y, a.z, b.x, b.y, b.z); }
}
function circle(out: number[], r: number, y = 0, a0 = 0, a1 = TAU, n = 96, rf?: (a: number) => number) {
  const p: number[][] = [];
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; const rr = rf ? rf(a) : r; p.push([Math.sin(a) * rr, y, Math.cos(a) * rr]); }
  poly(out, p);
}
function rng(seed: number) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

function sphere(r: number, light: THREE.Vector3, mode = 0, ink = INK.lilac) {
  const m = hatchMaterial({ ink, ground: INK.ground, light, mode, space: 3.6 });
  const s = new THREE.Mesh(SPH, m); s.scale.setScalar(r); s.renderOrder = 1;
  return { s, m };
}

type Builder = (M: Mats, light: THREE.Vector3) => BodyObj;

export const BUILDERS: Record<string, Builder> = {
  autobrowse(M, L) {
    const g = new THREE.Group(); const { s, m } = sphere(0.1, L); g.add(s);
    const fr: number[] = [], path: THREE.Vector3[] = [];
    for (let i = 0; i < 4; i++) {
      const a = -2.0 + i * 1.33, rr = 0.27;
      const c = new THREE.Vector3(Math.sin(a) * rr, -0.02 + i * 0.012, -Math.cos(a) * rr);
      const t = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), up = new THREE.Vector3(0, 1, 0);
      const w = 0.07, h = 0.05;
      const P = (x: number, y: number) => c.clone().addScaledVector(t, x).addScaledVector(up, y);
      poly(fr, [P(-w, -h), P(w, -h), P(w, h), P(-w, h)], true);
      poly(fr, [P(-w, h - 0.018), P(w, h - 0.018)]);
      for (let k = 0; k < 3; k++) poly(fr, [P(-w + 0.015, h - 0.04 - k * 0.022), P(-w + 0.015 + (k === 2 ? 0.07 : 0.12), h - 0.04 - k * 0.022)]);
      path.push(P(-0.02 + (i % 2) * 0.05, -0.015 + (i % 2) * 0.02));
    }
    g.add(segs(fr, M.line));
    const curve = new THREE.CatmullRomCurve3(path);
    const cp = curve.getPoints(80);
    const pg = new THREE.BufferGeometry().setFromPoints(cp);
    const pl = new THREE.Line(pg, M.dash); pl.computeLineDistances(); g.add(pl);
    const cur = dots([0, 0, 0], M.hotDots); g.add(cur);
    const clicks = dots(path.flatMap((p) => [p.x, p.y, p.z]), M.dots); g.add(clicks);
    const v = new THREE.Vector3();
    return { group: g, spheres: [m], tick: (t) => { curve.getPointAt((t * 0.07) % 1, v); cur.position.copy(v); } };
  },

  'food-for-good'(M, L) {
    const g = new THREE.Group(); const { s, m } = sphere(0.1, L); g.add(s);
    const ring = new THREE.Group(); ring.rotation.x = 0.28; g.add(ring);
    const ln: number[] = [], hot: number[] = [];
    const r0 = 0.16, r1 = 0.31, rows = 4, a0 = 0.4, a1 = TAU - 0.4;
    for (let k = 0; k <= rows; k++) circle(ln, r0 + ((r1 - r0) * k) / rows, 0, a0, a1, 80);
    for (let d = 0; d <= 7; d++) { const a = a0 + ((a1 - a0) * d) / 7; poly(ln, [[Math.sin(a) * r0, 0, Math.cos(a) * r0], [Math.sin(a) * r1, 0, Math.cos(a) * r1]]); }
    // filled shifts: hatched cells, by a fixed score
    const R = rng(11);
    for (let d = 0; d < 7; d++) for (let k = 0; k < rows; k++) {
      if (R() < 0.45) continue;
      const aa = a0 + ((a1 - a0) * d) / 7, ab = a0 + ((a1 - a0) * (d + 1)) / 7;
      const ra = r0 + ((r1 - r0) * k) / rows, rb = r0 + ((r1 - r0) * (k + 1)) / rows;
      for (let h = 1; h < 6; h++) { const a = aa + ((ab - aa) * h) / 6; poly(hot, [[Math.sin(a) * (ra + 0.006), 0, Math.cos(a) * (ra + 0.006)], [Math.sin(a) * (rb - 0.006), 0, Math.cos(a) * (rb - 0.006)]]); }
    }
    ring.add(segs(ln, M.line), segs(hot, M.hot));
    return { group: g, spheres: [m], tick: (t) => { ring.rotation.y = t * 0.05; } };
  },

  backtrack(M, L) {
    const g = new THREE.Group(); const { s, m } = sphere(0.1, L); g.add(s);
    const ring = new THREE.Group(); ring.rotation.x = 0.32; ring.rotation.z = -0.12; g.add(ring);
    const ln: number[] = [], hot: number[] = [], base: number[] = [];
    const n = 200, cut = 0.82;
    for (let i = 0; i < n; i++) {
      const u = i / n, a = u * TAU;
      const amp = 0.012 + Math.abs(Math.sin(a * 7) * Math.sin(a * 3.1 + 1) + 0.35 * Math.sin(a * 23)) * 0.05;
      const lift = u > cut ? 0.07 : 0;
      const r = 0.22;
      (u > cut ? hot : ln).push(Math.sin(a) * (r - amp * 0.5), lift, Math.cos(a) * (r - amp * 0.5), Math.sin(a) * (r + amp), lift, Math.cos(a) * (r + amp));
    }
    circle(base, 0.22, 0, 0, cut * TAU, 120);
    circle(base, 0.22, 0.07, cut * TAU, TAU, 30);
    ring.add(segs(ln, M.line), segs(hot, M.hot), segs(base, M.faint));
    return { group: g, spheres: [m], tick: (t) => { ring.rotation.y = -t * 0.04; } };
  },

  batch(M, L) {
    const g = new THREE.Group(); const { s, m } = sphere(0.1, L); g.add(s);
    const ring = new THREE.Group(); ring.rotation.x = 0.35; g.add(ring);
    const a: number[] = [], b: number[] = [], nodes: number[] = [], hn: number[] = [];
    const f = (x: number) => Math.max(0, Math.sin(x * 2)) * 0.055;
    circle(a, 0, 0, 0, TAU, 160, (x) => 0.23 + f(x));
    circle(b, 0, 0, 0, TAU, 160, (x) => 0.23 - f(x));
    for (let i = 0; i < 28; i++) {
      const x = (i / 28) * TAU, d = f(x);
      if (d > 0.005) { nodes.push(Math.sin(x) * (0.23 + d), 0, Math.cos(x) * (0.23 + d)); hn.push(Math.sin(x) * (0.23 - d), 0, Math.cos(x) * (0.23 - d)); }
      else nodes.push(Math.sin(x) * 0.23, 0, Math.cos(x) * 0.23);
    }
    ring.add(segs(a, M.line), segs(b, M.hot), dots(nodes, M.dots), dots(hn, M.hotDots));
    return { group: g, spheres: [m], tick: (t) => { ring.rotation.y = t * 0.045; } };
  },

  hiya(M, L) {
    const g = new THREE.Group(); const { s, m } = sphere(0.1, L); g.add(s);
    const ring = new THREE.Group(); ring.rotation.x = 0.3; g.add(ring);
    const N = 360;
    const lines = [0.19, 0.245, 0.3].map((R, k) => {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 3), 3));
      const l = new THREE.Line(geo, k === 1 ? M.hot : M.line); ring.add(l); return { geo, R, k };
    });
    const upd = (t: number) => {
      for (const { geo, R, k } of lines) {
        const p = geo.attributes.position as THREE.BufferAttribute;
        const I = 1.2 + k * 0.9 + Math.sin(t * 0.3 + k) * 0.6;
        for (let i = 0; i <= N; i++) {
          const a = (i / N) * TAU;
          const r = R + 0.014 * Math.sin(14 * a + I * Math.sin(3 * a + t * 0.2));
          p.setXYZ(i, Math.sin(a) * r, 0, Math.cos(a) * r);
        }
        p.needsUpdate = true;
      }
    };
    upd(0);
    return { group: g, spheres: [m], tick: upd };
  },

  tract(M, L) {
    const g = new THREE.Group(); const { s, m } = sphere(0.1, L); g.add(s);
    const ring = new THREE.Group(); ring.rotation.x = 0.3; ring.rotation.z = 0.15; g.add(ring);
    const ln: number[] = [], hot: number[] = [], nd: number[] = [], hn: number[] = [];
    const n = 18, r = 0.23;
    const P = (i: number, rr = r) => { const a = (i / n) * TAU; return [Math.sin(a) * rr, 0, Math.cos(a) * rr]; };
    // main line, with a gap where the branch runs
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; circle(ln, r, 0, a + 0.05, b - 0.05, 8); nd.push(...P(i)); }
    // branch: leaves at 3, rides outside 4..7, merges at 8
    const br = [P(3), P(4, 0.31), P(5, 0.315), P(6, 0.315), P(7, 0.31), P(8)];
    poly(hot, br);
    for (let i = 4; i <= 7; i++) hn.push(...P(i, i === 4 || i === 7 ? 0.31 : 0.315));
    // second short branch, abandoned
    poly(ln, [P(12), P(13, 0.165), P(14, 0.16)]);
    nd.push(...P(13, 0.165), ...P(14, 0.16));
    ring.add(segs(ln, M.line), segs(hot, M.hot), dots(nd, M.dots), dots(hn, M.hotDots));
    return { group: g, spheres: [m], tick: (t) => { ring.rotation.y = t * 0.04; } };
  },

  'kan-cppn'(M, L) {
    const g = new THREE.Group(); const { s, m } = sphere(0.1, L, 1); g.add(s);
    const ring = new THREE.Group(); ring.rotation.x = 0.36; g.add(ring);
    const ln: number[] = [], hot: number[] = [];
    // cubic B-spline basis bumps on a ring
    const B = (x: number) => { x = Math.abs(x); return x < 1 ? 2 / 3 - x * x + (x * x * x) / 2 : x < 2 ? Math.pow(2 - x, 3) / 6 : 0; };
    const K = 10;
    circle(ln, 0.2, 0, 0, TAU, 120);
    for (let k = 0; k < K; k++) {
      circle(k % 3 === 0 ? hot : ln, 0, 0, 0, TAU, 200, (a) => { let d = (a / TAU) * K - k; d = ((d + K / 2) % K + K) % K - K / 2; return 0.2 + B(d) * 0.16; });
    }
    ring.add(segs(ln, M.faint), segs(hot, M.hot));
    return { group: g, spheres: [m], tick: (t) => { ring.rotation.y = t * 0.035; s.rotation.y = t * 0.05; } };
  },

  csc(M, L) {
    const g = new THREE.Group(); const { s, m } = sphere(0.1, L); g.add(s);
    const ring = new THREE.Group(); ring.rotation.x = 0.3; g.add(ring);
    const ln: number[] = [], hot: number[] = [];
    const n = 22, r = 0.29;
    const R = rng(5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, ta = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), ra = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      for (let k = 0; k < 3; k++) {
        const c = ra.clone().multiplyScalar(r + k * 0.014); const w = k === 2 ? 0.012 + R() * 0.01 : 0.026;
        poly(ln, [c.clone().addScaledVector(ta, -0.026), c.clone().addScaledVector(ta, -0.026 + w * 2)]);
      }
    }
    // threads: answer back to sources
    [1, 6, 7, 13, 18].forEach((i) => {
      const a = (i / n) * TAU, end = new THREE.Vector3(Math.sin(a) * (r - 0.008), 0, Math.cos(a) * (r - 0.008));
      const st = new THREE.Vector3(Math.sin(a) * 0.105, 0.02, Math.cos(a) * 0.105);
      const mid = st.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.07, 0));
      poly(hot, new THREE.QuadraticBezierCurve3(st, mid, end).getPoints(24));
    });
    ring.add(segs(ln, M.line), segs(hot, M.hot));
    return { group: g, spheres: [m], tick: (t) => { ring.rotation.y = t * 0.03; } };
  },

  stitch(M, L) {
    const g = new THREE.Group(); const { s, m } = sphere(0.1, L); g.add(s);
    const ring = new THREE.Group(); ring.rotation.x = 0.3; g.add(ring);
    const rails: number[] = [], clips: number[] = [], head: number[] = [];
    const r0 = 0.2, r1 = 0.28;
    circle(rails, r0, 0); circle(rails, r1, 0);
    const R = rng(3);
    let a = 0;
    const clipG = new THREE.Group(); ring.add(clipG);
    while (a < TAU - 0.3) {
      const len = 0.25 + R() * 0.45;
      const aa = a + 0.04, ab = Math.min(TAU - 0.04, a + len);
      const ra = r0 + 0.012, rb = r1 - 0.012;
      circle(clips, ra, 0, aa, ab, 16); circle(clips, rb, 0, aa, ab, 16);
      poly(clips, [[Math.sin(aa) * ra, 0, Math.cos(aa) * ra], [Math.sin(aa) * rb, 0, Math.cos(aa) * rb]]);
      poly(clips, [[Math.sin(ab) * ra, 0, Math.cos(ab) * ra], [Math.sin(ab) * rb, 0, Math.cos(ab) * rb]]);
      a = ab + 0.02;
    }
    poly(head, [[0, 0, r0 - 0.03], [0, 0, r1 + 0.05]]);
    poly(head, [[-0.012, 0, r1 + 0.05], [0.012, 0, r1 + 0.05], [0, 0, r1 + 0.03]], true);
    ring.add(segs(rails, M.faint));
    clipG.add(segs(clips, M.line));
    const hd = segs(head, M.hot); const hg = new THREE.Group(); hg.add(hd); ring.add(hg);
    return { group: g, spheres: [m], tick: (t) => { clipG.rotation.y = t * 0.03; hg.rotation.y = Math.sin(t * 0.15) * 0.6 + 0.4; } };
  },

  volleyclip(M, L) {
    const g = new THREE.Group(); const { s, m } = sphere(0.1, L); g.add(s);
    const ring = new THREE.Group(); ring.rotation.x = 0.34; ring.rotation.z = -0.1; g.add(ring);
    const ln: number[] = [], hot: number[] = [];
    const r0 = 0.2, r1 = 0.28, cuts = [[0.9, 1.25], [2.6, 2.85], [4.4, 4.9]];
    const isCut = (a: number) => cuts.some(([x, y]) => a > x && a < y);
    const strip = (out: number[], aa: number, ab: number, y: number) => {
      circle(out, r0, y, aa, ab, 24); circle(out, r1, y, aa, ab, 24);
      for (let a = aa; a <= ab + 1e-6; a += 0.035) {
        const ta = Math.round(a / 0.035) % 5 === 0;
        for (const [r, dr] of [[r0, 0.012], [r1, -0.012]]) poly(out, [[Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(a) * (r + dr), y, Math.cos(a) * (r + dr)]]);
        if (ta) poly(out, [[Math.sin(a) * (r0 + 0.012), y, Math.cos(a) * (r0 + 0.012)], [Math.sin(a) * (r1 - 0.012), y, Math.cos(a) * (r1 - 0.012)]]);
      }
    };
    let a = 0;
    const edges = [0, ...cuts.flat(), TAU];
    for (let i = 0; i < edges.length - 1; i++) { const aa = edges[i], ab = edges[i + 1]; if (isCut((aa + ab) / 2)) strip(hot, aa, ab, 0.065); else strip(ln, aa + 0.02, ab - 0.02, 0); a = ab; }
    ring.add(segs(ln, M.line), segs(hot, M.hot));
    return { group: g, spheres: [m], tick: (t) => { ring.rotation.y = -t * 0.035; } };
  },

  'swarm-rag'(M, L) {
    const g = new THREE.Group(); const { s, m } = sphere(0.1, L); g.add(s);
    const R = rng(21);
    const P: THREE.Vector3[] = [];
    while (P.length < 46) {
      const v = new THREE.Vector3(R() * 2 - 1, (R() * 2 - 1) * 0.6, R() * 2 - 1);
      if (v.length() > 1 || v.length() < 0.3) continue;
      v.normalize().multiplyScalar(0.18 + R() * 0.13); P.push(v);
    }
    const ln: number[] = [], hot: number[] = [];
    P.forEach((p, i) => {
      const nn = P.map((q, j) => ({ j, d: p.distanceTo(q) })).filter((x) => x.j > i).sort((x, y) => x.d - y.d).slice(0, 2);
      nn.forEach(({ j }) => poly(ln, [p, P[j]]));
    });
    // strongest trail: greedy walk
    const trail = [0]; const used = new Set([0]);
    while (trail.length < 9) {
      const p = P[trail[trail.length - 1]];
      const nx = P.map((q, j) => ({ j, d: p.distanceTo(q) })).filter((x) => !used.has(x.j)).sort((x, y) => x.d - y.d)[0];
      trail.push(nx.j); used.add(nx.j);
    }
    poly(hot, trail.map((i) => P[i]));
    const tp = trail.map((i) => P[i]);
    g.add(segs(ln, M.faint), segs(hot, M.hot), dots(P.flatMap((p) => [p.x, p.y, p.z]), M.dots));
    const ants = dots(new Array(15).fill(0), M.hotDots); g.add(ants);
    const ap = ants.geometry.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    return {
      group: g, spheres: [m], tick: (t) => {
        for (let k = 0; k < 5; k++) {
          const u = ((t * 0.12 + k / 5) % 1) * (tp.length - 1), i = Math.floor(u);
          v.lerpVectors(tp[i], tp[Math.min(tp.length - 1, i + 1)], u - i); ap.setXYZ(k, v.x, v.y, v.z);
        }
        ap.needsUpdate = true;
      },
    };
  },

  'solana-sdk'(M, L) {
    const g = new THREE.Group();
    const a = sphere(0.068, L), b = sphere(0.058, L);
    const pair = new THREE.Group(); pair.rotation.x = 0.3; g.add(pair);
    a.s.position.set(0.1, 0, 0); b.s.position.set(-0.11, 0, 0); pair.add(a.s, b.s);
    const ln: number[] = [], hot: number[] = [], orb: number[] = [];
    circle(orb, 0.1, 0); circle(orb, 0.11, 0);
    poly(hot, [[0.032, 0, 0], [-0.052, 0, 0]]);
    poly(hot, [[0, 0.016, 0], [0.012, 0, 0], [0, -0.016, 0], [-0.012, 0, 0]], true);
    pair.add(segs(hot, M.hot), segs(orb, M.faint));
    // code graph of satellites
    const R = rng(9); const P: THREE.Vector3[] = [];
    for (let i = 0; i < 14; i++) { const an = (i / 14) * TAU + R() * 0.3; P.push(new THREE.Vector3(Math.sin(an) * (0.25 + R() * 0.06), (R() - 0.5) * 0.12, Math.cos(an) * (0.25 + R() * 0.06))); }
    P.forEach((p, i) => { poly(ln, [p, P[(i + 1) % P.length]]); if (i % 3 === 0) poly(ln, [p, P[(i + 5) % P.length]]); });
    const gr = new THREE.Group(); gr.rotation.x = 0.2; g.add(gr);
    gr.add(segs(ln, M.faint), dots(P.flatMap((p) => [p.x, p.y, p.z]), M.dots));
    return { group: g, spheres: [a.m, b.m], tick: (t) => { pair.rotation.y = t * 0.12; gr.rotation.y = -t * 0.02; } };
  },
};

// the orrery's star: self-lit hatched sphere, billboard rays
export function makeSun() {
  const g = new THREE.Group();
  const m = hatchMaterial({ ink: INK.butter, ground: INK.ground, mode: 2, space: 3.4, ax: new THREE.Vector3(1, 0.15, 0) });
  const s = new THREE.Mesh(SPH, m); s.scale.setScalar(0.17); g.add(s);
  const rays = new THREE.Group(); g.add(rays);
  const r: number[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU, l = i % 2 ? 0.27 : 0.34 + (i % 4 === 0 ? 0.05 : 0);
    r.push(Math.cos(a) * 0.205, Math.sin(a) * 0.205, 0, Math.cos(a) * l, Math.sin(a) * l, 0);
  }
  const ring: number[] = []; circle(ring, 0.205, 0, 0, TAU, 96);
  const rl = segs(r, new THREE.LineBasicMaterial({ color: INK.butter, transparent: true, opacity: 0.7 }));
  const rr = segs(ring, new THREE.LineBasicMaterial({ color: INK.butter, transparent: true, opacity: 0.5 })); rr.rotation.x = Math.PI / 2;
  rays.add(rl, rr);
  return { g, rays, mats: [m], lineMats: [rl.material as THREE.LineBasicMaterial, rr.material as THREE.LineBasicMaterial] };
}

export { circle, segs, poly };
