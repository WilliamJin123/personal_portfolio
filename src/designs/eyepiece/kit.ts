// shared parts: soft glow points, fat lines, soft-lit spheres, rng
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

export const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// px scale for points: set from lens RT height
export const pxScale = { value: 600 };
export const fatLines: LineMaterial[] = []; // resolution follows the target they draw into

// glow points: per-point colour, size (world units), phase; aLit scales brightness live
export function glowPoints(n: number, opts: { twinkle?: number; core?: number; spark?: number; px?: { value: number } } = {}) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(n), 1));
  geo.setAttribute('aLit', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(n).map(() => Math.random() * 6.28), 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uPx: opts.px ?? pxScale, uOp: { value: 1 }, uTw: { value: opts.twinkle ?? 0.25 }, uCore: { value: opts.core ?? 0.55 }, uSpark: { value: opts.spark ?? 0 } },
    vertexShader: /* glsl */ `
      attribute float aSize; attribute float aLit; attribute float aPhase; attribute vec3 color;
      uniform float uT; uniform float uPx; uniform float uTw;
      varying vec3 vC; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float tw = 1.0 - uTw + uTw * (0.5 + 0.5 * sin(uT * (1.3 + fract(aPhase) * 1.7) + aPhase * 3.0));
        vC = color; vA = aLit * tw;
        gl_PointSize = max(1.5, aSize * uPx / -mv.z * (0.75 + 0.25 * aLit));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOp; uniform float uCore; uniform float uSpark; varying vec3 vC; varying float vA;
      void main(){
        vec2 q = (gl_PointCoord - 0.5) * 2.0;
        float r = length(q);
        float halo = exp(-r * r * 5.0) * 0.55;
        halo += uSpark * (exp(-abs(q.x) * 22.0) * exp(-abs(q.y) * 2.6) + exp(-abs(q.y) * 22.0) * exp(-abs(q.x) * 2.6)) * 0.8;
        float core = exp(-r * r * 60.0) * uCore;
        float a = (halo + core) * vA * uOp;
        if (a < 0.002) discard;
        gl_FragColor = vec4(mix(vC, vec3(1.0), min(1.0, core * 1.4)), a);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  const P = geo.attributes.position as THREE.BufferAttribute, C = geo.attributes.color as THREE.BufferAttribute;
  const S = geo.attributes.aSize as THREE.BufferAttribute, L = geo.attributes.aLit as THREE.BufferAttribute;
  const col = new THREE.Color();
  return {
    pts, mat, P, C, S, L,
    set(i: number, x: number, y: number, z: number, c: THREE.ColorRepresentation, size: number, lit = 1) {
      P.setXYZ(i, x, y, z); col.set(c); C.setXYZ(i, col.r, col.g, col.b); S.setX(i, size); L.setX(i, lit);
    },
    dirty(pos = true, lit = true) { if (pos) P.needsUpdate = true; if (lit) L.needsUpdate = true; },
  };
}
export type Glow = ReturnType<typeof glowPoints>;

// fat line through points, additive pastel
export function fatLine(pts: THREE.Vector3[], color: THREE.ColorRepresentation, width: number, opacity: number, dashed = false, closed = false) {
  const g = new LineGeometry();
  const arr: number[] = [];
  const list = closed ? [...pts, pts[0]] : pts;
  for (const p of list) arr.push(p.x, p.y, p.z);
  g.setPositions(arr);
  const m = new LineMaterial({ color: new THREE.Color(color).getHex(), linewidth: width, transparent: true, opacity, depthWrite: false, dashed, dashSize: 0.12, gapSize: 0.1 });
  m.blending = THREE.AdditiveBlending;
  fatLines.push(m);
  const l = new Line2(g, m);
  if (dashed) l.computeLineDistances();
  l.frustumCulled = false;
  return l;
}
export function setLine(l: Line2, pts: THREE.Vector3[], closed = false) {
  const arr: number[] = [];
  const list = closed ? [...pts, pts[0]] : pts;
  for (const p of list) arr.push(p.x, p.y, p.z);
  (l.geometry as LineGeometry).setPositions(arr);
}

// soft-lit sphere: wrap light, gentle terminator, pastel rim
export function softSphere(r: number, base: THREE.ColorRepresentation, opts: { light?: THREE.Vector3; bands?: number; rim?: THREE.ColorRepresentation; seg?: number } = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uC: { value: new THREE.Color(base) },
      uRim: { value: new THREE.Color(opts.rim ?? 0xffffff) },
      uL: { value: (opts.light ?? new THREE.Vector3(-0.6, 0.5, 0.6)).clone().normalize() },
      uBands: { value: opts.bands ?? 0 },
      uT: { value: 0 },
      uOp: { value: 1 },
    },
    transparent: true,
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 uC; uniform vec3 uRim; uniform vec3 uL; uniform float uBands; uniform float uT; uniform float uOp;
      varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        vec3 n = normalize(vN);
        float d = dot(n, normalize(uL));
        float lit = smoothstep(-0.25, 0.6, d);
        vec3 c = uC;
        if (uBands > 0.0) { float y = normalize(vP).y; c *= 0.86 + 0.14 * sin(y * uBands + sin(y * 7.0 + uT * 0.2) * 0.8); }
        vec3 col = mix(c * 0.16, c, lit);
        float fr = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 3.0);
        col += uRim * fr * 0.35 * (0.3 + lit);
        gl_FragColor = vec4(col, uOp);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, opts.seg ?? 48, Math.round((opts.seg ?? 48) * 0.75)), mat);
  return { mesh: m, mat };
}
