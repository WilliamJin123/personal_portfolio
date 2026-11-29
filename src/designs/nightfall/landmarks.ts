// landmark builders: one per project motif. units: planet radius = 1, landmark ~0.3 tall
// night pass: hairline edges on every merged part, pastel emissive accents
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './noise';

export interface Mats {
  clay: THREE.Material;
  clay2: THREE.Material;
  accent: THREE.MeshBasicMaterial;
  line: THREE.LineBasicMaterial;
  dash: THREE.LineDashedMaterial;
  lineAccent: THREE.LineBasicMaterial;
  edge: THREE.LineBasicMaterial;
}
export interface Landmark { group: THREE.Group; tick(t: number, dt: number): void }

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// static parts merged per material: few draw calls
class Kit {
  constructor(private M?: Mats) {}
  parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(g: THREE.BufferGeometry, mat: THREE.Material, m?: THREE.Matrix4) {
    const geo = g.index ? g.toNonIndexed() : g;
    if (m) geo.applyMatrix4(m);
    geo.deleteAttribute('uv');
    (this.parts.get(mat) ?? this.parts.set(mat, []).get(mat)!).push(geo);
    return this;
  }
  box(w: number, h: number, d: number, p: THREE.Vector3, mat: THREE.Material, ry = 0) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(p.x, p.y + h / 2, p.z);
    return this.add(new THREE.BoxGeometry(w, h, d), mat, m);
  }
  cyl(r: number, h: number, p: THREE.Vector3, mat: THREE.Material, seg = 32) {
    return this.add(new THREE.CylinderGeometry(r, r, h, seg), mat, new THREE.Matrix4().setPosition(p.x, p.y + h / 2, p.z));
  }
  rod(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) {
    const d = b.clone().sub(a), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V(1, 1, 1));
    return this.add(new THREE.CylinderGeometry(r, r, len, 6, 1), mat, m);
  }
  build() {
    const g = new THREE.Group();
    for (const [mat, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
      if (this.M) g.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 38), this.M.edge)); // crisp drafting edges
    }
    return g;
  }
}
const plinthRound = (k: Kit, r: number, M: Mats) => k.cyl(r, 0.016, V(0, -0.016, 0), M.clay2, 48);
const plinthSquare = (k: Kit, w: number, d: number, M: Mats) => k.box(w, 0.016, d, V(0, -0.016, 0), M.clay2);
const line = (pts: THREE.Vector3[], mat: THREE.Material) => {
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
  if (mat instanceof THREE.LineDashedMaterial) l.computeLineDistances();
  return l;
};

// autobrowse: page frames, a cursor replaying a recorded path through them
function autobrowse(M: Mats): Landmark {
  const k = new Kit(M);
  plinthSquare(k, 0.3, 0.17, M);
  const frames: THREE.Vector3[] = [];
  for (let i = 0; i < 4; i++) {
    const x = -0.105 + i * 0.07, z = 0.035 - i * 0.022, y0 = 0.01, w = 0.074, h = 0.1 + (i % 2) * 0.03, t = 0.006;
    const ry = -0.18;
    const c = V(x, y0, z);
    const m = (dx: number, dy: number) => V(x + dx * Math.cos(ry), y0 + dy, z - dx * Math.sin(ry));
    k.box(t, h, t, m(-w / 2, 0), M.clay, ry).box(t, h, t, m(w / 2, 0), M.clay, ry);
    k.box(w + t, 0.016, t * 1.6, m(0, h - 0.016), M.clay, ry); // title bar
    k.box(w + t, t, t, m(0, 0), M.clay, ry);
    k.box(w * 0.5, 0.004, 0.003, m(-w * 0.1, h * 0.55), M.clay2, ry); // a line of page text
    k.box(w * 0.7, 0.004, 0.003, m(0, h * 0.42), M.clay2, ry);
    frames.push(c.setY(y0 + h * 0.48));
  }
  const g = k.build();
  const pts = [V(-0.16, 0.05, 0.07), ...frames.map((f, i) => f.clone().add(V(0, (i % 2 ? 0.012 : -0.01), 0))), V(0.15, 0.1, -0.06)];
  const path = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  g.add(line(path.getPoints(120), M.dash));
  // cursor arrow
  const s = new THREE.Shape();
  [[0, 0], [0, -1], [0.28, -0.74], [0.46, -1.1], [0.6, -1.03], [0.43, -0.68], [0.78, -0.68]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  const cg = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false });
  cg.scale(0.036, 0.036, 0.036);
  const cursor = new THREE.Mesh(cg, M.accent);
  g.add(cursor);
  // click marks on each frame
  const clicks = frames.map((f) => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.006, 0.0085, 24), M.accent);
    r.position.copy(f).add(V(0, 0, 0.004)); r.rotation.y = -0.18;
    g.add(r); return r;
  });
  const tmp = V(0, 0, 0);
  return {
    group: g,
    tick(t) {
      const u = Math.min(0.999, Math.max(0, (t * 0.12) % 1));
      path.getPointAt(u, tmp);
      cursor.position.copy(tmp).add(V(0, 0.018, 0.006));
      cursor.rotation.set(0, -0.3, 0.1);
      clicks.forEach((c, i) => {
        const at = (i + 1) / (frames.length + 1);
        const d = Math.abs(u - at);
        const s = 1 + Math.max(0, 1 - d * 18) * 1.4;
        c.scale.setScalar(s);
      });
    },
  };
}

