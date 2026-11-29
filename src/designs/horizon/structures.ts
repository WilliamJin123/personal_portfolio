// one small pastel structure per item, from its motif. origin = ground, height ~0.2-0.28
import * as THREE from 'three';
import { Kit, P, V, glow, lam, arrowGeo, rng, ss } from './kit';

export interface Structure { group: THREE.Group; h: number; tick(t: number): void }
type Builder = () => Structure;
const none = () => {};

// soft round base, sunk so its rim stays buried on the curve
const plinth = (k: Kit, r: number, c = P.paper) => k.cyl(r, r + 0.004, 0.024, V(0, -0.014, 0), c, 48);
const dashMat = (c: number, o = 0.6) => new THREE.LineDashedMaterial({ color: c, dashSize: 0.008, gapSize: 0.006, transparent: true, opacity: o });
const lineOf = (pts: THREE.Vector3[], mat: THREE.LineBasicMaterial | THREE.LineDashedMaterial) => {
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
  if (mat instanceof THREE.LineDashedMaterial) l.computeLineDistances();
  return l;
};

// autobrowse: page frames; a cursor replays a recorded path through them
const autobrowse: Builder = () => {
  const group = new THREE.Group(), k = new Kit();
  plinth(k, 0.15);
  const tops = [P.lilac, P.sky, P.rose, P.butter];
  const frames: THREE.Vector3[] = [];
  for (let i = 0; i < 4; i++) {
    const x = -0.09 + i * 0.06, z = (i % 2) * 0.035 - 0.03, h = 0.12 + i * 0.022, ry = -0.18;
    k.rbox(0.07, h, 0.008, V(x, 0.008, z), P.cream, ry, 0.004);
    k.rbox(0.07, 0.016, 0.0095, V(x, 0.008 + h - 0.016, z), tops[i], ry, 0.004);
    for (let j = 0; j < 3; j++) k.rbox(0.048 - j * 0.01, 0.007, 0.0098, V(x - 0.006 + j * 0.005, 0.008 + h - 0.04 - j * 0.017, z), j === 1 ? P.lav : P.paper, ry, 0.002);
    frames.push(V(x + 0.006, 0.008 + h * 0.55, z + 0.012));
  }
  k.build(group);
  const path = new THREE.CatmullRomCurve3([V(-0.12, 0.05, 0.03), ...frames, V(0.12, 0.19, 0.03)]);
  const pts = path.getPoints(80);
  group.add(lineOf(pts, dashMat(P.plum, 0.5)));
  const cur = new THREE.Mesh(arrowGeo(1.1), lam(P.ink));
  group.add(cur);
  return {
    group, h: 0.22,
    tick(t) {
      const u = (t * 0.045) % 1;
      // dwell on each frame: ease the parameter in steps
      const seg = u * 5, i = Math.floor(seg), f = seg - i, w = (i + ss(0.25, 0.85, f)) / 5;
      const p = path.getPointAt(Math.min(0.999, w));
      cur.position.set(p.x, p.y + 0.028, p.z + 0.008);
    },
  };
};

// food for good: a week grid of shifts, filled by weighted scores
const foodForGood: Builder = () => {
  const group = new THREE.Group(), k = new Kit();
  k.rbox(0.25, 0.022, 0.16, V(0, -0.014, 0), P.paper, 0, 0.008);
  const r = rng(7), cells: { x: number; z: number; h: number }[] = [];
  const cols = [P.rose, P.peach, P.coral, P.rose, P.peach];
  for (let c = 0; c < 7; c++) for (let w = 0; w < 4; w++) {
    const x = -0.1 + c * 0.033, z = -0.05 + w * 0.033;
    const h = 0.012 + Math.pow(r(), 1.4) * 0.07 + (w === 0 ? 0.03 : 0);
    if (c === 4 && w === 2) { cells.push({ x, z, h: 0.075 }); continue; }
    k.rbox(0.026, h, 0.026, V(x, 0.008, z), cols[(c + w) % 5], 0, 0.005);
  }
  // day header bars
  for (let c = 0; c < 7; c++) k.rbox(0.026, 0.006, 0.008, V(-0.1 + c * 0.033, 0.008, -0.078), c > 4 ? P.lilac : P.sky, 0, 0.002);
  k.build(group);
  const fill = new THREE.Mesh(new THREE.BoxGeometry(0.026, 1, 0.026), glow(0xf8de8e));
  fill.position.set(cells[0].x, 0.008, cells[0].z);
  group.add(fill);
  return {
    group, h: 0.13,
    tick(t) {
      const u = (t * 0.12) % 1;
      const h = Math.max(0.001, cells[0].h * ss(0.05, 0.6, u) * (1 - ss(0.88, 1, u)));
      fill.scale.y = h; fill.position.y = 0.008 + h / 2;
    },
  };
};

