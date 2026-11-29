// one renderer. camera path: home -> up the telescope's line -> overview -> each body in its own framing
import * as THREE from 'three';
import { buildHero } from './hero';
import { buildSystem } from './system';
import { buildDome, buildStars, buildDust } from './sky';
import { BODIES } from './data';

const N = BODIES.length;
const Y = new THREE.Vector3(0, 1, 0);
export const S = new THREE.Vector3(26, 34, -24); // system centre, on the telescope's line
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bez = (o: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, t: number) => {
  const u = 1 - t;
  return o.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t);
};

export interface View { pos: THREE.Vector3; look: THREE.Vector3; par: number }

export function createScene(canvas: HTMLCanvasElement, mobile: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x070915, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const FOV = mobile ? 46 : 30;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, 1200);

  const { dome, mat: domeMat } = buildDome();
  const stars = buildStars(mobile ? 6000 : 11000, mobile);
  scene.add(dome, stars.pts);
  const hero = buildHero(scene, S, mobile);
  const sys = buildSystem(scene, S, mobile);
  const dust = buildDust(mobile ? 260 : 420, new THREE.Vector3(-1, 3, -3), S.clone().add(new THREE.Vector3(-2, 6, 14)), 8);
  scene.add(dust.pts);

  let aspect = 1;
  const tanV = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const home = (): View => mobile
    ? { pos: new THREE.Vector3(0, 0.62, 7.4), look: new THREE.Vector3(0, 0.14, 0), par: 0.18 }
    : { pos: new THREE.Vector3(0, 0.62, 9), look: new THREE.Vector3(0, 0.3, 0), par: 0.2 };
  const overview = (): View => mobile
    ? { pos: S.clone().add(new THREE.Vector3(0, 50, 25)), look: S.clone().add(new THREE.Vector3(0, -3, 11.5)), par: 0.8 }
    : { pos: S.clone().add(new THREE.Vector3(-1, 25, 45)), look: S.clone().add(new THREE.Vector3(aspect > 1.5 ? 7.6 : 6, -2, 0)), par: 0.7 };

  // body framing from its config: phase/elev around the sun line, body placed at (bx, by) on screen
  const sd = new THREE.Vector3(), dir = new THREE.Vector3(), fw = new THREE.Vector3(), rt = new THREE.Vector3(), cu = new THREE.Vector3();
  const focus = (i: number): View => {
    const o = sys.orbs[i], f = o.b.frame, r = o.b.r * (f.kind === 'pair' ? 1.55 : 1);
    sd.subVectors(S, o.pos).setY(0).normalize();
    const sign = f.side === 'r' ? -1 : 1;
    const ph = THREE.MathUtils.degToRad(f.phase) * sign, el = THREE.MathUtils.degToRad(f.elev);
    dir.copy(sd).applyAxisAngle(Y, ph).multiplyScalar(Math.cos(el)).addScaledVector(Y, Math.sin(el)).normalize();
    // eclipse: sit on the sun-body line, nudged so a sliver of the star clears the limb
    if (f.kind === 'eclipse') dir.copy(sd).negate().addScaledVector(Y, Math.tan(el) * (mobile ? 0.25 : 1)).normalize();
    const limb = f.kind === 'limb' && !mobile; // phone: the limb shot reads dark under the card, so frame it whole
    const dist = (f.kind === 'limb' && mobile ? 4.4 : f.dist) * (mobile ? 1.5 : 1);
    const D = dist * r;
    const pos = o.pos.clone().addScaledVector(dir, D);
    fw.subVectors(o.pos, pos).normalize(); rt.crossVectors(fw, Y).normalize(); cu.crossVectors(rt, fw);
    let bx = f.bx, by = f.by;
    if (mobile) { bx = 0; by = 0.44; }
    if (limb) {
      // the limb runs down the screen at bx; centre sits off-frame left
      const tanH = tanV * aspect; bx = Math.tan(Math.atan(f.bx * tanH) - Math.asin(1 / dist)) / tanH; by = 0;
    }
    const hh = D * tanV, hw = hh * aspect;
    const look = o.pos.clone().addScaledVector(rt, -bx * hw).addScaledVector(cu, -by * hh);
    return { pos, look, par: r * 0.25 };
  };
  const homeEnd = (): View => mobile
    ? { pos: new THREE.Vector3(0, 0.62, 7.4), look: new THREE.Vector3(0, 3.4, 0), par: 0.18 }
    : { pos: new THREE.Vector3(-1.2, 1.0, 7.4), look: new THREE.Vector3(-2.6, 1.85, 0), par: 0.2 };
  const view = (k: number) => (k <= 0 ? overview() : focus(Math.min(N, k) - 1));

  const pos = new THREE.Vector3(), look = new THREE.Vector3();
  const a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), l1 = new THREE.Vector3(), l2 = new THREE.Vector3();
  const right = new THREE.Vector3(), upv = new THREE.Vector3(), tmp = new THREE.Vector3(), pv = new THREE.Vector3(), fc = new THREE.Vector3();
  const starMats = [stars.mat];

  function aimCamera(v: THREE.Vector3, l: THREE.Vector3, par: number, px: number, py: number) {
    camera.position.copy(v); camera.lookAt(l); camera.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld, 0); upv.setFromMatrixColumn(camera.matrixWorld, 1);
    camera.position.addScaledVector(right, px * par).addScaledVector(upv, -py * par * 0.5);
    camera.lookAt(l); camera.updateMatrixWorld();
    dome.position.copy(camera.position); stars.pts.position.copy(camera.position);
  }

  // g: 0 home .. 2 overview .. 2+N last body. px/py pointer -1..1
  function setState(g: number, t: number, px: number, py: number, end = false) {
    stars.mat.uniforms.uT.value = t;
    if (end) {
      const v = homeEnd();
      aimCamera(v.pos, v.look, v.par, px, py);
      domeMat.uniforms.uLift.value = 0; dust.mat.uniforms.uO.value = 0;
      hero.setVisible(true); sys.root.visible = false;
      hero.update(t, px, -py, 1, 0);
      return;
    }
    sys.update(t);
    let par: number;
    if (g < 2) {
      const h = home(), o = overview();
      const p = ss(0.03, 1.97, g), pe = p * p * (3 - 2 * p) * 0.5 + p * 0.5;
      const D = hero.base;
      a1.copy(h.pos).add(tmp.set(0, 1.0, 0)).addScaledVector(D, 3);
      a2.copy(o.pos).addScaledVector(D, -18);
      bez(pos, h.pos, a1, a2, o.pos, pe);
      l1.copy(hero.pivot).addScaledVector(D, 10);
      l2.copy(S).addScaledVector(D, -5);
      bez(look, h.look, l1, l2, o.look, Math.min(1, pe * 1.08));
      par = h.par + (o.par - h.par) * p;
    } else {
      const s = Math.min(N, g - 2), k = Math.floor(s), f = s - k;
      const e = ss(0.12, 0.88, f);
      const A = view(k), B = view(Math.min(N, k + 1));
      pos.lerpVectors(A.pos, B.pos, e); look.lerpVectors(A.look, B.look, e);
      // lift over the plane between bodies, never through the star
      const lift = Math.sin(Math.PI * e) * A.pos.distanceTo(B.pos);
      pos.y += lift * 0.3; pos.addScaledVector(tmp.subVectors(pos, S).setY(0).normalize(), lift * 0.1);
      par = A.par + (B.par - A.par) * e;
    }
    aimCamera(pos, look, par, px, py);
    domeMat.uniforms.uLift.value = ss(0.2, 1.6, g);
    dust.mat.uniforms.uO.value = ss(0.15, 0.6, g) * (1 - ss(1.5, 2.1, g));
    dust.pts.visible = g > 0.12 && g < 2.15;

    const homeOn = g < 1.5;
    hero.setVisible(homeOn);
    if (homeOn) hero.update(t, px, -py, 1 - ss(0.02, 0.3, g), ss(0.05, 0.5, g) * (1 - 0.7 * ss(0.6, 0.95, g)) * (1 - ss(1.1, 1.5, g))); // sight line dims under the climb text
    sys.root.visible = g > 0.5;
    // bodies near the lens or under the panel step aside, so the one in view reads clean
    const fa = Math.floor(g - 2) - 1, fb = Math.ceil(g - 2) - 1, fwt = ss(2.2, 2.9, g);
    const lo = 1.6 + fwt * 4, hi = 3.4 + fwt * 6;
    const kf = Math.max(0, Math.min(N - 1, Math.round(g - 3))), fo = sys.orbs[kf];
    fc.copy(fo.pos).project(camera);
    const fR = fo.b.r * 2.4 / camera.position.distanceTo(fo.pos) / tanV; // focus body reach, NDC
    sys.orbs.forEach((o, i) => {
      if (i === fa || i === fb) { o.group.scale.setScalar(1); return; }
      const d = camera.position.distanceTo(o.pos);
      pv.copy(o.pos).project(camera);
      const side = BODIES[kf].frame.side;
      const under = fwt * (mobile ? ss(0.05, -0.3, pv.y) : side === 'r' ? ss(0.0, 0.25, pv.x) : ss(0.0, -0.25, pv.x));
      // anything in frame near the subject steps aside too
      const near = fwt * ss(fR * 2.2, fR * 1.3, Math.hypot((pv.x - fc.x) * aspect, pv.y - fc.y));
      o.group.scale.setScalar(Math.max(0.001, ss(lo, hi, d) * (1 - under) * (1 - near)));
    });
  }

  function project(v: THREE.Vector3, w: number, h: number) {
    pv.copy(v).project(camera);
    return { x: (pv.x * 0.5 + 0.5) * w, y: (-pv.y * 0.5 + 0.5) * h, front: pv.z < 1 };
  }
  const pxPer = (v: THREE.Vector3, h: number) => h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.distanceTo(v));

  return {
    setState, project, pxPer, camera,
    orbs: sys.orbs,
    ringPoint: sys.ringPoint,
    paintNext() { const t = sys.paintNext(); if (t) renderer.initTexture(t); return !!t; },
    render: () => renderer.render(scene, camera),
    setDpr(d: number) { renderer.setPixelRatio(d); starMats.forEach((m) => (m.uniforms.uPx.value = d)); dust.mat.uniforms.uPx.value = d; },
    setTwinkle(on: boolean) { starMats.forEach((m) => (m.uniforms.uTw.value = on ? 1 : 0)); },
    resize(w: number, h: number) { aspect = w / h; renderer.setSize(w, h, false); camera.aspect = aspect; camera.updateProjectionMatrix(); },
    compile: () => renderer.compile(scene, camera),
  };
}
export type NocturneScene = ReturnType<typeof createScene>;
