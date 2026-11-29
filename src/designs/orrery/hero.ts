// home: top of a small earth, a tree, a figure at a telescope, crescent moon, a rocket on a dashed path
import * as THREE from 'three';
import { soft } from './soft';
import { PAL } from './data';

export const EARTH_R = 3.4;
export const EARTH_C = new THREE.Vector3(0, -4.3, 0);
const KEY = new THREE.Vector3(-0.55, 0.75, 0.45); // soft key from upper left
const UP = new THREE.Vector3(0, 1, 0);

const ground = (x: number, z: number) => EARTH_C.y + Math.sqrt(EARTH_R * EARTH_R - x * x - z * z);

// a cylinder stretched between two points
function strut(mat: THREE.Material, r0: number, r1: number) {
  const g = new THREE.CylinderGeometry(r1, r0, 1, 10, 1); g.translate(0, 0.5, 0);
  const m = new THREE.Mesh(g, mat);
  const d = new THREE.Vector3();
  return Object.assign(m, {
    span(a: THREE.Vector3, b: THREE.Vector3) {
      d.subVectors(b, a); const l = d.length();
      m.position.copy(a); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / l));
    },
  });
}

export function buildHero(scene: THREE.Scene, aimAt: THREE.Vector3, mobile: boolean) {
  const root = new THREE.Group(); scene.add(root);
  const mats: THREE.ShaderMaterial[] = [];
  const M = (o: Parameters<typeof soft>[0]) => { const m = soft({ light: KEY, ...o }); mats.push(m); return m; };

  // earth
  const earth = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, 160, 96), M({ earth: true, shade: '#8a88b6', rim: '#ffd6cf', rimAmt: 0.55, soft: 0.45 }));
  earth.position.copy(EARTH_C); earth.rotation.x = 0.25;
  root.add(earth);

  // tree: leaning trunk, a cluster of soft round crowns
  const tree = new THREE.Group();
  const bark = M({ color: '#c49a94', shade: '#7f6f9a' });
  const t0 = strut(bark, 0.05, 0.03), t1 = strut(bark, 0.03, 0.018);
  t0.span(new THREE.Vector3(0, -0.03, 0), new THREE.Vector3(0.03, 0.34, 0)); t1.span(new THREE.Vector3(0.02, 0.3, 0), new THREE.Vector3(0.13, 0.45, 0.02));
  tree.add(t0, t1);
  const crowns: [number, number, number, number, string][] = [
    [0.0, 0.52, 0, 0.21, PAL.mint], [-0.16, 0.44, 0.04, 0.15, '#a7d6bd'], [0.17, 0.47, -0.02, 0.16, '#c2e8cf'],
    [0.04, 0.7, -0.02, 0.15, '#bfe6cc'], [-0.07, 0.62, 0.08, 0.12, '#cdeed6'], [0.14, 0.62, 0.07, 0.11, '#a7d6bd'],
  ];
  const ball = new THREE.IcosahedronGeometry(1, 4);
  crowns.forEach(([x, y, z, r, c]) => { const m = new THREE.Mesh(ball, M({ color: c, shade: '#7e93b9', rim: '#fff0d8', rimAmt: 0.3 })); m.position.set(x, y, z); m.scale.setScalar(r); tree.add(m); });
  const tx = -1.55, tz = 0.25;
  tree.position.set(tx, ground(tx, tz), tz); tree.rotation.z = -Math.atan2(tx, EARTH_R) * 0.9;
  root.add(tree);

  // telescope on a tripod
  const px = -0.42, pz = 0.6, py = ground(px, pz);
  const scope = new THREE.Group(); scope.position.set(px, py, pz); root.add(scope);
  const dark = M({ color: PAL.ink, shade: '#3a3350', rim: '#f7c7a7', rimAmt: 0.6 });
  const head = new THREE.Vector3(0, 0.44, 0);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + 0.5, leg = strut(dark, 0.009, 0.007);
    leg.span(new THREE.Vector3(Math.cos(a) * 0.15, -0.02, Math.sin(a) * 0.15), head); scope.add(leg);
  }
  const aim = new THREE.Group(); aim.position.copy(head); scope.add(aim);
  const tubeGeo = new THREE.CylinderGeometry(0.046, 0.034, 0.5, 24); tubeGeo.translate(0, 0.13, 0);
  aim.add(new THREE.Mesh(tubeGeo, M({ color: PAL.cream, shade: '#9d97be', rim: '#ffffff', rimAmt: 0.4 })));
  const bandGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.05, 24); bandGeo.translate(0, 0.34, 0);
  aim.add(new THREE.Mesh(bandGeo, M({ color: PAL.rose, shade: '#9a84a8' })));
  const eyeGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.06, 12); eyeGeo.translate(0, -0.14, 0);
  aim.add(new THREE.Mesh(eyeGeo, dark));

  // figure: a plain silhouette that leans to the eyepiece
  const body = strut(dark, 0.06, 0.036), arm = strut(dark, 0.013, 0.011);
  const legA = strut(dark, 0.017, 0.02), legB = strut(dark, 0.017, 0.02);
  const skull = new THREE.Mesh(ball, dark); skull.scale.setScalar(0.05);
  root.add(body, arm, skull, legA, legB);
  const hip = new THREE.Vector3(), side = new THREE.Vector3(), fA = new THREE.Vector3(), fB = new THREE.Vector3();

  // crescent moon, lit from behind on the right
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 48, 32), soft({ color: PAL.butter, light: new THREE.Vector3(1, 0.25, -0.75), soft: 0.08, shade: '#5a64b4', rim: '#fff4d6', rimAmt: 0.1 }));
  if (mobile) moon.position.set(1.25, 4.6, -2.6); else moon.position.set(3.35, 2.25, -2.6); root.add(moon);

  // rocket: launches from behind the horizon, arcs over, recedes
  const path = new THREE.CatmullRomCurve3(mobile ? [
    new THREE.Vector3(1.5, -1.6, -1.4), new THREE.Vector3(1.75, 0.2, -1.6), new THREE.Vector3(1.55, 1.3, -2.0),
    new THREE.Vector3(0.7, 1.75, -2.6), new THREE.Vector3(-0.3, 1.95, -3.8), new THREE.Vector3(-1.0, 2.1, -6.5),
  ] : [
    new THREE.Vector3(2.2, -1.4, -1.4), new THREE.Vector3(2.45, 0.35, -1.6), new THREE.Vector3(2.0, 1.55, -2.0),
    new THREE.Vector3(0.95, 2.15, -2.6), new THREE.Vector3(-0.1, 2.35, -3.8), new THREE.Vector3(-0.8, 2.5, -6.5),
  ]);
  const NP = 240, pts = path.getSpacedPoints(NP);
  const trailGeo = new THREE.BufferGeometry().setFromPoints(pts);
  const trail = new THREE.Line(trailGeo, new THREE.LineDashedMaterial({ color: '#fbf3e4', dashSize: 0.05, gapSize: 0.06, transparent: true, opacity: 0.7, depthWrite: false }));
  trail.computeLineDistances(); root.add(trail);
  const rocket = new THREE.Group(); root.add(rocket);
  const hullS = 1.5;
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.12, 6, 16), M({ color: PAL.cream, shade: '#9d97be', rim: '#ffffff' }));
  const noseG = new THREE.ConeGeometry(0.045, 0.07, 16); noseG.translate(0, 0.11, 0);
  const red = M({ color: PAL.rose, shade: '#9a84a8' });
  rocket.add(hull, new THREE.Mesh(noseG, red));
  for (let k = 0; k < 3; k++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.06, 0.05), red);
    const a = k * 2.094; f.position.set(Math.cos(a) * 0.05, -0.07, Math.sin(a) * 0.05); f.rotation.y = -a; rocket.add(f);
  }
  const flameG = new THREE.ConeGeometry(0.03, 0.09, 12); flameG.rotateX(Math.PI); flameG.translate(0, -0.13, 0);
  const flame = new THREE.Mesh(flameG, soft({ color: PAL.butter, emit: 0.85, rim: PAL.peach, rimAmt: 0.6 }));
  rocket.add(flame);

  // sight line: up the telescope toward the system
  const sightPts = Array.from({ length: 200 }, (_, i) => new THREE.Vector3(0, (i / 199) * 46, 0));
  const sight = new THREE.Line(new THREE.BufferGeometry().setFromPoints(sightPts), new THREE.LineDashedMaterial({ color: '#fbf3e4', dashSize: 0.1, gapSize: 0.12, transparent: true, opacity: 0, depthWrite: false }));
  sight.computeLineDistances(); root.add(sight);

  const pivot = new THREE.Vector3().copy(head).add(scope.position);
  const base = new THREE.Vector3().subVectors(aimAt, pivot).normalize();
  const dir = base.clone(), tmp = new THREE.Vector3(), q = new THREE.Quaternion();
  const eye = new THREE.Vector3(), skullP = new THREE.Vector3(), back = new THREE.Vector3(), feet = new THREE.Vector3(), sh = new THREE.Vector3(), grip = new THREE.Vector3();

  return {
    root, pivot, base, moon,
    // aim: pointer offset (nx, ny in -1..1) blended by w; sight: 0..1 reveal
    update(t: number, nx: number, ny: number, w: number, sightOn: number) {
      earth.rotation.y = t * 0.018;
      // telescope
      const yaw = Math.atan2(base.x, -base.z) + nx * 0.5 * w, pitch = Math.asin(base.y) + ny * 0.32 * w;
      dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      aim.quaternion.setFromUnitVectors(UP, dir);
      // figure follows the eyepiece
      eye.copy(dir).multiplyScalar(-0.17).add(pivot);
      back.set(-dir.x, 0, -dir.z).normalize();
      skullP.copy(eye).addScaledVector(back, 0.065); skullP.y += 0.005; skull.position.copy(skullP);
      feet.copy(skullP).addScaledVector(back, 0.07); feet.y = ground(feet.x, feet.z) - 0.01;
      sh.copy(skullP).addScaledVector(back, 0.02); sh.y -= 0.065;
      hip.lerpVectors(feet, sh, 0.42); hip.addScaledVector(back, 0.012);
      body.span(hip, sh);
      side.set(back.z, 0, -back.x);
      fA.copy(feet).addScaledVector(side, 0.03).addScaledVector(back, -0.015); fB.copy(feet).addScaledVector(side, -0.03).addScaledVector(back, 0.02);
      legA.span(fA, hip); legB.span(fB, hip);
      grip.copy(dir).multiplyScalar(0.02).add(pivot); tmp.copy(sh).addScaledVector(back, -0.01);
      arm.span(tmp, grip);
      // rocket
      const u = ((t / 52 + 0.47) % 1), s = Math.min(1, u / 0.06) * (1 - Math.max(0, (u - 0.86) / 0.14));
      path.getPointAt(u, rocket.position);
      rocket.quaternion.setFromUnitVectors(UP, path.getTangentAt(u, tmp));
      rocket.scale.setScalar(Math.max(0.001, s) * hullS);
      flame.scale.set(1, 0.8 + 0.25 * Math.sin(t * 19) + 0.15 * Math.sin(t * 31), 1);
      trailGeo.setDrawRange(0, Math.floor(u * NP));
      // sight line
      const sm = sight.material as THREE.LineDashedMaterial;
      sm.opacity = sightOn * 0.75; sight.visible = sightOn > 0.01;
      if (sight.visible) {
        q.setFromUnitVectors(UP, dir); sight.quaternion.copy(q);
        sight.position.copy(pivot).addScaledVector(dir, 0.4);
        sight.geometry.setDrawRange(0, Math.ceil(200 * Math.min(1, sightOn * 1.6)));
      }
    },
    setVisible(v: boolean) { root.visible = v; },
  };
}
