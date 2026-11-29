// shared parts: pastel palette, cached Lambert mats, a merge-per-material builder
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
export { mergeVertices };
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const P = {
  cream: 0xfbf1e2, paper: 0xf4e6d2, rose: 0xf0b3ae, coral: 0xe8927c, peach: 0xf6c39d, butter: 0xf4d784,
  lilac: 0xc7b2e2, lav: 0xdcd0ef, sky: 0xaecde9, mint: 0xbfe2cc, sage: 0x8db797, leaf: 0x86b08f, leaf2: 0xa6c99f,
  bark: 0xb88a78, plum: 0x6e5a7c, ink: 0x3b2c46, rust: 0xb4502f,
};

const lamCache = new Map<number, THREE.MeshLambertMaterial>();
export const lam = (c: number) => {
  let m = lamCache.get(c);
  if (!m) { m = new THREE.MeshLambertMaterial({ color: c }); lamCache.set(c, m); }
  return m;
};
const basCache = new Map<number, THREE.MeshBasicMaterial>();
export const glow = (c: number) => {
  let m = basCache.get(c);
  if (!m) { m = new THREE.MeshBasicMaterial({ color: c }); basCache.set(c, m); }
  return m;
};

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0);
export const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const rng = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

const mat4 = (p: THREE.Vector3, ry = 0, rx = 0, rz = 0, s = V(1, 1, 1)) =>
  new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), s);

// static parts merged per material: few draw calls
export class Kit {
  parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(g: THREE.BufferGeometry, c: number | THREE.Material, m?: THREE.Matrix4) {
    const mat = typeof c === 'number' ? lam(c) : c;
    const geo = g.index ? g.toNonIndexed() : g;
    if (m) geo.applyMatrix4(m);
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
    let list = this.parts.get(mat);
    if (!list) { list = []; this.parts.set(mat, list); }
    list.push(geo);
    return this;
  }
  // p = bottom centre
  rbox(w: number, h: number, d: number, p: THREE.Vector3, c: number | THREE.Material, ry = 0, r = Math.min(w, h, d) * 0.3) {
    return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.49)), c, mat4(V(p.x, p.y + h / 2, p.z), ry));
  }
  box(w: number, h: number, d: number, p: THREE.Vector3, c: number | THREE.Material, ry = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d), c, mat4(V(p.x, p.y + h / 2, p.z), ry));
  }
  cyl(rt: number, rb: number, h: number, p: THREE.Vector3, c: number | THREE.Material, seg = 28) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), c, mat4(V(p.x, p.y + h / 2, p.z)));
  }
  sph(r: number, p: THREE.Vector3, c: number | THREE.Material, s = V(1, 1, 1)) {
    return this.add(new THREE.SphereGeometry(r, 24, 16), c, mat4(p, 0, 0, 0, s));
  }
  rod(a: THREE.Vector3, b: THREE.Vector3, r: number, c: number | THREE.Material, seg = 8) {
    const d = b.clone().sub(a), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V(1, 1, 1));
    return this.add(new THREE.CylinderGeometry(r, r, len, seg, 1), c, m);
  }
  torus(R: number, r: number, p: THREE.Vector3, c: number | THREE.Material, rx = Math.PI / 2, ry = 0) {
    return this.add(new THREE.TorusGeometry(R, r, 10, 40), c, mat4(p, ry, rx));
  }
  geo(g: THREE.BufferGeometry, c: number | THREE.Material, p = V(0, 0, 0), ry = 0, rx = 0, rz = 0) {
    return this.add(g, c, mat4(p, ry, rx, rz));
  }
  build(into = new THREE.Group()) {
    for (const [mat, list] of this.parts) into.add(new THREE.Mesh(mergeGeometries(list), mat));
    this.parts.clear();
    return into;
  }
}

// soft round contact shadow, one shared texture
let blobTex: THREE.Texture | null = null;
export function blobMat() {
  if (!blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d')!;
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    blobTex = new THREE.CanvasTexture(c);
  }
  return new THREE.MeshBasicMaterial({ color: 0x587463, alphaMap: blobTex, transparent: true, opacity: 0.26, depthWrite: false });
}

// arrow cursor, flat
export function arrowGeo(s = 1) {
  const sh = new THREE.Shape();
  const pts = [[0, 0], [0, -0.034], [0.009, -0.025], [0.016, -0.039], [0.022, -0.036], [0.015, -0.022], [0.026, -0.022]];
  sh.moveTo(pts[0][0] * s, pts[0][1] * s);
  for (const [a, b] of pts.slice(1)) sh.lineTo(a * s, b * s);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.004 * s, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.0012, bevelSegments: 1 });
  g.computeVertexNormals();
  return g;
}
