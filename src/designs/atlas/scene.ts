// one renderer: sky sphere, hatched earth + moon, the orrery of work. e: 0 hero, 1 overview, 2..N+1 plates, N+2 overview
import * as THREE from 'three';
import { createSky, SKY_R } from './sky';
import { earthMaterial, hatchMaterial } from './hatch';
import { BUILDERS, makeMats, makeSun, circle, segs, type BodyObj } from './bodies';
import { BODIES, ORBITS, RIM, INK, MONTHS, EDGES, RIM_SPAN } from './data';

const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TAN = Math.tan(THREE.MathUtils.degToRad(20));
const rad = THREE.MathUtils.degToRad;

export function createScene(canvas: HTMLCanvasElement, mobile: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
  const dprMats: { uniforms: Record<string, THREE.IUniform> }[] = [];

  // sky
  const S = createSky(mobile);
  const skyHold = new THREE.Group(); // follows camera position
  const poleQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.sin(rad(28)) * Math.cos(rad(40)), Math.sin(rad(40)), -Math.cos(rad(28)) * Math.cos(rad(40))).normalize());
  skyHold.quaternion.copy(poleQ);
  skyHold.add(S.sky);
  scene.add(skyHold);
  dprMats.push(S.starMat);

  // earth: horizon is its top
  const earthLight = new THREE.Vector3(0.5, 0.8, 0.45).normalize();
  const eMat = earthMaterial(INK.ground, INK.lilac, INK.mint, INK.lilac, earthLight);
  dprMats.push(eMat);
  const earthPivot = new THREE.Group(); scene.add(earthPivot);
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 100), eMat);
  earth.rotation.set(-0.55, 0, 0.18);
  const earthSpin = new THREE.Group(); earthSpin.add(earth); earthPivot.add(earthSpin);
  // atmosphere: billboard hairline rings
  const atm = new THREE.Group(); earthPivot.add(atm);
  const atmMats = [0.85, 0.4, 0.22, 0.12].map((o) => new THREE.LineBasicMaterial({ color: INK.lilac, transparent: true, opacity: o, depthWrite: false }));
  const atmDash = new THREE.LineDashedMaterial({ color: INK.peach, transparent: true, opacity: 0.5, dashSize: 0.012, gapSize: 0.012, depthWrite: false });
  [1.0, 1.012, 1.028, 1.05].forEach((r, i) => {
    const p: THREE.Vector3[] = []; for (let k = 0; k <= 400; k++) { const a = (k / 400) * Math.PI * 2; p.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)); }
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), atmMats[i]); atm.add(l);
  });
  { const p: THREE.Vector3[] = []; for (let k = 0; k <= 400; k++) { const a = (k / 400) * Math.PI * 2; p.push(new THREE.Vector3(Math.cos(a) * 1.075, Math.sin(a) * 1.075, 0)); }
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), atmDash); l.computeLineDistances(); atm.add(l); }

  // moon: crescent from back light
  const moonMat = hatchMaterial({ ink: INK.butter, ground: INK.ground, light: new THREE.Vector3(60, 8, -40), space: 3.6, ax: new THREE.Vector3(0.2, 1, 0) });
  dprMats.push(moonMat);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), moonMat);
  scene.add(moon);

  // orrery
  const orrery = new THREE.Group(); scene.add(orrery);
  const spin = new THREE.Group(); orrery.add(spin);
  type LM = THREE.LineBasicMaterial | THREE.LineDashedMaterial;
  const lineMats: { m: LM; o: number; b: number }[] = [];
  const reg = <T extends LM>(m: T, b = -1) => { lineMats.push({ m, o: m.opacity, b }); return m; };
  const dotMats: { m: THREE.ShaderMaterial; b: number }[] = [];

  const orbitMat = reg(new THREE.LineBasicMaterial({ color: INK.lilac, transparent: true, opacity: 0.55 }));
  const hotOrbit = reg(new THREE.LineBasicMaterial({ color: INK.peach, transparent: true, opacity: 0.9 }));
  const orbitLines = ORBITS.map((o) => {
    const p: THREE.Vector3[] = []; for (let k = 0; k <= 256; k++) { const a = (k / 256) * Math.PI * 2; p.push(new THREE.Vector3(Math.sin(a) * o.r, 0, Math.cos(a) * o.r)); }
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), orbitMat); spin.add(l); return l;
  });
  // active arc: short peach arc at the front, not spun
  const arcG = new THREE.BufferGeometry(); arcG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(65 * 3), 3));
  const arc = new THREE.Line(arcG, hotOrbit); orrery.add(arc);

  // rim: month scale, Oct '25 .. Nov '26
  const rimL: number[] = [], rimF: number[] = [];
  const span = rad(RIM_SPAN);
  circle(rimL, RIM, 0, 0, span, 220); circle(rimL, RIM + 0.14, 0, 0, span, 220);
  circle(rimF, RIM + 0.26, 0, 0, Math.PI * 2, 220);
  for (let m = 0; m < MONTHS; m++) for (let q = 0; q < 8; q++) {
    const a = rad(EDGES[m] + ((EDGES[m + 1] - EDGES[m]) * q) / 8), l = q === 0 ? 0.14 : q === 4 ? 0.08 : 0.045;
    rimL.push(Math.sin(a) * RIM, 0, Math.cos(a) * RIM, Math.sin(a) * (RIM + l), 0, Math.cos(a) * (RIM + l));
  }
  { const a = span; rimL.push(Math.sin(a) * RIM, 0, Math.cos(a) * RIM, Math.sin(a) * (RIM + 0.14), 0, Math.cos(a) * (RIM + 0.14)); }
  for (let k = 0; k < 72; k++) { const a = (k / 72) * Math.PI * 2; rimF.push(Math.sin(a) * (RIM + 0.22), 0, Math.cos(a) * (RIM + 0.22), Math.sin(a) * (RIM + 0.26), 0, Math.cos(a) * (RIM + 0.26)); }
  // inner fine circles
  for (let r = 0.45; r < 1.2; r += 0.25) circle(rimF, r, 0, 0, Math.PI * 2, 96);
  const rimMat = reg(new THREE.LineBasicMaterial({ color: INK.lilac, transparent: true, opacity: 0.6 }));
  const rimFMat = reg(new THREE.LineBasicMaterial({ color: INK.lilac, transparent: true, opacity: 0.22 }));
  spin.add(segs(rimL, rimMat), segs(rimF, rimFMat));

  // sun
  const sun = makeSun();
  sun.lineMats.forEach((m) => reg(m));
  spin.add(sun.g);
  const hatchMats: { m: THREE.ShaderMaterial; b: number }[] = sun.mats.map((m) => ({ m, b: -1 }));

  // bodies
  const sunW = new THREE.Vector3();
  const armMat = reg(new THREE.LineDashedMaterial({ color: INK.lilac, transparent: true, opacity: 0.32, dashSize: 0.03, gapSize: 0.03 }));
  const bodies: (BodyObj & { anchor: THREE.Object3D; r: number; a: number })[] = BODIES.map((b, bi) => {
    const Mb = makeMats();
    [Mb.line, Mb.faint, Mb.hot, Mb.dash].forEach((m) => reg(m, bi));
    dotMats.push({ m: Mb.dots, b: bi }, { m: Mb.hotDots, b: bi });
    dprMats.push(Mb.dots, Mb.hotDots);
    const o = BUILDERS[b.w.id](Mb, sunW);
    const r = ORBITS[b.orbit].r, a = rad(b.angle);
    o.group.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
    spin.add(o.group);
    const anchor = new THREE.Object3D(); anchor.position.set(0, 0.13, 0); o.group.add(anchor);
    hatchMats.push(...o.spheres.map((m) => ({ m, b: bi })));
    const arm = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36), new THREE.Vector3(Math.sin(a) * (r - 0.14), 0, Math.cos(a) * (r - 0.14))]), armMat);
    arm.computeLineDistances(); spin.add(arm);
    return { ...o, anchor, r, a };
  });
  dprMats.push(...hatchMats.map((h) => h.m));
  const N = bodies.length;

  // layout, by aspect
  let aspect = 1, W = 1, H = 1;
  let Re = 5, Dh = 10.5, Dov = 7.6, horizonY = 0.6;
  const O = new THREE.Vector3();
  const tilt = new THREE.Quaternion();
  const C_OV = new THREE.Vector3(0, 0, 0);
  const OV_LOOK = new THREE.Vector3();
  function layout() {
    const narrow = aspect < 0.8;
    // earth
    Re = narrow ? 2.1 : 5; Dh = 10.5; horizonY = narrow ? 0.66 : 0.62;
    const yTop = -Dh * (2 * horizonY - 1) * TAN;
    earthPivot.position.set(0, yTop - Re, -Dh);
    earth.scale.setScalar(Re); atm.scale.setScalar(Re);
    // moon
    const mx = narrow ? 0.58 : 0.62, my = narrow ? 0.8 : 0.52;
    moon.position.set(12 * TAN * aspect * mx, 12 * TAN * my, -12);
    moon.scale.setScalar(narrow ? 0.4 : 0.55);
    // orrery
    const el = narrow ? 0.78 : 0.5;
    tilt.setFromAxisAngle(new THREE.Vector3(1, 0, 0), el);
    orrery.quaternion.copy(tilt);
    const halfW = RIM + 0.55, halfH = (RIM + 0.4) * Math.sin(el) + 0.45;
    Dov = Math.max(halfW / (TAN * aspect * (narrow ? 0.9 : 0.6)), halfH / (TAN * (narrow ? 0.5 : 0.86)));
    O.set(narrow ? 0 : Dov * TAN * aspect * 0.32, narrow ? Dov * TAN * 0.3 : -Dov * TAN * 0.02, -Dov);
    OV_LOOK.set(0, 0, -Dov);
    orrery.position.copy(O);
    sunW.copy(O);
  }

  // camera targets
  const camP = new THREE.Vector3(), look = new THREE.Vector3();
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), la = new THREE.Vector3(), lb = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  // focus seat: front-left, so the star lights the body from the right
  const FOCUS = rad(-58);
  const spinOf = (i: number) => FOCUS - bodies[i].a;
  const front = (r: number, out: THREE.Vector3) => out.set(Math.sin(FOCUS) * r, 0, Math.cos(FOCUS) * r).applyQuaternion(tilt).add(O);
  const ext = 0.34;
  function plateCam(r: number, pull: number, out: THREE.Vector3, lk: THREE.Vector3) {
    const P = front(r, tmp);
    const narrow = aspect < 0.8;
    const fd = (narrow ? ext / (TAN * aspect * 0.78) : ext / (TAN * 0.56)) * (1 + pull);
    const dir = C_OV.clone().sub(P).normalize();
    // lower the view a touch: more profile, still a plan
    dir.y -= 0.12; dir.normalize();
    out.copy(P).addScaledVector(dir, fd);
    const hh = TAN * fd;
    lk.copy(P);
    if (narrow) lk.y -= hh * 0.5 * (1 - Math.min(1, pull)); else lk.x += hh * aspect * 0.4 * (1 - Math.min(1, pull));
  }
  function ovCam(out: THREE.Vector3, lk: THREE.Vector3) { out.copy(C_OV); lk.copy(OV_LOOK); }
  function heroCam(out: THREE.Vector3, lk: THREE.Vector3) { out.set(0, 0, 0); lk.set(0, 0, -1); }

  let pointer = { x: 0, y: 0 };
  const skyQ = new THREE.Quaternion();
  const yAxis = new THREE.Vector3(0, 1, 0);
  let focusK = 0, activeI = -1;

  function setState(e: number, t: number) {
    const k = Math.max(0, Math.min(N + 2, e));
    let spinA = spinOf(0), pull = 0;
    if (k <= 1) {
      heroCam(pa, la); ovCam(pb, lb);
      const u = ss(0, 1, k);
      camP.lerpVectors(pa, pb, u); look.lerpVectors(la, lb, u);
      focusK = 0;
    } else if (k <= 2) {
      const u = k - 1;
      ovCam(pa, la); plateCam(bodies[0].r, 0, pb, lb);
      const ve = ss(0, 1, u);
      camP.lerpVectors(pa, pb, ve); look.lerpVectors(la, lb, ve);
      focusK = ve;
    } else if (k < N + 1) {
      const j = Math.floor(k) - 2, u = k - 2 - j;
      spinA = spinOf(j) + (spinOf(j + 1) - spinOf(j)) * u;
      pull = Math.sin(Math.PI * u) * 0.9;
      const r = bodies[j].r + (bodies[j + 1].r - bodies[j].r) * u;
      plateCam(r, pull, camP, look);
      focusK = 1;
    } else {
      const u = k - N - 1;
      spinA = spinOf(N - 1);
      plateCam(bodies[N - 1].r, 0, pa, la); ovCam(pb, lb);
      const ve = ss(0, 1, u);
      camP.lerpVectors(pa, pb, ve); look.lerpVectors(la, lb, ve);
      focusK = 1 - ve;
    }
    spin.rotation.y = spinA;
    camera.position.copy(camP);
    camera.lookAt(look);
    // pointer: a small turn of the view
    camera.rotateY(-pointer.x * 0.02 * (1 - focusK * 0.5));
    camera.rotateX(-pointer.y * 0.014 * (1 - focusK * 0.5));

    // sky: turns about the pole like a planisphere
    skyHold.position.copy(camera.position);
    skyQ.setFromAxisAngle(yAxis, 0.6 + k * 0.21 + t * 0.004 + pointer.x * 0.03);
    S.sky.quaternion.copy(skyQ);
    S.setOp(1 - 0.35 * ss(0.5, 1.5, k));

    // earth: sinks and rolls forward
    const sink = ss(0.05, 0.95, k);
    earthPivot.position.y = (-Dh * (2 * horizonY - 1) * TAN - Re) - sink * Re * 1.3;
    earthPivot.rotation.x = sink * 0.35;
    earthSpin.rotation.y = t * 0.012 + k * 0.5;
    earthPivot.visible = k < 1.05;
    atm.quaternion.copy(camera.quaternion).premultiply(earthPivot.quaternion.clone().invert());
    eMat.uniforms.uOp.value = 1;
    // moon
    moon.visible = k < 1;
    moonMat.uniforms.uOp.value = 1 - ss(0.2, 0.7, k);
    moon.rotation.y = t * 0.01;

    // active body + its nearness to the seat
    const ai = k >= 1.5 && k < N + 1.5 ? Math.max(0, Math.min(N - 1, Math.round(k - 2))) : -1;
    activeI = ai;
    const near = ai >= 0 ? 1 - Math.min(1, Math.abs(k - 2 - ai) * 2.2) : 0;
    // orrery fade + draw-on; others dim while a plate is up
    const ok = ss(0.3, 0.95, k);
    orrery.visible = ok > 0.001;
    const dimK = focusK * 0.8;
    const f = (b: number) => (b < 0 ? 1 : b === ai ? 1 : 1 - dimK);
    for (const { m, o, b } of lineMats) m.opacity = o * ok * (b < 0 ? 1 - dimK * 0.4 : f(b));
    for (const { m, b } of hatchMats) m.uniforms.uOp.value = ok * (b < 0 ? 1 : f(b));
    for (const { m, b } of dotMats) m.uniforms.uOp.value = ok * f(b);
    orbitLines.forEach((l, i) => l.geometry.setDrawRange(0, Math.floor(257 * ss(0.3 + i * 0.08, 0.85 + i * 0.05, k))));
    // active arc at the seat
    if (ai >= 0) {
      const r = bodies[ai].r, p = arcG.attributes.position as THREE.BufferAttribute;
      const w = 0.42 * near;
      for (let q = 0; q <= 64; q++) { const a = FOCUS - w + (2 * w * q) / 64; p.setXYZ(q, Math.sin(a) * r, 0, Math.cos(a) * r); }
      p.needsUpdate = true; arc.visible = near > 0.02;
    } else arc.visible = false;

    // billboard sun rays
    sun.rays.quaternion.copy(spin.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(camera.quaternion));
    for (const b of bodies) b.tick(t);
    return { focusK };
  }

  function resize(w: number, h: number) {
    W = w; H = h; aspect = w / h;
    camera.aspect = aspect; camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    layout();
  }
  function setDpr(d: number) {
    renderer.setPixelRatio(d);
    for (const m of dprMats) m.uniforms.uDpr.value = d;
  }

  const pv = new THREE.Vector3(), cv = new THREE.Vector3();
  const toScreen = (v: THREE.Vector3) => { pv.copy(v).project(camera); return { x: (pv.x * 0.5 + 0.5) * W, y: (-pv.y * 0.5 + 0.5) * H, z: pv.z }; };
  function bodyScreen(i: number) { bodies[i].anchor.getWorldPosition(cv); return toScreen(cv); }
  function orbitScreen(i: number) { const a = rad(348) + spin.rotation.y; cv.set(Math.sin(a) * ORBITS[i].r, 0, Math.cos(a) * ORBITS[i].r).applyQuaternion(tilt).add(O); return toScreen(cv); }
  function sunScreen() { return toScreen(cv.copy(O)); }
  function rimScreen(deg: number) { const a = rad(deg) + spin.rotation.y; cv.set(Math.sin(a) * (RIM + 0.42), 0, Math.cos(a) * (RIM + 0.42)).applyQuaternion(tilt).add(O); const s = toScreen(cv); return { ...s, a }; }
  function skyScreen(p: THREE.Vector3) { cv.copy(p).applyMatrix4(S.sky.matrixWorld); const s = toScreen(cv); return s; }
  // earth top: anchor for the horizon figures; returns screen pos + local tilt
  // silhouette circle of the earth seen from the camera; phi 0 = top
  const hc = new THREE.Vector3(), hu = new THREE.Vector3(), hv = new THREE.Vector3();
  function silhouette(phi: number, out: THREE.Vector3) {
    const c = hc.copy(earthPivot.position).sub(camera.position); const d = c.length();
    const cs = c.clone().multiplyScalar(1 - (Re * Re) / (d * d)); const rs = (Re * Math.sqrt(d * d - Re * Re)) / d;
    const n = c.clone().normalize();
    hv.set(0, 1, 0).addScaledVector(n, -n.y).normalize();
    hu.crossVectors(hv, n).normalize();
    return out.copy(cs).addScaledVector(hv, Math.cos(phi) * rs).addScaledVector(hu, -Math.sin(phi) * rs).add(camera.position);
  }
  function horizon(phi: number) {
    const s = toScreen(silhouette(phi, cv));
    const s2 = toScreen(silhouette(phi + 0.002, cv));
    return { x: s.x, y: s.y, ang: Math.atan2(s2.y - s.y, s2.x - s.x) };
  }
  function moonScreen() { return toScreen(moon.position); }

  return {
    renderer, setState, resize, setDpr, bodyScreen, orbitScreen, rimScreen, sunScreen, skyScreen, horizon, moonScreen,
    marks: S.marks, N,
    setPointer: (x: number, y: number) => { pointer = { x, y }; },
    render: () => renderer.render(scene, camera),
    get active() { return activeI; },
    get skyR() { return SKY_R; },
  };
}
export type AtlasScene = ReturnType<typeof createScene>;
