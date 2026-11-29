// hero props: tree, figure at a telescope, rocket, crescent moon, clouds. units as buildings (1 = 0.01 world)
import * as THREE from 'three';
import { C, Kit, V, mesh } from './kit';

// stylised tree: tall soft canopy of three lobes, a trunk that splits into roots
export function bigTree() {
  const k = new Kit();
  k.cyl(0.9, 1.4, 9, 0, 0, 0, C.bark, 12);
  [[-1.6, 0.5], [1.7, -0.3], [0.2, -1.7]].forEach(([x, z]) => k.rod(V(0, 1.6, 0), V(x, -0.3, z), 0.5, C.bark, 8));
  k.rod(V(0, 6, 0), V(1.8, 8.6, 0.3), 0.45, C.bark, 8);
  k.ball(4.2, 0, 13.2, 0, C.mint, 1, 1.45, 1, 24);
  k.ball(3, 2.6, 10.4, 0.8, C.sage, 1, 1.2, 1, 20);
  k.ball(2.6, -2.4, 11, -0.4, 0x9fd3b5, 1, 1.25, 1, 20);
  return k.build();
}

// figure: a simple peg silhouette with a bobble hat, leaning to the eyepiece
export function figure() {
  const k = new Kit();
  k.add(new THREE.CapsuleGeometry(1.5, 3.6, 4, 16), C.plum, new THREE.Matrix4().makeRotationZ(-0.12).setPosition(0.2, 3.3, 0));
  k.ball(1.45, 0.75, 7.4, 0, C.peach);
  k.dome(1.5, 0.78, 7.7, 0, C.coral, 0.85);
  k.ball(0.5, 0.85, 9.1, 0, C.butter);
  k.rod(V(0.6, 5.2, 0.6), V(2.4, 6.2, 0.9), 0.42, C.plum).rod(V(0.6, 5.2, -0.6), V(2.3, 6.3, -0.7), 0.42, C.plum);
  return k.build();
}

// telescope on a tripod; aim() turns the tube. pivot sits at the eyepiece end so it stays by the eye
export function telescope() {
  const g = new THREE.Group();
  const k = new Kit();
  [0, 2.1, 4.2].forEach((a) => k.rod(V(0, 5.6, 0), V(Math.sin(a) * 2.2, 0, Math.cos(a) * 2.2), 0.2, C.bark, 6));
  k.ball(0.45, 0, 5.7, 0, C.plum);
  g.add(k.build());
  const yaw = new THREE.Group(); yaw.position.set(0, 6.1, 0); g.add(yaw);
  const pitch = new THREE.Group(); yaw.add(pitch);
  const tk = new Kit();
  // tube along +x
  tk.add(new THREE.CylinderGeometry(0.75, 0.55, 6.5, 20), C.cream, new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(2.4, 0, 0));
  tk.add(new THREE.CylinderGeometry(0.95, 0.95, 1.1, 20), C.coral, new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(5.6, 0, 0));
  tk.add(new THREE.CylinderGeometry(0.3, 0.3, 1.2, 10), C.plum, new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(-1.2, 0, 0));
  tk.add(new THREE.CylinderGeometry(0.85, 0.85, 0.5, 20), C.butter, new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(1.4, 0, 0));
  pitch.add(tk.build());
  return {
    group: g,
    aim(yawA: number, pitchA: number) { yaw.rotation.y = yawA; pitch.rotation.z = pitchA; },
  };
}

// rocket: lathe body, nose, fins, porthole. points +y
export function rocket() {
  const k = new Kit();
  const prof = [[0, -3.2], [1.2, -3], [1.5, -1.5], [1.55, 0.6], [1.35, 2.2], [0.9, 3.4], [0, 4.4]].map(([x, y]) => new THREE.Vector2(x, y));
  k.add(new THREE.LatheGeometry(prof.slice(0, 5), 24), C.cream);
  k.add(new THREE.LatheGeometry(prof.slice(4), 24), C.coral);
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1.5, -1.6), new THREE.Vector2(1.5, -3.4), new THREE.Vector2(0, -2.4)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 1 });
    g.translate(1.1, 0, -0.15);
    k.add(g, C.lilac, new THREE.Matrix4().makeRotationY((i / 3) * Math.PI * 2 + 0.5));
  }
  k.add(new THREE.TorusGeometry(0.62, 0.18, 8, 20), C.butter, new THREE.Matrix4().setPosition(0, 1, 1.5));
  k.add(new THREE.CircleGeometry(0.62, 20), C.sky, new THREE.Matrix4().setPosition(0, 1, 1.52));
  k.add(new THREE.ConeGeometry(0.9, 1.6, 16), C.butter, new THREE.Matrix4().makeRotationX(Math.PI).setPosition(0, -3.9, 0));
  return k.build(false);
}

// crescent: two arcs, extruded with a soft bevel
export function moon() {
  // outer circle minus an offset inner circle; horns meet at angle th
  const th = Math.PI * 0.3, ix = 0.55, px = Math.cos(th), py = Math.sin(th);
  const ir = Math.hypot(px - ix, py), a0 = Math.atan2(py, px - ix);
  const sh = new THREE.Shape();
  sh.absarc(0, 0, 1, th, Math.PI * 2 - th, false);
  sh.absarc(ix, 0, ir, -a0, a0, true);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.09, bevelSegments: 4, curveSegments: 40 });
  g.center();
  return mesh(g, new THREE.MeshStandardMaterial({ color: 0xfbe6a6, roughness: 0.7, emissive: 0xf8dc8c, emissiveIntensity: 0.35 }), false);
}

export function cloud(seed: number) {
  const k = new Kit();
  const r = (i: number) => ((Math.sin(seed * 12.9 + i * 78.2) * 43758.5) % 1 + 1) % 1;
  const n = 3 + Math.floor(r(0) * 2);
  for (let i = 0; i < n; i++) k.ball(2 + r(i + 1) * 1.6, (i - (n - 1) / 2) * 2.6, r(i + 7) * 0.8, (r(i + 3) - 0.5) * 1.6, 0xffffff, 1, 0.8, 1, 16);
  const g = k.build();
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).material = cloudMat; (o as THREE.Mesh).receiveShadow = false; } });
  return g;
}
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xfff6ea, emissiveIntensity: 0.25 });

