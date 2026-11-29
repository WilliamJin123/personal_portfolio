// one toy building per stop, built from its motif. units: 1 = 0.01 world, y up, front = +z, footprint r <= 9
import * as THREE from 'three';
import { C, Kit, V, mat, mesh, rng } from './kit';

export interface Building { group: THREE.Group; tick(t: number): void; h: number }
const still = () => {};

// short capsules along a curve: a toy dashed line
export function dashes(curve: THREE.Curve<THREE.Vector3>, n: number, r: number, c: number, fill = 0.55) {
  const len = curve.getLength() / n * fill;
  const g = new THREE.CapsuleGeometry(r, len, 3, 6);
  const im = new THREE.InstancedMesh(g, mat(c), n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), one = V(1, 1, 1);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    q.setFromUnitVectors(up, curve.getTangentAt(u));
    im.setMatrixAt(i, m.compose(curve.getPointAt(u), q, one));
  }
  im.castShadow = false;
  return im;
}

// pointer arrow, extruded, tip at origin pointing up-left
export function cursorGeo(s = 1) {
  const p = [[0, 0], [0, -7], [1.7, -5.4], [2.9, -8.1], [4.1, -7.6], [2.9, -5], [5.1, -5]].map(([x, y]) => new THREE.Vector2(x * s, y * s));
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(p), { depth: 0.8 * s, bevelEnabled: true, bevelThickness: 0.2 * s, bevelSize: 0.2 * s, bevelSegments: 2 });
  g.translate(0, 0, -0.4 * s);
  return g;
}
const lot = (k: Kit, r = 9, c = 0xf6e9d2) => k.cyl(r, r + 0.3, 1.6, 0, -1.5, 0, c, 40);

// autobrowse: a row of townhouses (page frames); a cursor hops roof to roof on a recorded path
function autobrowse(): Building {
  const k = new Kit(); lot(k);
  const hs = [7, 9.5, 6, 8.5], roofs = [C.coral, C.butter, C.lilac, C.sky], tops: THREE.Vector3[] = [];
  hs.forEach((h, i) => {
    const x = -5.4 + i * 3.6, z = (i % 2) * 1 - 0.5, w = 3.4, d = 5;
    k.box(w, h, d, x, 0, z, C.cream, 0.35);
    k.gable(d + 0.4, 2.6, w + 0.5, x, h, z, roofs[i], Math.PI / 2);
    k.windows(2, Math.floor((h - 1.5) / 2.2), 0.8, 1.1, x - 0.75, 1.6, z + d / 2, 1.5, 2.2);
    tops.push(V(x, h + 4.4, z));
  });
  const g = k.build();
  const curve = new THREE.CatmullRomCurve3([V(-8, 6, 2), ...tops, V(8, 7, 1.5)], false, 'centripetal');
  g.add(dashes(curve, 22, 0.16, C.plum, 0.45));
  const cur = mesh(cursorGeo(0.42), C.plum);
  g.add(cur);
  return {
    group: g, h: 14,
    tick(t) {
      const u = (t * 0.09) % 1, p = curve.getPointAt(u);
      const hop = Math.abs(Math.sin(u * Math.PI * 5)) * 0.9;
      cur.position.set(p.x, p.y + 1.6 + hop, p.z + 0.5);
    },
  };
}