// backtrack: ring buffer of waveform, the last stretch lifted out
const backtrack: Builder = () => {
  const group = new THREE.Group(), k = new Kit();
  plinth(k, 0.13);
  k.torus(0.1, 0.008, V(0, 0.012, 0), P.lav);
  const n = 40, lift = new Kit();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, h = 0.018 + 0.07 * Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.31));
    const p = V(Math.cos(a) * 0.1, 0.012, Math.sin(a) * 0.1);
    if (i >= 6 && i < 13) { lift.rbox(0.012, h, 0.012, V(p.x, 0, p.z), P.butter, -a, 0.003); continue; }
    k.rbox(0.011, h, 0.011, p, i % 2 ? P.lilac : P.sky, -a, 0.003);
  }
  k.build(group);
  const lifted = lift.build();
  group.add(lifted);
  return {
    group, h: 0.2,
    tick(t) { lifted.position.y = 0.1 + Math.sin(t * 0.9) * 0.008; lifted.rotation.y = Math.sin(t * 0.4) * 0.05; },
  };
};

// solana sdk: two keys meet in a handshake; a light where they touch
function key(k: Kit, c: number, m: THREE.Matrix4) {
  const g = new Kit();
  g.torus(0.026, 0.009, V(0, 0, 0), c, 0);
  g.rod(V(0, 0.034, 0), V(0, 0.16, 0), 0.0065, c);
  g.rbox(0.022, 0.009, 0.008, V(0.012, 0.11, 0), c, 0, 0.002);
  g.rbox(0.016, 0.009, 0.008, V(0.009, 0.13, 0), c, 0, 0.002);
  for (const [mat, list] of g.parts) for (const geo of list) k.add(geo, mat, m);
}
const solana: Builder = () => {
  const group = new THREE.Group(), k = new Kit();
  plinth(k, 0.14);
  k.cyl(0.03, 0.034, 0.02, V(-0.085, 0.008, 0), P.cream);
  k.cyl(0.03, 0.034, 0.02, V(0.085, 0.008, 0), P.cream);
  key(k, P.lilac, new THREE.Matrix4().makeTranslation(-0.085, 0.056, 0).multiply(new THREE.Matrix4().makeRotationZ(-0.48)));
  key(k, P.sky, new THREE.Matrix4().makeTranslation(0.085, 0.056, 0).multiply(new THREE.Matrix4().makeRotationZ(0.48)).multiply(new THREE.Matrix4().makeRotationY(Math.PI)));
  k.build(group);
  const node = new THREE.Mesh(new THREE.IcosahedronGeometry(0.016, 3), glow(0xfbe39a));
  node.position.set(0, 0.198, 0);
  const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.028, 3), new THREE.MeshBasicMaterial({ color: 0xfff1c4, transparent: true, opacity: 0.35, depthWrite: false }));
  node.add(halo);
  group.add(node);
  return { group, h: 0.24, tick(t) { const s = 1 + Math.sin(t * 1.4) * 0.12; halo.scale.setScalar(s); } };
};