// food for good: week grid, shifts filling by weighted score
function foodForGood(M: Mats): Landmark {
  const k = new Kit(M);
  plinthSquare(k, 0.27, 0.2, M);
  const g = k.build();
  const cols = 7, rows = 5, cell = 0.03, gap = 0.006;
  const r = rng(11);
  const score = Array.from({ length: cols * rows }, () => 0.15 + r() * 0.85);
  const order = score.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]).map((a) => a[1]);
  const rank = new Array(score.length); order.forEach((idx, n) => (rank[idx] = n));
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(cell, 1, cell).translate(0, 0.5, 0), M.clay, cols * rows);
  inst.castShadow = inst.receiveShadow = true;
  g.add(inst);
  const marker = new THREE.Mesh(new THREE.BoxGeometry(cell, 0.008, cell), M.accent);
  g.add(marker);
  // day ticks along the front edge
  for (let c = 0; c < cols; c++) {
    const x = (c - (cols - 1) / 2) * (cell + gap);
    g.add(line([V(x - cell / 2, 0.0035, 0.095), V(x + cell / 2, 0.0035, 0.095)], M.line));
  }
  const m4 = new THREE.Matrix4();
  const pos = (i: number) => V(((i % cols) - (cols - 1) / 2) * (cell + gap), 0.003, (Math.floor(i / cols) - (rows - 1) / 2) * (cell + gap) - 0.008);
  return {
    group: g,
    tick(t) {
      const n = score.length, cyc = (t * 3.2) % (n + 8);
      for (let i = 0; i < n; i++) {
        const f = THREE.MathUtils.clamp(cyc - rank[i], 0, 1);
        const e = 1 - Math.pow(1 - f, 3);
        const h = 0.004 + e * score[i] * 0.075;
        const p = pos(i);
        m4.makeScale(1, h, 1).setPosition(p.x, p.y, p.z);
        inst.setMatrixAt(i, m4);
        if (rank[i] === Math.floor(cyc) && cyc < n) marker.position.set(p.x, p.y + h + 0.012, p.z);
      }
      marker.visible = cyc < n;
      inst.instanceMatrix.needsUpdate = true;
    },
  };
}

// backtrack: ring buffer of waveform, the last stretch lifted out
function backtrack(M: Mats): Landmark {
  const k = new Kit(M);
  plinthRound(k, 0.155, M);
  k.cyl(0.07, 0.006, V(0, 0.003, 0), M.clay, 48);
  const n = 64, R = 0.115, lift = 11;
  const amp = (i: number) => 0.02 + 0.075 * Math.abs(Math.sin(i * 0.61) * 0.6 + Math.sin(i * 0.23 + 1) * 0.4) * (0.6 + 0.4 * Math.sin(i * 1.7));
  const lifted = new THREE.Group();
  const lk = new Kit(M);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.9;
    const h = amp(i);
    const p = V(Math.cos(a) * R, 0.003, Math.sin(a) * R);
    (i < lift ? lk : k).box(0.0075, h, 0.012, p, M.clay, -a);
  }
  const g = k.build();
  const lg = lk.build();
  lifted.add(lg);
  g.add(lifted);
  // write head: accent blade where the buffer is recording
  const a0 = 0.9 + (lift / n) * Math.PI * 2 + 0.05;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.13, 0.016).translate(0, 0.065, 0), M.accent);
  head.position.set(Math.cos(a0) * R, 0.003, Math.sin(a0) * R); head.rotation.y = -a0;
  g.add(head);
  return {
    group: g,
    tick(t) {
      lifted.position.y = 0.075 + Math.sin(t * 1.3) * 0.006;
      lifted.position.x = 0.02; lifted.position.z = 0.03;
      lifted.rotation.z = 0.08;
    },
  };
}