// Food For Good: a market hall; its week grid of windows fills shift by shift
function foodForGood(): Building {
  const k = new Kit(); lot(k);
  k.box(15, 7, 8, 0, 0, -0.5, C.cream, 0.4);
  k.gable(15.8, 4, 9, 0, 7, -0.5, C.coral);
  k.box(2.4, 3.2, 0.5, 5.8, 0, 3.5, C.ink, 0.2); // door
  k.box(3.4, 0.5, 1.6, 5.8, 3.4, 4, C.butter, 0.2); // canopy
  const g = k.build();
  const tile = new THREE.InstancedMesh(new THREE.BoxGeometry(1.35, 1.2, 0.4), mat(0xffffff), 21);
  const m = new THREE.Matrix4(), cols: THREE.Color[] = [];
  const off = new THREE.Color(0xe7d6bd), on = [C.butter, C.coral, C.mint, C.lilac].map((c) => new THREE.Color(c));
  for (let d = 0; d < 7; d++) for (let r = 0; r < 3; r++) {
    const i = d * 3 + r;
    tile.setMatrixAt(i, m.makeTranslation(-6.6 + d * 1.75, 1.6 + r * 1.65, 3.55));
    tile.setColorAt(i, off); cols.push(on[(d + r * 2) % 4]);
  }
  const r = rng(4), order = Array.from({ length: 21 }, (_, i) => i).sort(() => r() - 0.5);
  g.add(tile);
  let shown = -1;
  return {
    group: g, h: 11,
    tick(t) {
      const n = Math.floor((t * 2.2) % 30); // 21 fills, then a short hold
      if (n === shown) return; shown = n;
      order.forEach((idx, j) => tile.setColorAt(idx, j < n ? cols[idx] : off));
      tile.instanceColor!.needsUpdate = true;
    },
  };
}

// Backtrack: a rotunda ringed by waveform pillars; the last stretch lifts out of the ring
function backtrack(): Building {
  const k = new Kit(); lot(k);
  k.cyl(3.6, 3.8, 5.5, 0, 0, 0, C.cream, 32);
  k.dome(3.9, 0, 5.4, 0, C.lilac, 0.85);
  k.ball(0.6, 0, 9, 0, C.butter);
  k.box(1.6, 2.6, 0.6, 0, 0, 3.55, C.ink, 0.2);
  k.cyl(8.2, 8.2, 0.4, 0, 0, 0, C.cream, 48);
  const N = 30, lift = new Kit();
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + 0.6, h = 1 + 2.8 * Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.31) + 0.25 * Math.sin(i * 2.3));
    const dst = i >= N - 6 ? lift : k;
    dst.box(0.9, h, 0.9, Math.sin(a) * 6.6, 0.4, Math.cos(a) * 6.6, i >= N - 6 ? C.coral : C.sky, 0.3, a);
  }
  const g = k.build(), up = lift.build();
  g.add(up);
  return { group: g, h: 11, tick(t) { up.position.y = 3.2 + Math.sin(t * 1.3) * 0.5; } };
}

// key: bow ring, shaft, two teeth. tip at origin, pointing +x
function key(c: number) {
  const k = new Kit();
  k.add(new THREE.TorusGeometry(1.1, 0.38, 10, 24), c, new THREE.Matrix4().makeTranslation(-5.2, 0, 0));
  k.rod(V(-4.1, 0, 0), V(0, 0, 0), 0.32, c, 10);
  k.box(0.5, 1.1, 0.5, -0.5, -1.1, 0, c, 0.15).box(0.5, 0.8, 0.5, -1.5, -0.8, 0, c, 0.15);
  return k.build();
}

