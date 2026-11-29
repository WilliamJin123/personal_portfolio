// celestial sphere: stars by magnitude, graticule, ecliptic, asterisms
import * as THREE from 'three';
import { starMaterial } from './hatch';
import { INK } from './data';

export const SKY_R = 60;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const sph = (ra: number, dec: number, r = SKY_R) => new THREE.Vector3(Math.cos(dec) * Math.cos(ra) * r, Math.sin(dec) * r, -Math.cos(dec) * Math.sin(ra) * r);

export function createSky(mobile: boolean) {
  const R = rng(7);
  // sky group: rotates about the celestial pole (local +y)
  const sky = new THREE.Group();

  // stars: uniform + a galactic band
  const n = mobile ? 1500 : 2600;
  const pos = new Float32Array(n * 3), mag = new Float32Array(n), seed = new Float32Array(n);
  const galN = new THREE.Vector3(0.45, 0.4, 0.8).normalize();
  const v = new THREE.Vector3();
  const bright: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const band = i % 5 < 2;
    for (;;) {
      v.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1);
      const l = v.length(); if (l > 1 || l < 0.1) continue;
      v.divideScalar(l);
      if (band) { const d = v.dot(galN); if (Math.abs(d) > 0.18 * Math.sqrt(R())) continue; }
      break;
    }
    v.multiplyScalar(SKY_R);
    pos.set([v.x, v.y, v.z], i * 3);
    // magnitude: few bright, many faint
    const m = band ? 3.6 + R() * 2.4 : 6 - Math.pow(R(), 3.2) * 6.4;
    mag[i] = m; seed[i] = R();
    if (m < 2.6) bright.push(v.clone());
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
  sg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const starMat = starMaterial();
  const stars = new THREE.Points(sg, starMat);
  stars.frustumCulled = false;
  sky.add(stars);

  // graticule: dec circles each 15 deg, hour lines each 2h
  const g: number[] = [];
  const seg = 160;
  for (let d = -75; d <= 75; d += 15) {
    const dec = THREE.MathUtils.degToRad(d);
    for (let k = 0; k < seg; k++) { const a = sph((k / seg) * Math.PI * 2, dec), b = sph(((k + 1) / seg) * Math.PI * 2, dec); g.push(a.x, a.y, a.z, b.x, b.y, b.z); }
  }
  for (let h = 0; h < 24; h += 2) {
    const ra = (h / 24) * Math.PI * 2;
    for (let k = 0; k < 60; k++) {
      const d0 = THREE.MathUtils.degToRad(-75 + (k / 60) * 150), d1 = THREE.MathUtils.degToRad(-75 + ((k + 1) / 60) * 150);
      const a = sph(ra, d0), b = sph(ra, d1); g.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  // fine dec ticks along each hour line, atlas scale
  for (let h = 0; h < 24; h += 2) {
    const ra = (h / 24) * Math.PI * 2;
    for (let d = -70; d <= 70; d += 5) {
      if (d % 15 === 0) continue;
      const dec = THREE.MathUtils.degToRad(d), w = 0.012;
      const a = sph(ra - w, dec), b = sph(ra + w, dec); g.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(g, 3));
  const gridMat = new THREE.LineBasicMaterial({ color: INK.lilac, transparent: true, opacity: 0.2, depthWrite: false });
  const grid = new THREE.LineSegments(gg, gridMat);
  grid.frustumCulled = false;
  sky.add(grid);

  // ecliptic: tilted great circle, dashed
  const ep: THREE.Vector3[] = [];
  const tilt = new THREE.Matrix4().makeRotationX(THREE.MathUtils.degToRad(23.4));
  for (let k = 0; k <= 360; k++) ep.push(sph((k / 360) * Math.PI * 2, 0).applyMatrix4(tilt));
  const eg = new THREE.BufferGeometry().setFromPoints(ep);
  const eclMat = new THREE.LineDashedMaterial({ color: INK.peach, dashSize: 0.5, gapSize: 0.45, transparent: true, opacity: 0.45, depthWrite: false });
  const ecl = new THREE.Line(eg, eclMat); ecl.computeLineDistances(); ecl.frustumCulled = false;
  sky.add(ecl);

  // asterisms: chains through near bright stars, stopped short of each star
  const c: number[] = [];
  const used = new Set<number>();
  const chains = 22;
  for (let k = 0; k < chains; k++) {
    let i = Math.floor(R() * bright.length);
    if (used.has(i)) continue;
    const len = 4 + Math.floor(R() * 4);
    for (let s = 0; s < len; s++) {
      used.add(i);
      let best = -1, bd = 1e9;
      for (let j = 0; j < bright.length; j++) {
        if (used.has(j)) continue;
        const d = bright[i].distanceTo(bright[j]);
        if (d < bd && d > 3) { bd = d; best = j; }
      }
      if (best < 0 || bd > 9) break;
      const a = bright[i], b = bright[best], gap = 0.9 / bd;
      const p = a.clone().lerp(b, gap), q = a.clone().lerp(b, 1 - gap);
      c.push(p.x, p.y, p.z, q.x, q.y, q.z);
      i = best;
    }
  }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(c, 3));
  const conMat = new THREE.LineBasicMaterial({ color: INK.butter, transparent: true, opacity: 0.42, depthWrite: false });
  const con = new THREE.LineSegments(cg, conMat); con.frustumCulled = false;
  sky.add(con);

  // label anchors: graticule crossings
  const marks = [
    { t: '+60°', p: sph(Math.PI * 0.5, THREE.MathUtils.degToRad(60)) },
    { t: '+45°', p: sph(Math.PI * 0.62, THREE.MathUtils.degToRad(45)) },
    { t: '+30°', p: sph(Math.PI * 0.74, THREE.MathUtils.degToRad(30)) },
    { t: 'VI h', p: sph(Math.PI * 0.5, THREE.MathUtils.degToRad(22)) },
    { t: 'VIII h', p: sph((Math.PI * 2 * 8) / 24, THREE.MathUtils.degToRad(37)) },
    { t: 'IV h', p: sph((Math.PI * 2 * 4) / 24, THREE.MathUtils.degToRad(37)) },
  ];

  return {
    sky, starMat, gridMat, eclMat, conMat, marks,
    setOp(k: number) { starMat.uniforms.uOp.value = k; gridMat.opacity = 0.2 * k; eclMat.opacity = 0.45 * k; conMat.opacity = 0.42 * k; },
  };
}
