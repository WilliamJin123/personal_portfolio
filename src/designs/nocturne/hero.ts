// home: the top of a dark earth with a pastel rim, a fine tree, a figure at a refractor, a crescent moon, a rocket on a dashed hairline
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, planetMat, atmMat, inkMat, v3 } from './mats';
import { PAL } from './data';

export const EARTH_R = 5.5;
export const EARTH_C = new THREE.Vector3(0, -5.07, 0);
const MOONLIGHT = new THREE.Vector3(0.62, 0.5, -0.6).normalize(); // key from behind, upper right
const UP = new THREE.Vector3(0, 1, 0);
const ground = (x: number, z: number) => EARTH_C.y + Math.sqrt(EARTH_R * EARTH_R - x * x - z * z);

// tapered rod between two points, as raw geometry (merged later)
function rod(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, seg = 6) {
  const d = new THREE.Vector3().subVectors(b, a), l = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, l, seg, 1, false); g.translate(0, l / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate(a.x, a.y, a.z);
  g.deleteAttribute('uv');
  return g.toNonIndexed();
}

// a live rod (figure limbs): unit cylinder stretched each frame
function limb(mat: THREE.Material, r0: number, r1: number) {
  const g = new THREE.CylinderGeometry(r1, r0, 1, 8); g.translate(0, 0.5, 0);
  const m = new THREE.Mesh(g, mat), d = new THREE.Vector3();
  return Object.assign(m, {
    span(a: THREE.Vector3, b: THREE.Vector3) {
      d.subVectors(b, a); const l = Math.max(1e-4, d.length());
      m.position.copy(a); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / l));
    },
  });
}

// recursive tree: thin tapering limbs, small sharp leaf triangles at the tips
function tree(seed: number) {
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const parts: THREE.BufferGeometry[] = [], leaf: number[] = [];
  const grow = (a: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
    const b = a.clone().addScaledVector(dir, len);
    parts.push(rod(a, b, rad, rad * 0.68, depth < 2 ? 7 : 4));
    if (depth >= 6 || rad < 0.0012) {
      for (let k = 0; k < 7; k++) {
        const c = b.clone().add(new THREE.Vector3((r() - 0.5) * 0.05, (r() - 0.3) * 0.04, (r() - 0.5) * 0.02));
        const q = 0.007 + r() * 0.007, an = r() * 6.28;
        leaf.push(c.x, c.y, c.z, c.x + Math.cos(an) * q, c.y + Math.sin(an) * q, c.z, c.x + Math.cos(an + 2.4) * q * 0.6, c.y + Math.sin(an + 2.4) * q * 0.6, c.z + (r() - 0.5) * 0.01);
      }
      return;
    }
    const n = depth < 1 ? 3 : r() < 0.35 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const spread = 0.42 + r() * 0.35, side = (k / Math.max(1, n - 1) - 0.5) * 2 || (r() - 0.5);
      const nd = dir.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), side * spread + (r() - 0.5) * 0.25)
        .applyAxisAngle(UP, (r() - 0.5) * 1.4);
      nd.y = Math.max(nd.y, 0.15); nd.normalize();
      grow(b, nd, len * (0.7 + r() * 0.14), rad * 0.66, depth + 1);
    }
  };
  grow(new THREE.Vector3(0, -0.02, 0), new THREE.Vector3(0.05, 1, 0).normalize(), 0.2, 0.011, 0);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(leaf, 3)); lg.computeVertexNormals();
  return mergeGeometries([...parts, lg]);
}