// Solana Swift SDK: two towers each hold up a key; the keys meet over the bridge
function solana(): Building {
  const k = new Kit(); lot(k);
  k.cyl(2.2, 2.4, 9, -4.6, 0, 0, C.cream, 28).cyl(0, 2.9, 3.6, -4.6, 9, 0, C.lilac, 28);
  k.cyl(2.2, 2.4, 8, 4.6, 0, 0, C.cream, 28).cyl(0, 2.9, 3.4, 4.6, 8, 0, C.butter, 28);
  k.windows(1, 3, 0.8, 1.2, -4.6, 2, 2.25, 0, 2.4).windows(1, 2, 0.8, 1.2, 4.6, 2, 2.25, 0, 2.4);
  // arched bridge
  const arch = new THREE.Shape();
  arch.moveTo(-2.6, 0); arch.lineTo(2.6, 0); arch.lineTo(2.6, -2.4); arch.absarc(0, -2.4, 1.6, 0, Math.PI, false); arch.lineTo(-2.6, -2.4); arch.lineTo(-2.6, 0);
  k.add(new THREE.ExtrudeGeometry(arch, { depth: 2, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 2 }), C.coral, new THREE.Matrix4().makeTranslation(0, 6.6, -1));
  // stems from each roof up to its key
  k.rod(V(-4.6, 12.4, 0), V(-4.6, 14.6, 0), 0.22, C.plum).rod(V(4.6, 11.2, 0), V(4.6, 14.6, 0), 0.22, C.plum);
  const g = k.build();
  const a = key(C.butter), b = key(C.lilac);
  b.rotation.y = Math.PI;
  a.position.set(-0.4, 15.4, 0); b.position.set(0.4, 15.4, 0);
  const glow = mesh(new THREE.SphereGeometry(0.75, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff1c4 }), false);
  glow.position.set(0, 15.4, 0);
  g.add(a, b, glow);
  return {
    group: g, h: 17,
    tick(t) {
      const s = Math.max(0, Math.sin(t * 0.9)) * 1.1;
      a.position.x = 0.4 - s; b.position.x = -0.4 + s;
      glow.scale.setScalar(Math.max(0.01, 1 - s * 1.2));
    },
  };
}

// policy chatbot: a library; soft threads run from its answer back to stacks of source pages
function csc(): Building {
  const k = new Kit(); lot(k);
  k.box(11, 0.8, 8, 0, 0, 0, C.cream2, 0.2).box(10, 0.8, 7, 0, 0.8, 0, C.cream2, 0.2);
  k.box(8, 5.2, 4.6, 0, 1.6, -0.6, C.cream, 0.3);
  for (let i = 0; i < 4; i++) k.cyl(0.5, 0.55, 5.2, -3.3 + i * 2.2, 1.6, 2.5, C.cream, 16);
  k.box(9.2, 0.9, 6.6, 0, 6.8, 0, C.butter, 0.25);
  k.gable(6.6, 2.4, 9.2, 0, 7.7, 0, C.butter, Math.PI / 2);
  const stacks = [V(-7, 0, -3.5), V(7, 0, -2.5), V(6.2, 0, 4.6)], pal = [C.lilac, C.coral, C.sky, C.mint];
  stacks.forEach((p, s) => { for (let j = 0; j < 4 - (s % 2); j++) k.box(2.6, 0.62, 1.9, p.x, j * 0.62, p.z, pal[(j + s) % 4], 0.15, (j % 2) * 0.25 - 0.1); });
  const top = V(0, 10.3, 0);
  stacks.forEach((p) => {
    const e = p.clone().setY((4 - 0.2) * 0.62);
    k.tube([top, top.clone().lerp(e, 0.5).setY(9.4), e], 0.12, C.coral, 24);
  });
  k.ball(0.55, 0, 10.3, 0, C.coral);
  return { group: k.build(), h: 11, tick: still };
}

// Tract: a tower of commit rings; a branch tower splits off and merges back
function tract(): Building {
  const k = new Kit(); lot(k);
  const mx = -2.4, bx = 4.4;
  k.cyl(1.1, 1.1, 13, mx, 0, 0, C.lilac, 16);
  for (let j = 0; j < 6; j++) k.cyl(2.8, 2.8, 1.1, mx, 0.4 + j * 2.2, 0, j === 5 ? C.coral : C.cream, 28);
  k.cyl(0, 1.4, 2, mx, 13, 0, C.coral, 20);
  k.cyl(0.8, 0.8, 8.8, bx, 0, 0.6, C.sky, 14);
  for (let j = 0; j < 3; j++) k.cyl(2, 2, 1, bx, 3.6 + j * 2.2, 0.6, C.cream, 24);
  k.rod(V(mx + 2.5, 3.1, 0.2), V(bx - 1.8, 4.3, 0.5), 0.4, C.butter);
  k.rod(V(bx - 1.8, 8.7, 0.5), V(mx + 2.5, 11.9, 0.2), 0.4, C.butter);
  return { group: k.build(), h: 15, tick: still };
}