// solana swift sdk: two keys meeting in a handshake, a symbol graph at their feet
function solana(M: Mats): Landmark {
  const k = new Kit(M);
  plinthRound(k, 0.145, M);
  const key = (side: number) => {
    const tilt = side * 0.24;
    const base = V(side * 0.075, 0, 0);
    const dir = V(-Math.sin(tilt), Math.cos(tilt), 0);
    const top = base.clone().addScaledVector(dir, 0.2);
    k.rod(base, top, 0.008, M.clay);
    const bow = new THREE.Matrix4().compose(top.clone().addScaledVector(dir, 0.034), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, tilt)), V(1, 1, 1));
    k.add(new THREE.TorusGeometry(0.034, 0.009, 12, 40), M.clay, bow);
    for (let j = 0; j < 3; j++) {
      const p = base.clone().addScaledVector(dir, 0.025 + j * 0.022).add(V(-side * 0.014, 0, 0));
      const tm = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, tilt)), V(1, 1, 1));
      k.add(new THREE.BoxGeometry(0.02, 0.012 - j * 0.002, 0.008), M.clay, tm);
    }
    return top.clone().addScaledVector(dir, 0.034);
  };
  const a = key(-1), b = key(1);
  const g0 = new THREE.Group();
  const r = rng(7);
  const nodes = Array.from({ length: 9 }, (_, i) => {
    const ang = (i / 9) * Math.PI * 2 + r() * 0.4, rad = 0.07 + r() * 0.05;
    return V(Math.cos(ang) * rad, 0.006, Math.sin(ang) * rad);
  });
  nodes.forEach((p) => k.cyl(0.006, 0.008 + r() * 0.012, p, M.clay2, 12));
  const g = k.build();
  g.add(g0);
  nodes.forEach((p, i) => g.add(line([p.clone().setY(0.006), nodes[(i + 2) % nodes.length].clone().setY(0.006)], M.line)));
  const node = new THREE.Mesh(new THREE.SphereGeometry(0.015, 20, 14), M.accent);
  node.position.copy(a).add(b).multiplyScalar(0.5);
  g.add(node);
  return { group: g, tick(t) { node.scale.setScalar(1 + Math.sin(t * 2.2) * 0.12); } };
}

// policy chatbot: an answer tower, threads back to source directives
function csc(M: Mats): Landmark {
  const k = new Kit(M);
  plinthRound(k, 0.16, M);
  k.box(0.04, 0.24, 0.04, V(0, 0, 0), M.clay);
  k.box(0.064, 0.012, 0.064, V(0, 0.24, 0), M.clay);
  const r = rng(3);
  const tops: THREE.Vector3[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3, R = 0.115;
    const p = V(Math.cos(a) * R, 0, Math.sin(a) * R);
    const n = 2 + Math.floor(r() * 4);
    for (let j = 0; j < n; j++) k.box(0.034, 0.006, 0.024, p.clone().setY(j * 0.0085), j % 2 ? M.clay2 : M.clay, -a + (r() - 0.5) * 0.2);
    tops.push(p.clone().setY(n * 0.0085));
  }
  const g = k.build();
  const src = V(0, 0.2, 0);
  const threads = tops.map((p) => {
    const mid = src.clone().lerp(p, 0.5).setY(src.y * 0.55 + p.y);
    const c = new THREE.QuadraticBezierCurve3(src.clone().add(V(Math.sign(p.x) * 0.02, 0, Math.sign(p.z) * 0.02)), mid.add(p.clone().setY(0).multiplyScalar(0.35)), p);
    const l = line(c.getPoints(24), M.line);
    g.add(l); return l;
  });
  const dot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.012), M.accent);
  dot.position.set(0, 0.258, 0);
  g.add(dot);
  let cur = -1;
  return {
    group: g,
    tick(t) {
      const i = Math.floor(t / 1.6) % threads.length;
      if (i === cur) return;
      threads.forEach((l, j) => (l.material = j === i || j === (i + 4) % threads.length ? M.lineAccent : M.line));
      cur = i;
    },
  };
}