// csc: an answer tower; threads run back to stacks of policy slabs
const csc: Builder = () => {
  const group = new THREE.Group(), k = new Kit();
  plinth(k, 0.15);
  k.cyl(0.028, 0.034, 0.17, V(0, 0.008, 0), P.cream);
  k.cyl(0.036, 0.036, 0.01, V(0, 0.17, 0), P.lav);
  k.sph(0.04, V(0, 0.205, 0), P.butter, V(1, 0.62, 1));
  k.add(new THREE.ConeGeometry(0.012, 0.022, 12), P.butter, new THREE.Matrix4().makeRotationZ(0.6).setPosition(-0.03, 0.188, 0));
  const tops: THREE.Vector3[] = [];
  const at = [[-0.105, -0.02], [-0.05, 0.08], [0.06, 0.075], [0.11, -0.03]];
  at.forEach(([x, z], i) => {
    const n = 4 + ((i * 3) % 4);
    for (let j = 0; j < n; j++) k.rbox(0.046, 0.009, 0.034, V(x + (j % 2) * 0.003, 0.008 + j * 0.0105, z), j % 2 ? P.peach : P.rose, 0.3 * i, 0.002);
    tops.push(V(x, 0.008 + n * 0.0105 + 0.002, z));
  });
  k.build(group);
  const src = V(0, 0.19, 0);
  const curves = tops.map((p) => new THREE.QuadraticBezierCurve3(src, V((src.x + p.x) / 2, 0.22, (src.z + p.z) / 2), p));
  curves.forEach((c, i) => group.add(lineOf(c.getPoints(30), new THREE.LineBasicMaterial({ color: i % 2 ? P.rust : P.plum, transparent: true, opacity: i % 2 ? 0.8 : 0.45 }))));
  const dots = curves.map(() => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.0055, 2), glow(0xb4502f)); group.add(m); return m; });
  return {
    group, h: 0.25,
    tick(t) { dots.forEach((d, i) => { const u = ((t * 0.18 + i * 0.27) % 1); d.position.copy(curves[i].getPoint(1 - u)); d.visible = i % 2 === 1; }); },
  };
};

// tract: a commit DAG; a branch leaves and merges back
const tract: Builder = () => {
  const group = new THREE.Group(), k = new Kit();
  plinth(k, 0.12);
  const spine = [0.03, 0.068, 0.106, 0.144, 0.182, 0.22].map((y) => V(0, y, 0));
  const branch = [V(0.06, 0.09, 0.01), V(0.075, 0.13, 0.015), V(0.05, 0.165, 0.01)];
  k.rod(V(0, 0.008, 0), spine[spine.length - 1], 0.005, P.cream);
  const bpath = [spine[1], ...branch, spine[4]];
  for (let i = 0; i < bpath.length - 1; i++) k.rod(bpath[i], bpath[i + 1], 0.0045, P.cream);
  spine.slice(0, -1).forEach((p) => k.sph(0.017, p, P.lilac));
  branch.forEach((p) => k.sph(0.015, p, P.rose));
  // a second, abandoned branch
  k.rod(spine[2], V(-0.055, 0.135, -0.01), 0.004, P.cream);
  k.sph(0.013, V(-0.055, 0.135, -0.01), P.sky);
  k.build(group);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.019, 3), glow(0xf8dc8a));
  head.position.copy(spine[spine.length - 1]);
  group.add(head);
  return { group, h: 0.25, tick(t) { head.scale.setScalar(1 + Math.sin(t * 1.2) * 0.08); } };
};

// swarm rag: graph posts joined by trails; ants walk the strongest one
const swarm: Builder = () => {
  const group = new THREE.Group(), k = new Kit();
  plinth(k, 0.15);
  const r = rng(11);
  const nodes = [V(-0.1, 0, 0.03), V(-0.05, 0, -0.06), V(-0.02, 0, 0.06), V(0.03, 0, -0.01), V(0.06, 0, 0.08), V(0.1, 0, -0.05), V(-0.11, 0, -0.06)];
  nodes.forEach((n, i) => { n.y = 0.04 + r() * 0.12; k.cyl(0.004, 0.006, n.y, V(n.x, 0.008, n.z), P.cream, 10); k.sph(0.014, V(n.x, n.y + 0.012, n.z), i % 2 ? P.sky : P.lilac); n.y += 0.012; });
  const edges = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 5], [3, 4], [4, 5], [6, 1], [6, 0], [2, 4]];
  const best = [0, 2, 3, 5];
  k.build(group);
  const thin = new THREE.LineBasicMaterial({ color: P.plum, transparent: true, opacity: 0.35 });
  edges.forEach(([a, b]) => group.add(lineOf([nodes[a], nodes[b]], thin)));
  const trail = new THREE.CatmullRomCurve3(best.map((i) => nodes[i]), false, 'catmullrom', 0.1);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(trail, 60, 0.0028, 6), glow(P.rust)));
  const ants = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.0048, 1), lam(P.ink)); group.add(m); return m; });
  return {
    group, h: 0.2,
    tick(t) { ants.forEach((a, i) => { const u = (t * 0.05 + i / ants.length) % 1; a.position.copy(trail.getPointAt(u)); a.position.y += 0.005; }); },
  };
};

