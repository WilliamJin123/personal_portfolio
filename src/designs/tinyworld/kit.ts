// palette, noise, toy geometry kit. building units: 1 = 1/100 world (planet radius 1)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const C = {
  cream: 0xfff4e2,
  cream2: 0xf1e2c8,
  coral: 0xf29a85,
  butter: 0xf6d47e,
  lilac: 0xc3b0e6,
  sky: 0x9fc8e6,
  mint: 0xa9dcc0,
  sage: 0x9fc29a,
  peach: 0xf4c19f,
  sand: 0xf0d9b5,
  bark: 0xb88466,
  ink: 0x5a4652, // window / detail dark, warm plum
  plum: 0x6b5878,
};

// value noise, seeded, 3D
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const P = new Uint8Array(512);
{ const r = rng(7); const p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h: number, x: number, y: number, z: number) => { const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
export function perlin(x: number, y: number, z: number) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
  x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
  const u = fade(x), v = fade(y), w = fade(z);
  const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
  const l = THREE.MathUtils.lerp;
  return l(l(l(grad(P[AA] & 15, x, y, z), grad(P[BA] & 15, x - 1, y, z), u), l(grad(P[AB] & 15, x, y - 1, z), grad(P[BB] & 15, x - 1, y - 1, z), u), v),
    l(l(grad(P[AA + 1] & 15, x, y, z - 1), grad(P[BA + 1] & 15, x - 1, y, z - 1), u), l(grad(P[AB + 1] & 15, x, y - 1, z - 1), grad(P[BB + 1] & 15, x - 1, y - 1, z - 1), u), v), w);
}
export const fbm = (x: number, y: number, z: number, o = 4) => { let a = 0, f = 1, s = 0.5; for (let i = 0; i < o; i++) { a += perlin(x * f, y * f, z * f) * s; f *= 2; s *= 0.5; } return a; };
export const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// shared materials, one per colour
const mats = new Map<number, THREE.MeshStandardMaterial>();
export const mat = (c: number) => mats.get(c) ?? mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.82, metalness: 0 })).get(c)!;

const UP = V(0, 1, 0);
// static parts merged per colour: few draw calls
export class Kit {
  parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(g: THREE.BufferGeometry, m: THREE.Material | number, x?: THREE.Matrix4) {
    const mm = typeof m === 'number' ? mat(m) : m;
    let geo = g.index ? g.toNonIndexed() : g;
    if (x) geo.applyMatrix4(x);
    if (geo.attributes.uv) geo.deleteAttribute('uv');
    if (!geo.attributes.normal) geo.computeVertexNormals();
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
    (this.parts.get(mm) ?? this.parts.set(mm, []).get(mm)!).push(geo);
    return this;
  }
  // rounded box, base at y
  box(w: number, h: number, d: number, x: number, y: number, z: number, c: number, r = 0.5, ry = 0) {
    const rr = Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
    const g = rr > 0.05 ? new RoundedBoxGeometry(w, h, d, 2, rr) : new THREE.BoxGeometry(w, h, d);
    return this.add(g, c, new THREE.Matrix4().makeRotationY(ry).setPosition(x, y + h / 2, z));
  }
  cyl(rt: number, rb: number, h: number, x: number, y: number, z: number, c: number, seg = 24) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), c, new THREE.Matrix4().setPosition(x, y + h / 2, z));
  }
  ball(r: number, x: number, y: number, z: number, c: number, sx = 1, sy = 1, sz = 1, seg = 16) {
    return this.add(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.75)), c, new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z));
  }
  dome(r: number, x: number, y: number, z: number, c: number, sy = 1) {
    return this.add(new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), c, new THREE.Matrix4().makeScale(1, sy, 1).setPosition(x, y, z));
  }
  // gable roof: triangular prism along x, ridge height h
  gable(w: number, h: number, d: number, x: number, y: number, z: number, c: number, ry = 0) {
    const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.25, bevelSegments: 2 });
    g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2);
    return this.add(g, c, new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
  }
  rod(a: THREE.Vector3, b: THREE.Vector3, r: number, c: number, seg = 8) {
    const d = b.clone().sub(a), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
    return this.add(new THREE.CylinderGeometry(r, r, len, seg, 1), c, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V(1, 1, 1)));
  }
  tube(pts: THREE.Vector3[], r: number, c: number, seg = 48) {
    return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 6, false), c);
  }
  // window grid on the +z face of a box centred at x, z = front plane
  windows(cols: number, rows: number, w: number, h: number, x0: number, y0: number, z: number, gx: number, gy: number, c = C.ink) {
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) this.box(w, h, 0.3, x0 + i * gx, y0 + j * gy, z, c, 0.12);
    return this;
  }
  build(shadow = true) {
    const g = new THREE.Group();
    for (const [m, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), m);
      mesh.castShadow = shadow; mesh.receiveShadow = true;
      g.add(mesh);
    }
    return g;
  }
}

export const mesh = (g: THREE.BufferGeometry, c: number | THREE.Material, shadow = true) => {
  const m = new THREE.Mesh(g, typeof c === 'number' ? mat(c) : c);
  m.castShadow = shadow; m.receiveShadow = true;
  return m;
};