// tract: tower of commit rings, a branch that merges back
function tract(M: Mats): Landmark {
  const k = new Kit(M);
  plinthRound(k, 0.12, M);
  const ringQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  const ring = (p: THREE.Vector3, R: number, mat: THREE.Material) => k.add(new THREE.TorusGeometry(R, 0.0072, 10, 44), mat, new THREE.Matrix4().compose(p, ringQ, V(1, 1, 1)));
  const n = 7, dy = 0.036, x0 = -0.03;
  k.rod(V(x0, 0, 0), V(x0, 0.02 + (n - 1) * dy + 0.01, 0), 0.0045, M.clay2);
  for (let i = 0; i < n - 1; i++) ring(V(x0, 0.02 + i * dy, 0), 0.034, M.clay);
  // branch: leaves at ring 2, three commits, merges at ring 6
  const bx = 0.065;
  const out = new THREE.CatmullRomCurve3([V(x0, 0.02 + 1 * dy, 0), V(x0 + 0.05, 0.02 + 1.4 * dy, 0.01), V(bx, 0.02 + 2 * dy, 0.02)]);
  const back = new THREE.CatmullRomCurve3([V(bx, 0.02 + 4 * dy, 0.02), V(x0 + 0.05, 0.02 + 4.6 * dy, 0.01), V(x0, 0.02 + 5 * dy, 0)]);
  k.add(new THREE.TubeGeometry(out, 16, 0.0045, 6), M.clay2).add(new THREE.TubeGeometry(back, 16, 0.0045, 6), M.clay2);
  k.rod(V(bx, 0.02 + 2 * dy, 0.02), V(bx, 0.02 + 4 * dy, 0.02), 0.0045, M.clay2);
  for (let i = 2; i <= 4; i++) ring(V(bx, 0.02 + i * dy, 0.02), 0.022, M.clay);
  const g = k.build();
  const head = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0072, 10, 44), M.accent);
  head.position.set(x0, 0.02 + (n - 1) * dy, 0); head.quaternion.copy(ringQ);
  g.add(head);
  return { group: g, tick(t) { head.position.y = 0.02 + (n - 1) * dy + 0.004 + Math.sin(t * 1.6) * 0.003; } };
}

