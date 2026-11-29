// the star system: a soft star, four orbits (one per kind of work), one body per item
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { soft, tex } from './soft';
import { paint, glowCanvas } from './textures';
import { BODIES, RINGS, PAL, type Body } from './data';

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);

export interface Orb { b: Body; group: THREE.Group; spin: THREE.Group; extra?: (t: number) => void; pos: THREE.Vector3; mats: THREE.ShaderMaterial[] }

export function buildSystem(scene: THREE.Scene, S: THREE.Vector3, mobile: boolean) {
  const root = new THREE.Group(); root.position.copy(S); scene.add(root);
  const local = new THREE.Vector3(); // star at the origin of root

  // star: warm soft core + a wide glow sprite (no bloom pass)
  const star = new THREE.Mesh(new THREE.SphereGeometry(1.05, 64, 48), soft({ color: '#fff2cf', emit: 0.8, rim: PAL.peach, rimAmt: 0.9 }));
  root.add(star);
  const gt = new THREE.CanvasTexture(glowCanvas('rgba(255,240,206,0.85)', 'rgba(247,199,167,0.22)')); gt.colorSpace = THREE.SRGBColorSpace;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, transparent: true, depthWrite: false, opacity: 0.75 }));
  glow.scale.setScalar(7.5); root.add(glow);

  // orbits
  const ringObjs = RINGS.map((r) => {
    const pts = Array.from({ length: 257 }, (_, i) => new THREE.Vector3(Math.cos((i / 256) * TAU) * r.r, 0, Math.sin((i / 256) * TAU) * r.r));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: r.color, transparent: true, opacity: 0.42, depthWrite: false }));
    line.rotation.x = r.tilt; root.add(line);
    return line;
  });

  const lightW = S.clone();
  const mk = (map: THREE.Texture | undefined, color: string) =>
    soft({ map, color, light: lightW, point: true, shade: '#8781ad', rim: '#fff1e6', rimAmt: 0.45, soft: 0.4, fill: 0.62, fillDir: new THREE.Vector3(-0.3, 0.5, 1) });
  const sphere = new THREE.SphereGeometry(1, mobile ? 48 : 64, mobile ? 32 : 48);

  const orbs: Orb[] = BODIES.map((b) => {
    const group = new THREE.Group(), spin = new THREE.Group();
    group.add(spin); root.add(group);
    spin.rotation.z = 0.35;
    const mats: THREE.ShaderMaterial[] = [];
    const orb: Orb = { b, group, spin, pos: new THREE.Vector3(), mats };
    const id = b.w.id, r = b.r;

    if (id === 'solana-sdk') {
      // two keys meeting: a binary pair
      const pair = new THREE.Group(); spin.add(pair);
      const tints = [PAL.rose, PAL.mint];
      const ms = tints.map((c, k) => {
        const m = new THREE.Mesh(sphere, mk(tex(paint(id, c)), c)); mats.push(m.material as THREE.ShaderMaterial);
        m.scale.setScalar(r * 0.6); m.position.x = (k ? 1 : -1) * r * 0.62; pair.add(m); return m;
      });
      orb.extra = (t) => { pair.rotation.y = t * 0.22; const g = 0.62 - 0.06 * (0.5 + 0.5 * Math.sin(t * 0.5)); ms[0].position.x = -r * g; ms[1].position.x = r * g; };
    } else {
      const m = new THREE.Mesh(sphere, mk(tex(paint(id, b.tint)), b.tint)); mats.push(m.material as THREE.ShaderMaterial);
      m.scale.setScalar(r); spin.add(m);
    }

    if (id === 'backtrack') {
      // a ring buffer of bars; the last stretch lifted out
      const n = 96, a: THREE.BufferGeometry[] = [], z: THREE.BufferGeometry[] = [];
      for (let i = 0; i < n; i++) {
        const th = (i / n) * TAU, h = 0.04 + 0.12 * Math.abs(Math.sin(i * 0.37) * Math.sin(i * 0.11 + 1)), last = i >= n - 14;
        const g = new THREE.BoxGeometry(0.018, h, 0.03); const R = r * 1.55 + (last ? 0.07 : 0);
        g.translate(0, last ? 0.05 : 0, 0); g.rotateY(-th); g.translate(Math.cos(th) * R, 0, Math.sin(th) * R);
        (last ? z : a).push(g);
      }
      const ring = new THREE.Group(); ring.rotation.x = 0.32;
      const m1 = mk(undefined, PAL.cream), m2 = mk(undefined, PAL.rose); mats.push(m1, m2);
      ring.add(new THREE.Mesh(mergeGeometries(a), m1), new THREE.Mesh(mergeGeometries(z), m2));
      group.add(ring);
      orb.extra = (t) => { ring.rotation.y = t * 0.12; };
    }
    if (id === 'hiya') {
      // carrier bent by a modulator
      const rings = [0, 1].map((k) => {
        const pts = Array.from({ length: 360 }, (_, i) => { const th = (i / 360) * TAU, R = r * (1.5 + k * 0.22) + 0.045 * Math.sin(th * 9 + (1.4 + k) * Math.sin(th * 2)); return new THREE.Vector3(Math.cos(th) * R, 0, Math.sin(th) * R); });
        const mat = mk(undefined, k ? PAL.cream : PAL.powder); mats.push(mat);
        const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 360, 0.008, 6, true), mat);
        m.rotation.set(0.35 - k * 0.6, 0, 0.2 * k); group.add(m); return m;
      });
      orb.extra = (t) => { rings[0].rotation.y = t * 0.1; rings[1].rotation.y = -t * 0.07; };
    }
    if (id === 'stitch') {
      // clips sliding on a ring timeline
      const ring = new THREE.Group(); ring.rotation.set(0.38, 0, -0.12);
      const tints = [PAL.rose, PAL.butter, PAL.mint, PAL.peach, PAL.cream];
      let a = 0, k = 0;
      while (a < TAU - 0.3) {
        const len = 0.35 + ((k * 0.37) % 0.5);
        const mat = mk(undefined, tints[k % 5]); mats.push(mat);
        const m = new THREE.Mesh(new THREE.TorusGeometry(r * 1.65, 0.028, 8, 24, len), mat);
        m.rotation.x = Math.PI / 2; m.rotation.z = a; ring.add(m);
        a += len + 0.1; k++;
      }
      group.add(ring);
      orb.extra = (t) => { ring.rotation.y = t * 0.09; };
    }
    if (id === 'swarm-rag') {
      // ants walking great circles over the graph
      const n = 42, pos = new Float32Array(n * 3);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const ants = new THREE.Points(geo, new THREE.PointsMaterial({ color: PAL.ink, size: 0.035, sizeAttenuation: true }));
      group.add(ants);
      const axes = [0, 1, 2, 3].map((k) => new THREE.Vector3(Math.sin(k * 1.7), Math.cos(k * 2.3), Math.sin(k * 0.9 + 1)).normalize());
      const v = new THREE.Vector3(), w = new THREE.Vector3();
      orb.extra = (t) => {
        for (let i = 0; i < n; i++) {
          const ax = axes[i % 4]; w.set(1, 0, 0).cross(ax).normalize();
          v.copy(w).applyAxisAngle(ax, t * 0.25 + Math.floor(i / 4) * 0.13 + (i % 4)).multiplyScalar(r * 1.015);
          pos.set([v.x, v.y, v.z], i * 3);
        }
        geo.attributes.position.needsUpdate = true;
      };
    }
    return orb;
  });

  const tq = new THREE.Quaternion(), ax = new THREE.Vector3(1, 0, 0);
  function place(t: number) {
    orbs.forEach((o) => {
      const R = RINGS[o.b.ring];
      const th = R.start + (o.b.slot / o.b.n) * TAU + t * R.speed;
      local.set(Math.cos(th) * R.r, 0, Math.sin(th) * R.r).applyQuaternion(tq.setFromAxisAngle(ax, R.tilt));
      o.group.position.copy(local);
      o.pos.copy(local).add(S);
      o.spin.rotation.y = t * 0.08 + o.b.i;
      o.extra?.(t);
    });
  }

  return {
    root, orbs, rings: ringObjs, star,
    update(t: number) { place(t); star.rotation.y = t * 0.03; },
    // a point on an orbit for its label: front-left, slightly outside the line
    ringPoint(k: number, out: THREE.Vector3) {
      const R = RINGS[k], th = Math.PI * 0.5 + 0.42;
      return out.set(Math.cos(th) * R.r, 0, Math.sin(th) * R.r).applyQuaternion(tq.setFromAxisAngle(ax, R.tilt)).add(S);
    },
  };
}
export { UP };