// Swarm RAG: an ant mound among huts; ants walk the strongest trail
function swarm(): Building {
  const k = new Kit(); lot(k, 9.2);
  k.dome(3.6, 0, 0, 0, C.peach, 1.05).ball(0.9, 0, 0.6, 3.4, C.ink, 1, 0.8, 0.5);
  const R = rng(11), huts = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + 0.3 + (R() - 0.5) * 0.4, r = 6.2 + (R() - 0.5) * 1.4; return V(Math.sin(a) * r, 0, Math.cos(a) * r); });
  const roof = [C.coral, C.butter, C.lilac, C.sky, C.mint, C.butter];
  huts.forEach((p, i) => { k.cyl(0.95, 1.05, 1.5, p.x, 0, p.z, C.cream, 16).cyl(0, 1.35, 1.4, p.x, 1.5, p.z, roof[i], 16); });
  const edges = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 3], [1, 4]];
  edges.forEach(([a, b]) => k.rod(huts[a].clone().setY(0.2), huts[b].clone().setY(0.2), 0.14, C.cream, 6));
  const trail = new THREE.CatmullRomCurve3([0, 1, 4, 5].map((i) => huts[i].clone().setY(0.35)), true, 'catmullrom', 0.2);
  k.tube(trail.getSpacedPoints(80), 0.22, C.coral, 120);
  const g = k.build();
  const n = 9, ants = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.22, 0.5, 2, 6), mat(C.ink), n);
  g.add(ants);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), one = V(1, 1, 1), p = V();
  return {
    group: g, h: 6,
    tick(t) {
      for (let i = 0; i < n; i++) {
        const u = (t * 0.03 + i / n) % 1;
        trail.getPointAt(u, p); p.y += 0.35;
        q.setFromUnitVectors(up, trail.getTangentAt(u));
        ants.setMatrixAt(i, m.compose(p, q, one));
      }
      ants.instanceMatrix.needsUpdate = true;
    },
  };
}