function earthMat(sunDir: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    uniforms: { uL: { value: sunDir }, uMint: { value: v3(PAL.mint) }, uLilac: { value: v3(PAL.lilac) }, uPeach: { value: v3(PAL.peach) } },
    vertexShader: `varying vec3 vN; varying vec3 vW; varying vec3 vO; void main(){ vO = normalize(position); vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uL; uniform vec3 uMint; uniform vec3 uLilac; uniform vec3 uPeach;
      varying vec3 vN; varying vec3 vW; varying vec3 vO;
      ${NOISE}
      float hair(float x, float w) { return 1.0 - smoothstep(0.0, w, abs(x)); }
      void main() {
        float v = fbm(vO * 2.6 + 3.0), w = fwidth(v);
        float land = smoothstep(0.515 - w, 0.515 + w, v);
        vec3 c = mix(vec3(0.034, 0.044, 0.1), vec3(0.062, 0.074, 0.15), land);
        // coastline hairline + topographic contours on land
        c += uMint * 0.26 * hair(v - 0.515, w * 1.2);
        float lv = (v - 0.515) * 34.0, lw = fwidth(lv) * 1.1;
        c += uLilac * 0.08 * land * hair(fract(lv + 0.5) - 0.5, lw);
        // graticule, every 15 degrees
        float lat = asin(clamp(vO.y, -1.0, 1.0)) * 12.0 / 3.14159, lon = atan(vO.z, vO.x) * 12.0 / 3.14159;
        float g = max(hair(fract(lat + 0.5) - 0.5, fwidth(lat) * 1.0), hair(fract(lon + 0.5) - 0.5, fwidth(lon) * 1.0));
        c += uLilac * 0.05 * g;
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        float ndl = dot(N, uL);
        c *= 0.85 + 0.9 * smoothstep(-0.1, 0.7, ndl);
        float f = pow(1.0 - max(dot(N, V), 0.0), 7.0);
        c += mix(uLilac, uPeach, smoothstep(-0.25, 0.5, ndl)) * f * 0.6;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

export function buildHero(scene: THREE.Scene, aimAt: THREE.Vector3, mobile: boolean) {
  const root = new THREE.Group(); scene.add(root);
  const ink = inkMat({ light: MOONLIGHT, rim: PAL.peach, amt: 0.9 });
  const inkL = inkMat({ light: new THREE.Vector3(-0.7, 0.4, -0.4), rim: PAL.lilac, amt: 0.6 });

  // earth
  const earth = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, 192, 128), earthMat(MOONLIGHT));
  earth.position.copy(EARTH_C); earth.rotation.x = 0.35;
  const atm = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.006, 256, 96), atmMat({ sun: MOONLIGHT, lit: PAL.peach, dark: PAL.lilac, scale: 1.006, amt: 1.1 }));
  atm.position.copy(EARTH_C);
  root.add(earth, atm);

  // tree
  const tx = mobile ? -0.84 : -1.55, tz = 0.45;
  const tr = new THREE.Mesh(tree(17), inkL);
  tr.position.set(tx, ground(tx, tz), tz); tr.rotation.z = -Math.asin(tx / EARTH_R); tr.scale.setScalar(mobile ? 1.15 : 1.3);
  root.add(tr);

  // refractor on a tall tripod
  const px = mobile ? -0.2 : -0.78, pz = 0.5, py = ground(px, pz);
  const mount = new THREE.Group(); mount.position.set(px, py, pz); mount.rotation.z = -Math.asin(px / EARTH_R); root.add(mount);
  const head = new THREE.Vector3(0, 0.255, 0);
  const tri: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + 0.4, foot = new THREE.Vector3(Math.cos(a) * 0.085, -0.03, Math.sin(a) * 0.085);
    tri.push(rod(foot, head.clone().add(new THREE.Vector3(Math.cos(a) * 0.012, -0.01, Math.sin(a) * 0.012)), 0.0028, 0.0034, 5));
    // spreader
    const m0 = foot.clone().lerp(head, 0.45), m1 = new THREE.Vector3(0, head.y * 0.45, 0);
    tri.push(rod(m0, m1, 0.0012, 0.0012, 4));
  }
  tri.push(rod(head.clone().add(new THREE.Vector3(0, -0.02, 0)), head, 0.009, 0.009, 8));
  mount.add(new THREE.Mesh(mergeGeometries(tri), ink));
  const aim = new THREE.Group(); aim.position.copy(head); mount.add(aim);
  const tube: THREE.BufferGeometry[] = [
    rod(new THREE.Vector3(0, -0.085, 0), new THREE.Vector3(0, 0.15, 0), 0.0135, 0.0155, 20),
    rod(new THREE.Vector3(0, 0.15, 0), new THREE.Vector3(0, 0.2, 0), 0.0175, 0.0175, 20), // dew shield
    rod(new THREE.Vector3(0, -0.115, 0), new THREE.Vector3(0, -0.085, 0), 0.0065, 0.0065, 12), // focuser
    rod(new THREE.Vector3(0, -0.115, 0), new THREE.Vector3(0, -0.13, 0.016), 0.005, 0.005, 10), // diagonal + eyepiece
    rod(new THREE.Vector3(0.024, 0.0, 0), new THREE.Vector3(0.024, 0.065, 0), 0.0045, 0.005, 10), // finder
    rod(new THREE.Vector3(0.0, 0.01, 0), new THREE.Vector3(0.024, 0.01, 0), 0.0016, 0.0016, 4),
    rod(new THREE.Vector3(0.0, 0.05, 0), new THREE.Vector3(0.024, 0.05, 0), 0.0016, 0.0016, 4),
    rod(new THREE.Vector3(0, 0.02, 0), new THREE.Vector3(0, 0.03, 0), 0.0165, 0.0165, 20), // ring clamp
  ];
  aim.add(new THREE.Mesh(mergeGeometries(tube), ink));

  // figure: adult proportions, coat, leaning to the eyepiece
  const parts = {
    legA: limb(ink, 0.0072, 0.0086), legB: limb(ink, 0.0072, 0.0086), coat: limb(ink, 0.027, 0.0175), neck: limb(ink, 0.0048, 0.0048),
    armA: limb(ink, 0.0054, 0.006), foreA: limb(ink, 0.0045, 0.0054), armB: limb(ink, 0.0054, 0.006), foreB: limb(ink, 0.0045, 0.0054),
  };
  Object.values(parts).forEach((p) => root.add(p));
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), ink); skull.scale.set(0.0175, 0.021, 0.0175); root.add(skull);
  const scale = mobile ? 1.3 : 1.5;
  mount.scale.setScalar(scale); tr.scale.multiplyScalar(1);

  // crescent moon
  const moonSun = new THREE.Vector3(1, 0.12, -0.55).normalize();
  const moon = new THREE.Mesh(new THREE.SphereGeometry(mobile ? 0.36 : 0.42, 96, 64), planetMat({
    base: '#efe7cc', sun: moonSun, night: '#0b0e24', fill: 0.1, rimLit: '#fff4d8', rimDark: '#7d76b8', atm: 0.25, relief: 1.6, crater: 1.6, seed: 3.1, sunCol: '#fffaf0',
  }));
  if (mobile) moon.position.set(0.95, 2.75, -1.6); else moon.position.set(3.15, 2.05, -2.2);
  root.add(moon);

  // rocket: slender, ogive nose, swept fins; rises from behind the horizon on a dashed hairline
  const path = new THREE.CatmullRomCurve3((mobile ? [
    [1.25, -0.3, -1.4], [1.35, 0.6, -1.6], [1.05, 1.4, -2.0], [0.4, 1.95, -2.6], [-0.4, 2.2, -3.8], [-1.1, 2.4, -6.5],
  ] : [
    [2.3, -0.4, -1.4], [2.5, 0.75, -1.6], [2.15, 1.6, -2.0], [1.3, 2.15, -2.6], [0.2, 2.45, -3.8], [-0.7, 2.6, -6.5],
  ]).map(([a, b, c]) => new THREE.Vector3(a, b, c)));
  const NP = 300, pts = path.getSpacedPoints(NP);
  const trailGeo = new THREE.BufferGeometry().setFromPoints(pts);
  const trail = new THREE.Line(trailGeo, new THREE.LineDashedMaterial({ color: PAL.butter, dashSize: 0.035, gapSize: 0.045, transparent: true, opacity: 0.55, depthWrite: false }));
  trail.computeLineDistances(); root.add(trail);
  const rocket = new THREE.Group(); root.add(rocket);
  const rg: THREE.BufferGeometry[] = [rod(new THREE.Vector3(0, -0.045, 0), new THREE.Vector3(0, 0.03, 0), 0.0105, 0.0105, 14)];
  const ogive = new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => new THREE.Vector2(0.0105 * Math.sqrt(1 - (i / 8) ** 2), 0.03 + (i / 8) * 0.04)), 14); ogive.deleteAttribute('uv'); rg.push(ogive.toNonIndexed());
  rg.push(rod(new THREE.Vector3(0, -0.058, 0), new THREE.Vector3(0, -0.045, 0), 0.008, 0.006, 10));
  for (let k = 0; k < 4; k++) {
    const f = new THREE.BufferGeometry();
    f.setAttribute('position', new THREE.Float32BufferAttribute([0.01, -0.012, 0, 0.026, -0.05, 0, 0.01, -0.045, 0, 0.01, -0.012, 0, 0.01, -0.045, 0, 0.026, -0.05, 0], 3));
    f.computeVertexNormals(); f.rotateY((k * Math.PI) / 2 + 0.6); rg.push(f);
  }
  rocket.add(new THREE.Mesh(mergeGeometries(rg), inkMat({ light: MOONLIGHT, rim: PAL.butter, amt: 1.2, ink: '#0c0e1c' })));
  const flameG = new THREE.ConeGeometry(0.0065, 0.04, 10); flameG.rotateX(Math.PI); flameG.translate(0, -0.078, 0);
  const flame = new THREE.Mesh(flameG, new THREE.MeshBasicMaterial({ color: PAL.butter }));
  rocket.add(flame);

  // sight line from the objective toward the system
  const sightPts = Array.from({ length: 400 }, (_, i) => new THREE.Vector3(0, (i / 399) * 52, 0));
  const sight = new THREE.Line(new THREE.BufferGeometry().setFromPoints(sightPts), new THREE.LineDashedMaterial({ color: PAL.butter, dashSize: 0.08, gapSize: 0.1, transparent: true, opacity: 0, depthWrite: false }));
  sight.computeLineDistances(); root.add(sight);

  root.updateMatrixWorld(true);
  const pivot = aim.getWorldPosition(new THREE.Vector3());
  const base = new THREE.Vector3().subVectors(aimAt, pivot).normalize();
  const dir = base.clone(), dirL = new THREE.Vector3(), tmp = new THREE.Vector3(), q = new THREE.Quaternion(), mq = new THREE.Quaternion();
  const eye = new THREE.Vector3(), back = new THREE.Vector3(), side = new THREE.Vector3(), feet = new THREE.Vector3(), hip = new THREE.Vector3();
  const sh = new THREE.Vector3(), nk = new THREE.Vector3(), fA = new THREE.Vector3(), fB = new THREE.Vector3(), el = new THREE.Vector3(), hA = new THREE.Vector3(), hB = new THREE.Vector3();
  mq.copy(mount.quaternion).invert();
  const H = 0.36 * (scale / 1.25); // figure height

  return {
    root, pivot, base, moon, earth,
    // nx, ny: pointer -1..1 blended by w; sightOn 0..1
    update(t: number, nx: number, ny: number, w: number, sightOn: number) {
      earth.rotation.y = t * 0.012;
      // telescope tracks the pointer around the system direction
      const yaw = Math.atan2(base.x, -base.z) + nx * 0.55 * w, pitch = Math.asin(base.y) + ny * 0.3 * w;
      dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      dirL.copy(dir).applyQuaternion(mq);
      aim.quaternion.setFromUnitVectors(UP, dirL);
      // figure stands behind the eyepiece
      eye.set(0, -0.13 * scale, 0.016 * scale).applyQuaternion(aim.quaternion).applyQuaternion(mount.quaternion).add(pivot);
      back.set(-dir.x, 0, -dir.z).normalize(); side.set(back.z, 0, -back.x);
      const headC = tmp.copy(eye).addScaledVector(back, 0.03).add(new THREE.Vector3(0, 0.012, 0));
      skull.position.copy(headC); skull.lookAt(eye);
      feet.copy(headC).addScaledVector(back, 0.075); feet.y = ground(feet.x, feet.z);
      nk.copy(headC).addScaledVector(back, 0.006); nk.y -= 0.02;
      sh.copy(nk).addScaledVector(back, 0.012); sh.y -= 0.016;
      hip.copy(feet).lerp(sh, 0.5); hip.y = feet.y + H * 0.5; hip.addScaledVector(back, 0.012);
      parts.coat.span(tmp.copy(hip).add(new THREE.Vector3(0, -0.06, 0)).addScaledVector(back, 0.004), sh);
      parts.neck.span(sh, nk);
      fA.copy(feet).addScaledVector(side, 0.016).addScaledVector(back, -0.012); fB.copy(feet).addScaledVector(side, -0.014).addScaledVector(back, 0.018);
      parts.legA.span(fA, hip); parts.legB.span(fB, hip);
      // right hand on the focuser, left on the tube
      hA.set(0.004, -0.1 * scale, 0).applyQuaternion(aim.quaternion).applyQuaternion(mount.quaternion).add(pivot);
      hB.set(-0.006, 0.0, 0.012).applyQuaternion(aim.quaternion).applyQuaternion(mount.quaternion).add(pivot);
      const sA = sh.clone().addScaledVector(side, 0.017), sB = sh.clone().addScaledVector(side, -0.017);
      el.copy(sA).lerp(hA, 0.5); el.y -= 0.025; parts.armA.span(sA, el); parts.foreA.span(el, hA);
      el.copy(sB).lerp(hB, 0.5); el.y -= 0.03; parts.armB.span(sB, el); parts.foreB.span(el, hB);
      // rocket
      const u = (t / 46 + 0.42) % 1, s = Math.min(1, u / 0.05) * (1 - Math.max(0, (u - 0.9) / 0.1));
      path.getPointAt(u, rocket.position);
      rocket.quaternion.setFromUnitVectors(UP, path.getTangentAt(u, tmp));
      rocket.scale.setScalar(Math.max(0.001, s) * (mobile ? 2.2 : 2.4));
      flame.scale.set(1, 0.8 + 0.3 * Math.sin(t * 23) * Math.sin(t * 7), 1);
      trailGeo.setDrawRange(0, Math.floor(u * NP));
      // sight line
      const sm = sight.material as THREE.LineDashedMaterial;
      sm.opacity = sightOn * 0.7; sight.visible = sightOn > 0.01;
      if (sight.visible) {
        q.setFromUnitVectors(UP, dir); sight.quaternion.copy(q);
        sight.position.copy(pivot).addScaledVector(dir, 0.25 * scale);
        sight.geometry.setDrawRange(0, Math.ceil(400 * Math.min(1, sightOn * 1.5)));
      }
    },
    setVisible(v: boolean) { root.visible = v; },
  };
}
