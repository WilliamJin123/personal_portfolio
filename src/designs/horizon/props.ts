// hero props: tree, figure at a telescope, rocket. original shapes, units: earth radius = 1
import * as THREE from 'three';
import { Kit, P, V, glow, lam, mergeVertices } from './kit';

const V2 = (x: number, y: number) => new THREE.Vector2(x, y);

// puffy canopy blob, lightly lumpy
function puff(r: number, seed: number) {
  const ico = new THREE.IcosahedronGeometry(r, 5);
  ico.deleteAttribute('uv'); ico.deleteAttribute('normal');
  const g = mergeVertices(ico);
  const p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.07 * Math.sin(v.x * 60 + seed) * Math.sin(v.y * 55 + seed * 2) + 0.05 * Math.sin(v.z * 70 - seed);
    v.multiplyScalar(k); v.y *= 0.88;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function tree() {
  const group = new THREE.Group();
  const k = new Kit();
  // trunk: tapered, a slight lean, two short limbs
  k.add(new THREE.LatheGeometry([V2(0.017, -0.01), V2(0.014, 0.03), V2(0.0105, 0.09), V2(0.008, 0.15), V2(0.0, 0.16)], 14), P.bark,
    new THREE.Matrix4().makeRotationZ(0.05));
  k.rod(V(-0.002, 0.08, 0), V(-0.04, 0.135, 0.008), 0.0055, P.bark);
  k.rod(V(0.004, 0.1, 0), V(0.045, 0.15, -0.004), 0.005, P.bark);
  k.build(group);
  const crown = new THREE.Group();
  crown.position.set(0, 0.1, 0);
  const c = new Kit();
  const blobs: [number, number, number, number, number][] = [
    [-0.005, 0.1, 0, 0.068, P.leaf], [-0.052, 0.062, 0.012, 0.048, P.leaf], [0.055, 0.07, -0.006, 0.05, P.leaf],
    [0.018, 0.142, 0.012, 0.05, P.leaf2], [-0.03, 0.128, 0.03, 0.042, P.leaf2], [0.04, 0.11, 0.035, 0.038, P.leaf2],
  ];
  blobs.forEach(([x, y, z, r, col], i) => c.add(puff(r, i * 1.7), col, new THREE.Matrix4().setPosition(x, y, z)));
  c.build(crown);
  group.add(crown);
  return { group, crown, h: 0.27 };
}

export function station() {
  const group = new THREE.Group();
  const k = new Kit();
  // tripod
  const top = V(0, 0.082, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    k.rod(top, V(Math.cos(a) * 0.032, 0, Math.sin(a) * 0.032), 0.0022, P.plum, 6);
  }
  k.sph(0.0065, top, P.plum);
  // figure: a simple coat shape, head, one arm to the eyepiece
  const fig = V(0.05, 0, 0.034);
  k.add(new THREE.LatheGeometry([V2(0.0, 0), V2(0.019, 0), V2(0.02, 0.006), V2(0.015, 0.04), V2(0.012, 0.052), V2(0.006, 0.058), V2(0, 0.06)], 20), P.ink,
    new THREE.Matrix4().makeRotationZ(0.12).setPosition(fig.x, 0, fig.z));
  k.sph(0.0125, V(fig.x - 0.012, 0.073, fig.z - 0.006), P.ink);
  k.rod(V(fig.x - 0.008, 0.05, fig.z - 0.004), V(0.022, 0.066, 0.02), 0.0035, P.ink, 6);
  k.build(group);

  // telescope: yaw then pitch, tube along +z
  const yaw = new THREE.Group(); yaw.position.copy(top).add(V(0, 0.004, 0));
  const pitch = new THREE.Group(); yaw.add(pitch);
  const t = new Kit();
  t.add(new THREE.CylinderGeometry(0.0125, 0.0085, 0.12, 24), P.cream, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0, 0.026));
  t.torus(0.0128, 0.0026, V(0, 0, 0.074), P.coral, 0);
  t.torus(0.0098, 0.002, V(0, 0, -0.012), P.coral, 0);
  t.add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.018, 12), P.plum, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0, -0.04));
  t.add(new THREE.CircleGeometry(0.0108, 24), glow(0xfff2bf), new THREE.Matrix4().setPosition(0, 0, 0.0865));
  t.build(pitch);
  group.add(yaw);
  return { group, yaw, pitch, h: 0.1 };
}

export function rocket() {
  const group = new THREE.Group();
  const k = new Kit();
  const body = [V2(0, -0.05), V2(0.012, -0.05), V2(0.019, -0.04), V2(0.023, -0.02), V2(0.024, 0.0), V2(0.022, 0.02), V2(0.017, 0.036)];
  k.add(new THREE.LatheGeometry(body, 28), P.cream);
  k.add(new THREE.LatheGeometry([V2(0.0172, 0.035), V2(0.013, 0.047), V2(0.007, 0.056), V2(0.0, 0.06)], 28), P.coral);
  k.add(new THREE.CylinderGeometry(0.0125, 0.0145, 0.01, 24), P.lilac, new THREE.Matrix4().setPosition(0, -0.053, 0));
  // window
  k.torus(0.0085, 0.0022, V(0, 0.008, 0.0222), P.coral, 0);
  k.add(new THREE.CircleGeometry(0.0085, 24), lam(P.sky), new THREE.Matrix4().setPosition(0, 0.008, 0.0232));
  // fins
  const fin = new THREE.Shape();
  fin.moveTo(0, 0); fin.lineTo(0.02, -0.022); fin.lineTo(0.021, -0.036); fin.lineTo(0, -0.026); fin.closePath();
  const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.003, bevelEnabled: false });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    const m = new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0.018, -0.012, -0.0015));
    k.add(fg.clone(), P.coral, m);
  }
  k.build(group);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.03, 16), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9 }));
  flame.rotation.x = Math.PI; flame.position.y = -0.072;
  group.add(flame);
  return { group, flame };
}