// KAN-CPPN: a painter's atelier; its skylight and easel show a smooth spline-like colour field
const fieldMat = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 } },
  vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform float uT; varying vec2 vU;
    void main(){
      vec2 p = vU * 2. - 1.; float r = length(p);
      float a = sin(p.x * 2.4 + uT * .4) * cos(p.y * 1.9 - r * 2.2) + .5 * sin(r * 4. - uT * .3);
      float b = cos(p.y * 2.7 + p.x * 1.3 + uT * .25);
      vec3 c1 = vec3(.95,.62,.53), c2 = vec3(.97,.84,.5), c3 = vec3(.77,.7,.91), c4 = vec3(.64,.83,.76);
      vec3 col = mix(mix(c1, c2, smoothstep(-.8,.8,a)), mix(c3, c4, smoothstep(-.8,.8,a)), smoothstep(-.9,.9,b));
      gl_FragColor = vec4(col, 1.);
      #include <colorspace_fragment>
    }`,
});
function kan(): Building {
  const k = new Kit(); lot(k);
  k.box(10, 4.6, 7, -1.2, 0, -1, C.cream, 0.35);
  k.box(1.8, 2.8, 0.5, -3.2, 0, 2.5, C.ink, 0.2).windows(2, 1, 1.2, 1.4, -0.4, 1.6, 2.5, 2.2, 0);
  // easel legs
  k.rod(V(5.4, 0, 4.8), V(6.2, 5.6, 3.6), 0.18, C.bark).rod(V(7.2, 0, 4.8), V(6.4, 5.6, 3.6), 0.18, C.bark).rod(V(6.3, 0, 2.4), V(6.3, 5.2, 3.6), 0.18, C.bark);
  k.box(3.4, 0.3, 0.6, 6.3, 1.7, 4.3, C.bark, 0.1);
  const g = k.build();
  const sky = mesh(new THREE.PlaneGeometry(10.4, 7.6), fieldMat);
  sky.rotation.x = -Math.PI / 2 + 0.42; sky.position.set(-1.2, 6.2, -1);
  const frame = mesh(new THREE.BoxGeometry(10.8, 0.4, 8), C.lilac); frame.rotation.x = 0.42; frame.position.set(-1.2, 6.0, -1.08);
  const canvas = mesh(new THREE.PlaneGeometry(3.6, 3), fieldMat);
  canvas.position.set(6.3, 3.5, 4.12); canvas.rotation.x = -0.32;
  g.add(sky, frame, canvas);
  return { group: g, h: 9, tick(t) { fieldMat.uniforms.uT.value = t; } };
}

// Stitch: a cinema; clips slide along its marquee timeline under an agent cursor
function stitch(): Building {
  const k = new Kit(); lot(k);
  k.box(15, 5.6, 6.5, 0, 0, -1, C.cream, 0.4);
  k.box(15.6, 0.8, 7.1, 0, 5.6, -1, C.coral, 0.3);
  k.box(13.6, 2.2, 0.5, 0, 2.9, 2.3, C.plum, 0.25);
  k.box(2.6, 2.2, 0.4, 0, 0, 2.3, C.ink, 0.2);
  k.box(4, 3, 0.8, 0, 6.4, -1, C.butter, 0.4);
  const g = k.build();
  const ws = [2.2, 3.2, 1.6, 2.6, 2], pal = [C.butter, C.sky, C.coral, C.mint, C.lilac];
  const clips = ws.map((w, i) => { const c = mesh(new THREE.BoxGeometry(w, 1.4, 0.5), pal[i]); c.position.set(0, 3.3, 2.7); g.add(c); return c; });
  const total = ws.reduce((a, b) => a + b + 0.3, 0);
  const cur = mesh(cursorGeo(0.3), C.cream); cur.position.z = 3.2; g.add(cur);
  return {
    group: g, h: 8,
    tick(t) {
      let x = -((t * 0.9) % total);
      clips.forEach((c, i) => {
        let cx = x + ws[i] / 2; while (cx < -6.4 + 0) cx += total;
        c.position.x = cx - 0.2; c.visible = cx - ws[i] / 2 > -6.6 && cx + ws[i] / 2 < 6.6;
        x += ws[i] + 0.3;
      });
      cur.position.x = Math.sin(t * 0.5) * 4.5; cur.position.y = 3.1 + Math.abs(Math.sin(t * 1.6)) * 0.3;
    },
  };
}

// Hiya: a bandstand whose roof is an FM wave, a carrier bent by a modulator
function hiya(): Building {
  const k = new Kit(); lot(k);
  k.cyl(6.6, 7, 0.9, 0, 0, 0, C.cream, 40);
  k.cyl(0.3, 0.3, 4, 6.4, 0.9, -4, C.plum, 8);
  const g = k.build();
  const geo = new THREE.PlaneGeometry(14, 7, 120, 1); geo.rotateX(-Math.PI / 2);
  const roof = mesh(geo, new THREE.MeshStandardMaterial({ color: C.coral, roughness: 0.8, side: THREE.DoubleSide }));
  roof.position.y = 7; g.add(roof);
  const pos = geo.attributes.position as THREE.BufferAttribute, xs = Float32Array.from({ length: pos.count }, (_, i) => pos.getX(i));
  // posts stretch to meet the moving roof
  const postGeo = new THREE.CylinderGeometry(0.32, 0.32, 1, 10).translate(0, 0.5, 0);
  const posts = [-5.4, -1.8, 1.8, 5.4].flatMap((x) => [2.4, -2.4].map((z) => { const m = mesh(postGeo, C.cream); m.position.set(x, 0.9, z); g.add(m); return m; }));
  const wave = (x: number, t: number, I: number) => 0.9 * Math.sin(x * 0.9 + I * Math.sin(x * 0.45 + t * 0.8));
  const rings = [0, 1, 2].map(() => { const r = mesh(new THREE.TorusGeometry(1, 0.12, 6, 28), C.lilac, false); r.rotation.x = Math.PI / 2; r.position.set(6.4, 5, -4); g.add(r); return r; });
  return {
    group: g, h: 9,
    tick(t) {
      const I = 1.6 + Math.sin(t * 0.6) * 1.2;
      for (let i = 0; i < pos.count; i++) pos.setY(i, wave(xs[i], t, I));
      pos.needsUpdate = true; geo.computeVertexNormals();
      for (const p of posts) p.scale.y = 7 - 0.9 + wave(p.position.x, t, I);
      rings.forEach((r, i) => { const u = (t * 0.35 + i / 3) % 1; r.scale.setScalar(0.4 + u * 2.2); r.position.y = 5.1 + u * 0.8; r.visible = u < 0.92; });
    },
  };
}

// Batch: a bakery; its stepping-stone path forks into variants and folds back
function batch(): Building {
  const k = new Kit(); lot(k);
  k.box(9, 6, 6.6, -0.5, 0, -2, C.cream, 0.4);
  k.gable(9.6, 3.4, 7.4, -0.5, 6, -2, C.lilac);
  k.box(1.4, 4, 1.4, 2.2, 6.6, -3.2, C.coral, 0.25);
  for (let i = 0; i < 6; i++) k.box(1.3, 0.3, 1.8, -3.6 + i * 1.3, 3.6, 1.95, i % 2 ? C.cream : C.coral, 0.1);
  k.box(2, 2.8, 0.4, 1.8, 0, 1.35, C.ink, 0.2).box(3.6, 1.8, 0.4, -2.6, 1.2, 1.35, C.sky, 0.2);
  const stones = [V(1.8, 0, 2.6), V(1.8, 0, 4)];
  const fork = (sx: number) => [V(1.8 + sx * 1.3, 0, 5.3), V(1.8 + sx * 2.3, 0, 6.6), V(1.8 + sx * 1.3, 0, 7.8)];
  [...stones, ...fork(-1), ...fork(1), V(1.8, 0, 8.7)].forEach((p) => k.cyl(0.62, 0.66, 0.3, p.x, 0, p.z, C.cream, 16));
  const g = k.build();
  const puffs = [0, 1, 2].map(() => { const p = mesh(new THREE.SphereGeometry(0.9, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xfff6ea, emissiveIntensity: 0.3 }), false); g.add(p); return p; });
  return {
    group: g, h: 12,
    tick(t) { puffs.forEach((p, i) => { const u = (t * 0.22 + i / 3) % 1; p.position.set(2.2 + u * 1.4, 11 + u * 4, -3.2); p.scale.setScalar(0.5 + u * 0.9 - u * u * 0.6); }); },
  };
}

// VolleyClip: a little arena ringed by a film strip; matching plays stand out of it
function volleyclip(): Building {
  const k = new Kit(); lot(k);
  const prof = [V(4, 0), V(7.6, 0), V(7.6, 2.8), V(7, 2.8), V(7, 2.1), V(6.2, 2.1), V(6.2, 1.4), V(5.4, 1.4), V(5.4, 0.7), V(4, 0.7)].map((v) => new THREE.Vector2(v.x, v.y));
  k.add(new THREE.LatheGeometry(prof, 48), C.sky);
  k.box(6.4, 0.3, 3.8, 0, 0, 0, C.peach, 0.1);
  k.cyl(0.14, 0.14, 2.4, 0, 0.3, 2, C.cream, 8).cyl(0.14, 0.14, 2.4, 0, 0.3, -2, C.cream, 8);
  k.box(0.12, 0.9, 4, 0, 1.75, 0, C.cream, 0.04);
  const n = 32;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, hit = i % 7 === 2 || i % 11 === 5;
    k.box(1.1, hit ? 2 : 1.3, 0.3, Math.sin(a) * 7.75, 2.8, Math.cos(a) * 7.75, hit ? C.coral : C.cream, 0.1, a);
  }
  const g = k.build();
  const ball = mesh(new THREE.SphereGeometry(0.5, 16, 12), C.butter); g.add(ball);
  return {
    group: g, h: 6,
    tick(t) { const u = (t * 0.45) % 2, s = u < 1 ? u : 2 - u; ball.position.set(-2.4 + s * 4.8, 1 + Math.sin(s * Math.PI) * 3.2, 0.3); },
  };
}

// UAlberta Energy Mechatronics Lab: a saw-tooth workshop and a wind turbine
function lab(): Building {
  const k = new Kit(); lot(k);
  k.box(9.4, 4, 7, -2.4, 0, -0.5, C.cream, 0.35);
  const tooth = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(2.3, 0), new THREE.Vector2(0, 2)]);
  for (let i = 0; i < 4; i++) {
    const g = new THREE.ExtrudeGeometry(tooth, { depth: 7, bevelEnabled: false });
    k.add(g, i % 2 ? C.sky : C.mint, new THREE.Matrix4().makeTranslation(-7 + i * 2.35, 4, -4));
  }
  k.windows(4, 1, 1.2, 1.4, -6, 1.4, 3, 2.2, 0);
  k.cyl(0.32, 0.55, 13.5, 5.6, 0, 1.2, C.cream, 14);
  k.box(1.1, 1.1, 2.2, 5.6, 13.2, 1.2, C.cream, 0.3);
  const g = k.build();
  const rotor = new THREE.Group(); rotor.position.set(5.6, 13.75, 2.5); g.add(rotor);
  const rk = new Kit(); rk.ball(0.6, 0, 0, 0, C.coral);
  for (let i = 0; i < 3; i++) { const b = new THREE.Matrix4().makeRotationZ((i / 3) * Math.PI * 2).multiply(new THREE.Matrix4().makeTranslation(0, 3.1, 0)); rk.add(new THREE.CapsuleGeometry(0.3, 5.2, 3, 8), C.cream, b.multiply(new THREE.Matrix4().makeScale(1.3, 1, 0.45))); }
  rotor.add(rk.build());
  return { group: g, h: 17, tick(t) { rotor.rotation.z = -t * 0.9; } };
}

// Jindon International: a full-stack tower, data at the base, a floor per layer above
function jindon(): Building {
  const k = new Kit(); lot(k);
  k.cyl(3.6, 3.6, 2.2, 0, 0, 0, C.sky, 32).cyl(3.7, 3.7, 0.3, 0, 0.7, 0, C.cream, 32).cyl(3.7, 3.7, 0.3, 0, 1.5, 0, C.cream, 32);
  const fl = [[6.6, C.mint], [6, C.butter], [5.4, C.coral], [4.8, C.lilac]] as const;
  fl.forEach(([w, c], i) => {
    const y = 2.2 + i * 2.3;
    k.box(w, 2.3, w * 0.8, 0, y, 0, c, 0.35);
    k.windows(3, 1, 0.8, 1, -w / 3, y + 0.65, w * 0.4, w / 3, 0);
  });
  k.cyl(0.12, 0.12, 2.6, 1.2, 11.4, 0, C.plum, 6).ball(0.35, 1.2, 14, 0, C.coral);
  return { group: k.build(), h: 14, tick: still };
}

export const BUILDERS: Record<string, () => Building> = {
  autobrowse, 'food-for-good': foodForGood, backtrack, 'solana-sdk': solana, csc, tract, 'swarm-rag': swarm,
  'kan-cppn': kan, stitch, hiya, batch, volleyclip,
  'ualberta-energy-mechatronics-lab': lab, 'jindon-international': jindon,
};