// kan-cppn: an easel; the canvas paints itself from (x, y, r)
const kan: Builder = () => {
  const group = new THREE.Group(), k = new Kit();
  plinth(k, 0.12);
  k.rod(V(-0.06, 0.008, 0.0), V(-0.014, 0.26, -0.006), 0.004, P.bark);
  k.rod(V(0.06, 0.008, 0.0), V(0.014, 0.26, -0.006), 0.004, P.bark);
  k.rod(V(0, 0.008, -0.08), V(0, 0.24, -0.012), 0.004, P.bark);
  k.rbox(0.13, 0.008, 0.02, V(0, 0.07, 0.022), P.bark, 0, 0.002);
  k.rbox(0.172, 0.135, 0.01, V(0, 0.08, 0.012), P.cream, 0, 0.004);
  k.build(group);
  const uT = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vUv; uniform float uT;
      void main(){ vec2 p = (vUv - .5) * vec2(2.4, 1.8); float r = length(p);
        float a = sin(p.x*2.1 + sin(p.y*3.3 + uT*.25)*1.2 + r*1.7);
        float b = sin(p.y*2.6 - r*3.1 + cos(p.x*1.9 - uT*.2));
        float c = sin(r*4.2 - a*1.3 + b);
        vec3 col = mix(vec3(.96,.76,.72), vec3(.78,.71,.90), .5+.5*a);
        col = mix(col, vec3(.97,.86,.55), smoothstep(.2,.9,b)*.6);
        col = mix(col, vec3(.70,.84,.92), smoothstep(.3,1.,c)*.5);
        gl_FragColor = vec4(col, 1.); }`,
  });
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(0.152, 0.115), mat);
  canvas.position.set(0, 0.148, 0.018);
  group.add(canvas);
  return { group, h: 0.27, tick(t) { uT.value = t; } };
};

// stitch: clips slide on a timeline under an agent cursor; a preview screen behind
const stitch: Builder = () => {
  const group = new THREE.Group(), k = new Kit();
  k.rbox(0.27, 0.03, 0.1, V(0, -0.016, 0.02), P.paper, 0, 0.008);
  k.rbox(0.25, 0.004, 0.022, V(0, 0.014, 0.0), P.lav, 0, 0.002);
  k.rbox(0.25, 0.004, 0.022, V(0, 0.014, 0.035), P.lav, 0, 0.002);
  // preview monitor
  k.rod(V(0, 0.008, -0.05), V(0, 0.09, -0.05), 0.005, P.plum);
  k.rbox(0.17, 0.11, 0.012, V(0, 0.08, -0.05), P.cream, 0, 0.005);
  k.rbox(0.15, 0.09, 0.004, V(0, 0.09, -0.043), P.sky, 0, 0.002);
  k.sph(0.022, V(-0.03, 0.14, -0.04), P.butter, V(1, 1, 0.2));
  k.rbox(0.08, 0.025, 0.004, V(0.025, 0.093, -0.041), P.sage, 0, 0.002);
  k.build(group);
  const clips = [[0.06, P.rose, 0], [0.045, P.butter, 0], [0.07, P.lilac, 0], [0.05, P.peach, 1], [0.08, P.mint, 1]] as const;
  const meshes = clips.map(([w, c, row]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.014, 0.018), lam(c));
    m.position.set(0, 0.024, row ? 0.035 : 0); group.add(m); return { m, w, row };
  });
  const head = new Kit();
  head.rbox(0.004, 0.06, 0.004, V(0, 0, 0), P.rust, 0, 0.001);
  head.add(new THREE.ConeGeometry(0.008, 0.012, 3), glow(P.rust), new THREE.Matrix4().makeRotationX(Math.PI).setPosition(0, 0.066, 0));
  const ph = head.build(); ph.position.set(0, 0.016, 0.018); group.add(ph);
  const cur = new THREE.Mesh(arrowGeo(1.0), lam(P.ink)); group.add(cur);
  return {
    group, h: 0.2,
    tick(t) {
      let x0 = -0.12, x1 = -0.12;
      const slide = ss(0.3, 0.7, (Math.sin(t * 0.35) + 1) / 2) * 0.04;
      meshes.forEach((c, i) => {
        const at = c.row ? x1 : x0;
        const dx = i === 1 ? slide : 0;
        c.m.position.x = at + c.w / 2 + dx;
        if (c.row) x1 += c.w + 0.006; else x0 += c.w + 0.006 + (i === 1 ? 0.04 : 0);
      });
      ph.position.x = -0.12 + ((t * 0.03) % 1) * 0.24;
      cur.position.set(meshes[1].m.position.x + 0.005, 0.07 + Math.sin(t * 0.7) * 0.004, 0.012);
    },
  };
};

// hiya: a mast; rings leave its tip, the carrier bent by a modulator
const hiya: Builder = () => {
  const group = new THREE.Group(), k = new Kit();
  plinth(k, 0.11);
  k.cyl(0.006, 0.016, 0.2, V(0, 0.008, 0), P.lilac, 16);
  for (const y of [0.06, 0.11, 0.155]) k.rod(V(-0.035 + y * 0.12, y, 0), V(0.035 - y * 0.12, y, 0), 0.0035, P.lav);
  k.rod(V(-0.03, 0.06, 0), V(0, 0.155, 0), 0.0025, P.lav);
  k.rod(V(0.03, 0.06, 0), V(0, 0.155, 0), 0.0025, P.lav);
  k.build(group);
  const tip = new THREE.Mesh(new THREE.IcosahedronGeometry(0.014, 3), glow(0xf8dc8a)); tip.position.y = 0.215; group.add(tip);
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 128; i++) { const a = (i / 128) * Math.PI * 2; const r = 1 + 0.16 * Math.sin(6 * a + 1.8 * Math.sin(2 * a)); pts.push(V(Math.cos(a) * r, 0, Math.sin(a) * r)); }
  const ringGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 128, 0.06, 5, true);
  const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: P.coral, transparent: true, depthWrite: false })); m.position.y = 0.215; group.add(m); return m; });
  return {
    group, h: 0.24,
    tick(t) {
      rings.forEach((m, i) => {
        const u = (t * 0.16 + i / 3) % 1, s = 0.02 + u * 0.1;
        m.scale.set(s, s, s); m.position.y = 0.215 + u * 0.03;
        (m.material as THREE.MeshBasicMaterial).opacity = Math.sin(u * Math.PI) * 0.8;
      });
    },
  };
};

// batch: a layered recipe; version chains fork out and fold back in
const batch: Builder = () => {
  const group = new THREE.Group(), k = new Kit();
  plinth(k, 0.13);
  k.cyl(0.085, 0.088, 0.05, V(0, 0.008, 0), P.cream, 40);
  k.torus(0.086, 0.006, V(0, 0.058, 0), P.rose);
  k.cyl(0.062, 0.064, 0.045, V(0, 0.058, 0), P.rose, 40);
  k.torus(0.062, 0.006, V(0, 0.103, 0), P.cream);
  k.cyl(0.04, 0.042, 0.04, V(0, 0.103, 0), P.butter, 40);
  k.sph(0.013, V(0, 0.155, 0), P.coral);
  for (const side of [-1, 1]) {
    const c = new THREE.QuadraticBezierCurve3(V(side * 0.075, 0.035, 0.03), V(side * 0.19, 0.12, 0.03), V(side * 0.035, 0.13, 0.025));
    for (let i = 0; i <= 8; i++) k.sph(0.009, c.getPoint(i / 8), i % 2 ? P.lilac : P.sky);
  }
  k.build(group);
  return { group, h: 0.17, tick: none };
};

// volleyclip: a long film strip; the matching plays lifted out
const volley: Builder = () => {
  const group = new THREE.Group(), k = new Kit();
  plinth(k, 0.15);
  const n = 9, R = 0.16, lifted = new Kit(), cols = [P.sky, P.mint, P.peach, P.lav];
  for (let i = 0; i < n; i++) {
    const a = (i - (n - 1) / 2) * 0.17, x = Math.sin(a) * R, z = Math.cos(a) * R - R - 0.01;
    const kk = i === 2 || i === 6 ? lifted : k;
    const y = kk === lifted ? 0 : 0.06;
    kk.rbox(0.03, 0.052, 0.006, V(x, y, z), P.ink, -a, 0.002);
    kk.rbox(0.024, 0.036, 0.007, V(x, y + 0.008, z), kk === lifted ? P.butter : cols[i % 4], -a, 0.002);
  }
  k.rod(V(-0.11, 0.008, -0.05), V(-0.11, 0.07, -0.05), 0.005, P.plum);
  k.rod(V(0.11, 0.008, -0.05), V(0.11, 0.07, -0.05), 0.005, P.plum);
  k.build(group);
  const lg = lifted.build(); lg.position.set(0, 0.075, 0.07); group.add(lg);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.02, 24, 16), lam(P.butter)); group.add(ball);
  return {
    group, h: 0.22,
    tick(t) {
      lg.position.y = 0.075 + Math.sin(t * 0.8) * 0.006;
      const u = (t * 0.45) % 1; ball.position.set(0.075, 0.03 + Math.sin(u * Math.PI) * 0.15, 0.06); ball.rotation.x = t;
    },
  };
};

// lab: a small lab block; a gear turns on the roof
function gearGeo(r: number, teeth: number, w: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2, a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2, rr = i % 2 ? r * 0.82 : r;
    if (i === 0) s.moveTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    s.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr); s.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
  }
  const hole = new THREE.Path(); hole.absarc(0, 0, r * 0.32, 0, Math.PI * 2, true); s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
}
const lab: Builder = () => {
  const group = new THREE.Group(), k = new Kit();
  plinth(k, 0.13);
  k.rbox(0.16, 0.09, 0.1, V(0, 0.008, 0), P.cream, 0, 0.008);
  k.rbox(0.17, 0.012, 0.11, V(0, 0.098, 0), P.peach, 0, 0.004);
  for (let i = 0; i < 4; i++) k.rbox(0.022, 0.03, 0.004, V(-0.054 + i * 0.036, 0.045, 0.05), P.sky, 0, 0.002);
  k.rbox(0.026, 0.04, 0.004, V(0, 0.008, 0.05), P.lilac, 0, 0.002);
  k.cyl(0.006, 0.006, 0.03, V(0.03, 0.11, 0), P.plum, 10);
  k.build(group);
  const g = new THREE.Mesh(gearGeo(0.05, 12, 0.012), lam(P.lilac)); g.position.set(0.03, 0.17, -0.006); group.add(g);
  const g2 = new THREE.Mesh(gearGeo(0.026, 8, 0.012), lam(P.butter)); g2.position.set(-0.035, 0.143, -0.006); group.add(g2);
  return { group, h: 0.23, tick(t) { g.rotation.z = t * 0.25; g2.rotation.z = -t * 0.25 * (12 / 8) + 0.2; } };
};

// full stack: three stacked floors, front to back
const stackB: Builder = () => {
  const group = new THREE.Group(), k = new Kit();
  plinth(k, 0.13);
  const fl = [[0.17, 0.06, 0.12, P.sky], [0.13, 0.055, 0.095, P.lilac], [0.09, 0.05, 0.07, P.rose]] as const;
  let y = 0.008;
  fl.forEach(([w, h, d, c]) => {
    k.rbox(w, h, d, V(0, y, 0), c, 0, 0.008);
    for (let i = 0; i < Math.round(w / 0.03); i++) k.rbox(0.014, h * 0.4, 0.004, V(-w / 2 + 0.02 + i * 0.03, y + h * 0.3, d / 2), P.cream, 0, 0.002);
    y += h;
  });
  k.rod(V(0, y, 0), V(0, y + 0.04, 0), 0.0025, P.plum);
  k.build(group);
  const tip = new THREE.Mesh(new THREE.IcosahedronGeometry(0.008, 2), glow(0xf8dc8a)); tip.position.y = y + 0.044; group.add(tip);
  return { group, h: y + 0.05, tick: none };
};

export const BUILDERS: Record<string, Builder> = {
  autobrowse, 'food-for-good': foodForGood, backtrack, 'solana-sdk': solana, csc, tract, 'swarm-rag': swarm,
  'kan-cppn': kan, stitch, hiya, batch, volleyclip: volley, 'ualberta-energy-mechatronics-lab': lab, 'jindon-international': stackB,
};