// swarm rag: graph posts, trails, ants walking with pheromone bias
function swarm(M: Mats): Landmark {
  const k = new Kit(M);
  plinthRound(k, 0.165, M);
  const r = rng(21);
  const nodes: THREE.Vector3[] = [];
  while (nodes.length < 14) {
    const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * 0.14;
    const p = V(Math.cos(a) * rad, 0.003, Math.sin(a) * rad);
    if (nodes.every((q) => q.distanceTo(p) > 0.045)) nodes.push(p);
  }
  nodes.forEach((p) => k.cyl(0.007, 0.012 + r() * 0.05, p, M.clay, 10));
  const g = k.build();
  const adj: number[][] = nodes.map(() => []);
  const edges: [number, number][] = [];
  nodes.forEach((p, i) => {
    nodes.map((q, j) => [p.distanceTo(q), j]).sort((a, b) => a[0] - b[0]).slice(1, 3).forEach(([, j]) => {
      if (!adj[i].includes(j)) { adj[i].push(j); adj[j].push(i); edges.push([i, j]); }
    });
  });
  // strongest trail: a few edges ants favour
  const hot = new Set<string>();
  let cur = 0;
  for (let s = 0; s < 6; s++) { const nx = adj[cur][0]; hot.add([cur, nx].sort().join()); cur = nx; }
  edges.forEach(([a, b]) => g.add(line([nodes[a], nodes[b]], hot.has([a, b].sort().join()) ? M.lineAccent : M.line)));
  const N = 34;
  const ants = new THREE.InstancedMesh(new THREE.BoxGeometry(0.007, 0.005, 0.004), M.accent, N);
  g.add(ants);
  const st = Array.from({ length: N }, (_, i) => ({ a: i % nodes.length, b: adj[i % nodes.length][0], u: r() }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(0, 0, 0), one = V(1, 1, 1);
  return {
    group: g,
    tick(_t, dt) {
      st.forEach((s, i) => {
        const A = nodes[s.a], B = nodes[s.b];
        s.u += (dt * 0.11) / Math.max(0.02, A.distanceTo(B));
        if (s.u >= 1) {
          const opts = adj[s.b];
          const w: number[] = opts.map((j) => (j === s.a ? 0.2 : hot.has([s.b, j].sort().join()) ? 6 : 1));
          let x = r() * w.reduce((a, b) => a + b), j = 0;
          while ((x -= w[j]) > 0 && j < w.length - 1) j++;
          s.a = s.b; s.b = opts[j]; s.u = 0;
        }
        p.lerpVectors(nodes[s.a], nodes[s.b], s.u).setY(0.006);
        q.setFromAxisAngle(UP, -Math.atan2(nodes[s.b].z - nodes[s.a].z, nodes[s.b].x - nodes[s.a].x));
        ants.setMatrixAt(i, m4.compose(p, q, one));
      });
      ants.instanceMatrix.needsUpdate = true;
    },
  };
}

// hiya: lattice antenna, FM-bent rings leaving the tip
function hiya(M: Mats): Landmark {
  const k = new Kit(M);
  plinthRound(k, 0.12, M);
  const H = 0.3, levels = 7;
  const corner = (i: number, y: number) => {
    const w = 0.042 * (1 - y / H) + 0.007;
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    return V(Math.cos(a) * w, y, Math.sin(a) * w);
  };
  for (let i = 0; i < 4; i++) k.rod(corner(i, 0), corner(i, H), 0.0035, M.clay);
  for (let l = 0; l < levels; l++) {
    const y0 = (l / levels) * H, y1 = ((l + 1) / levels) * H;
    for (let i = 0; i < 4; i++) {
      k.rod(corner(i, y1), corner((i + 1) % 4, y1), 0.0022, M.clay);
      k.rod(corner(i, y0), corner((i + 1) % 4, y1), 0.0018, M.clay2);
    }
  }
  k.box(0.05, 0.012, 0.05, V(0, 0, 0), M.clay2);
  const g = k.build();
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.011, 16, 12), M.accent);
  tip.position.set(0, H + 0.012, 0);
  g.add(tip);
  const ringPts = Array.from({ length: 160 }, (_, i) => {
    const a = (i / 160) * Math.PI * 2;
    const rr = 1 + 0.08 * Math.sin(6 * a + 2.2 * Math.sin(3 * a)); // carrier bent by modulator
    return V(Math.cos(a) * rr, 0, Math.sin(a) * rr);
  });
  const waves = Array.from({ length: 4 }, () => {
    const mat = M.lineAccent.clone(); mat.transparent = true;
    const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ringPts), mat);
    l.position.copy(tip.position); g.add(l); return l;
  });
  return {
    group: g,
    tick(t) {
      waves.forEach((w, i) => {
        const u = (t * 0.32 + i / waves.length) % 1;
        w.scale.setScalar(0.02 + u * 0.15);
        w.position.y = H + 0.012 - u * 0.03;
        w.rotation.y = u * 0.8 + i;
        (w.material as THREE.LineBasicMaterial).opacity = Math.sin(u * Math.PI) * 0.9;
      });
    },
  };
}

// built height per landmark, for camera framing
export const HEIGHTS: Record<string, number> = {
  autobrowse: 0.13, 'food-for-good': 0.09, backtrack: 0.16, 'solana-sdk': 0.27, csc: 0.26, tract: 0.25, 'swarm-rag': 0.07, hiya: 0.32,
};

export const BUILDERS: Record<string, (M: Mats) => Landmark> = {
  autobrowse, 'food-for-good': foodForGood, backtrack, 'solana-sdk': solana, csc, tract, 'swarm-rag': swarm, hiya,
};
