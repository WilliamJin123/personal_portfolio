// one renderer; camera path: home -> up the telescope line -> the system -> body by body
import * as THREE from 'three';
import { buildHero } from './hero';
import { buildSystem } from './system';
import { BODIES } from './data';

const N = BODIES.length;
const Y = new THREE.Vector3(0, 1, 0);
export const S = new THREE.Vector3(24, 31, -20); // system centre, along the telescope's line
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bez = (o: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, t: number) => {
  const u = 1 - t;
  return o.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t);
};

function stars(count: number, inner: number, outer: number, center: THREE.Vector3, size: [number, number], atten: boolean, corridor?: [THREE.Vector3, THREE.Vector3]) {
  const pos = new Float32Array(count * 3), sz = new Float32Array(count), ph = new Float32Array(count), col = new Float32Array(count * 3);
  const tints = [[1, 0.98, 0.94], [1, 0.93, 0.8], [0.98, 0.86, 0.9], [0.84, 0.9, 1]];
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    if (corridor) {
      const t = Math.random(); v.lerpVectors(corridor[0], corridor[1], t);
      const a = Math.random() * 6.283, r = inner + Math.random() * (outer - inner);
      v.x += Math.cos(a) * r; v.z += Math.sin(a) * r; v.y += (Math.random() - 0.5) * 4;
    } else {
      v.randomDirection().multiplyScalar(inner + Math.random() * (outer - inner)).add(center);
    }
    pos.set([v.x, v.y, v.z], i * 3);
    const big = Math.random() < 0.06;
    sz[i] = big ? size[1] : size[0] * (0.6 + Math.random() * 0.8);
    ph[i] = Math.random();
    col.set(tints[Math.floor(Math.random() * 4)], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 }, uTw: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aSize; attribute float aPhase; attribute vec3 aColor;
      uniform float uTime; uniform float uPx; uniform float uTw;
      varying vec3 vC; varying float vA; varying float vBig;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.55 + 0.45 * sin(uTime * (0.5 + aPhase * 0.9) + aPhase * 40.0);
        vA = mix(0.85, tw, uTw);
        vBig = step(2.6, aSize);
        float s = aSize * uPx;
        ${atten ? 's *= clamp(10.0 / -mv.z, 0.4, 3.0);' : ''}
        gl_PointSize = s * (1.0 + vBig * 2.0);
        vC = aColor;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying float vA; varying float vBig;
      void main() {
        vec2 p = gl_PointCoord - 0.5; float d = length(p);
        float a = smoothstep(0.5, 0.0, d) * mix(1.0, 0.0, vBig);
        float core = smoothstep(0.16, 0.0, d);
        float cross = (smoothstep(0.05, 0.0, abs(p.x)) + smoothstep(0.05, 0.0, abs(p.y))) * smoothstep(0.5, 0.0, d);
        a = max(a, vBig * max(core, cross * 0.75));
        gl_FragColor = vec4(vC, a * vA);
      }`,
  });
  return new THREE.Points(g, m);
}

export interface View { pos: THREE.Vector3; look: THREE.Vector3; par: number }

export function createScene(canvas: HTMLCanvasElement, mobile: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(mobile ? 44 : 34, 1, 0.05, 400);

  const hero = buildHero(scene, S, mobile);
  const sys = buildSystem(scene, S, mobile);
  const far = stars(mobile ? 900 : 1500, 120, 170, S.clone().multiplyScalar(0.5), [1.6, 3.2], false);
  const near = stars(mobile ? 220 : 380, 2.5, 9, new THREE.Vector3(), [1.4, 3], true, [new THREE.Vector3(-2, 2, -4), S.clone().add(new THREE.Vector3(0, 6, 12))]);
  scene.add(far, near);
  const starMats = [far.material, near.material] as THREE.ShaderMaterial[];

  // views
  let aspect = 1;
  const home = (): View => mobile
    ? { pos: new THREE.Vector3(-0.35, -0.2, 11.6), look: new THREE.Vector3(-0.35, 0.55, 0), par: 0.25 }
    : { pos: new THREE.Vector3(0, 0.45, 7.6), look: new THREE.Vector3(0.05, 0.5, 0), par: 0.22 };
  const overview = (): View => mobile
    ? { pos: S.clone().add(new THREE.Vector3(0, 40, 21)), look: S.clone().add(new THREE.Vector3(0, -2, 7.5)), par: 0.8 }
    : { pos: S.clone().add(new THREE.Vector3(0, 13, 23.5)), look: S.clone().add(new THREE.Vector3(aspect > 1.5 ? 5.2 : 3.8, -0.8, 0)), par: 0.7 };
  // body view: from just inside the orbit and above, so the star lights the face we see and stays out of frame
  const u = new THREE.Vector3(), tg = new THREE.Vector3(), fw = new THREE.Vector3(), rt = new THREE.Vector3(), cu = new THREE.Vector3();
  const focus = (i: number): View => {
    const o = sys.orbs[i], id = o.b.w.id;
    const r = o.b.r * (id === 'solana-sdk' ? 1.3 : id === 'stitch' || id === 'backtrack' || id === 'hiya' ? 1.4 : 1);
    const d = r * (mobile ? 10 : 9.6);
    u.subVectors(o.pos, S).setY(0).normalize(); tg.set(-u.z, 0, u.x);
    const pos = o.pos.clone().addScaledVector(u, -d * 0.5).addScaledVector(tg, d * 0.32).add(new THREE.Vector3(0, d * 0.62, 0));
    fw.subVectors(o.pos, pos).normalize(); rt.crossVectors(fw, Y).normalize(); cu.crossVectors(rt, fw);
    const look = mobile ? o.pos.clone().addScaledVector(cu, -r * 2.0) : o.pos.clone().addScaledVector(rt, r * 2.3);
    return { pos, look, par: r * 0.35 };
  };
  // contact: back home, earth turning low on the right
  const homeEnd = (): View => mobile
    ? { pos: new THREE.Vector3(-0.35, -0.2, 11.6), look: new THREE.Vector3(-0.35, 2.9, 0), par: 0.25 }
    : { pos: new THREE.Vector3(-0.9, 0.7, 6.6), look: new THREE.Vector3(-2.2, 0.55, 0), par: 0.22 };
  const view = (k: number) => (k <= 0 ? overview() : focus(Math.min(N, k) - 1));

  const pos = new THREE.Vector3(), look = new THREE.Vector3();
  const a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), l1 = new THREE.Vector3(), l2 = new THREE.Vector3();
  const right = new THREE.Vector3(), upv = new THREE.Vector3();
  const tmp = new THREE.Vector3(), pv = new THREE.Vector3();

  // g: 0 home .. 2 overview .. 2+N last body. px/py pointer -1..1
  function setState(g: number, t: number, px: number, py: number, end = false) {
    starMats.forEach((m) => (m.uniforms.uTime.value = t));
    if (end) {
      const v = homeEnd();
      camera.position.copy(v.pos); camera.lookAt(v.look);
      right.setFromMatrixColumn(camera.matrixWorld, 0); upv.setFromMatrixColumn(camera.matrixWorld, 1);
      camera.position.addScaledVector(right, px * v.par).addScaledVector(upv, -py * v.par * 0.5);
      camera.lookAt(v.look);
      hero.setVisible(true); sys.root.visible = false; hero.moon.visible = !mobile;
      hero.update(t, px, -py, 1, 0);
      return;
    }
    sys.update(t);
    let par: number;
    if (g < 2) {
      const h = home(), o = overview();
      const p = ss(0.04, 1.97, g), pe = p * p * (3 - 2 * p) * 0.5 + p * 0.5;
      const D = hero.base;
      a1.copy(h.pos).add(tmp.set(0, 1.2, 0)).addScaledVector(D, 2.5);
      a2.copy(o.pos).addScaledVector(D, -16);
      bez(pos, h.pos, a1, a2, o.pos, pe);
      l1.copy(hero.pivot).addScaledVector(D, 9);
      l2.copy(S).addScaledVector(D, -4);
      bez(look, h.look, l1, l2, o.look, Math.min(1, pe * 1.08));
      par = h.par + (o.par - h.par) * p;
    } else {
      const s = Math.min(N, g - 2), k = Math.floor(s), f = s - k;
      const e = ss(0.15, 0.85, f);
      const A = view(k), B = view(Math.min(N, k + 1));
      pos.lerpVectors(A.pos, B.pos, e); look.lerpVectors(A.look, B.look, e);
      // lift over the system between bodies, never through the star
      const lift = Math.sin(Math.PI * e) * A.pos.distanceTo(B.pos);
      pos.y += lift * 0.32; pos.addScaledVector(tmp.subVectors(pos, S).setY(0).normalize(), lift * 0.12);
      par = A.par + (B.par - A.par) * e;
    }
    // pointer parallax in screen space
    camera.position.copy(pos); camera.lookAt(look);
    right.setFromMatrixColumn(camera.matrixWorld, 0); upv.setFromMatrixColumn(camera.matrixWorld, 1);
    camera.position.addScaledVector(right, px * par).addScaledVector(upv, -py * par * 0.5);
    camera.lookAt(look);

    const homeOn = g < 2.2;
    hero.setVisible(homeOn); hero.moon.visible = true;
    if (homeOn) hero.update(t, px, -py, 1 - ss(0.02, 0.35, g), ss(0.08, 0.6, g) * (1 - ss(1.3, 1.9, g)));
    sys.root.visible = g > 0.6;
    // bodies near the lens shrink away, so the one in view stands alone
    const fa = Math.floor(g - 2) - 1, fb = Math.ceil(g - 2) - 1, fw = ss(2.2, 2.9, g);
    const lo = 1.6 + fw * 4.5, hi = 3.6 + fw * 6;
    camera.updateMatrixWorld();
    sys.orbs.forEach((o, i) => {
      if (i === fa || i === fb) { o.group.scale.setScalar(1); return; }
      const d = camera.position.distanceTo(o.pos);
      pv.copy(o.pos).project(camera);
      const under = fw * (mobile ? ss(0.0, -0.25, pv.y) : ss(0.05, 0.3, pv.x)); // panel side
      o.group.scale.setScalar(Math.max(0.001, ss(lo, hi, d) * (1 - under)));
    });
  }

  function project(v: THREE.Vector3, w: number, h: number) {
    pv.copy(v).project(camera);
    return { x: (pv.x * 0.5 + 0.5) * w, y: (-pv.y * 0.5 + 0.5) * h, front: pv.z < 1 };
  }
  // screen pixels per world unit at a point
  const pxPer = (v: THREE.Vector3, h: number) => h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.distanceTo(v));

  return {
    setState, project, pxPer,
    orbs: sys.orbs,
    ringPoint: sys.ringPoint,
    render: () => renderer.render(scene, camera),
    setDpr(d: number) { renderer.setPixelRatio(d); starMats.forEach((m) => (m.uniforms.uPx.value = d)); },
    setTwinkle(on: boolean) { starMats.forEach((m) => (m.uniforms.uTw.value = on ? 1 : 0)); },
    resize(w: number, h: number) { aspect = w / h; renderer.setSize(w, h, false); camera.aspect = aspect; camera.updateProjectionMatrix(); },
    canvas: renderer.domElement,
  };
}
export type OrreryScene = ReturnType<typeof createScene>;
