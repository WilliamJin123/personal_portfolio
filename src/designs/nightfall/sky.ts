// night sky: gradient + dusk glow + moon in one quad, stars and constellation hairlines as points/lines
// sky units: y -1..1 bottom..top, x -A..A. stars turn about a pivot under the planet
import * as THREE from 'three';
import { rng } from './noise';
import { BUTTER, LILAC, PEACH } from './picks';

export const PIVOT = new THREE.Vector2(0, -2.4);
const v3 = (hex: number) => new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255); // display space, no tone map

const COMMON = /* glsl */ `
uniform float uRot; uniform vec2 uPiv; uniform vec2 uPar; uniform float uA;
vec2 skyPos(vec2 p, float depth) {
  vec2 q = p - uPiv; float c = cos(uRot), s = sin(uRot);
  return vec2(c * q.x - s * q.y, s * q.x + c * q.y) + uPiv + uPar * depth;
}`;

// hand-set star patterns (original, no real constellations), sky-local
const PATTERNS: { at: [number, number]; s: number; pts: [number, number][]; e: [number, number][] }[] = [
  { at: [-0.42, 0.6], s: 1, pts: [[0, 0], [0.09, 0.035], [0.17, 0.012], [0.25, 0.06], [0.29, -0.035], [0.38, -0.018], [0.36, 0.075]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] },
  { at: [0.98, -0.34], s: 1, pts: [[0, 0], [0.07, 0.12], [0.16, 0.16], [0.21, 0.07], [0.12, -0.03]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [1, 3]] },
  { at: [2.0, 0.55], s: 1.1, pts: [[0, 0], [0.08, -0.09], [0.15, 0.0], [0.23, -0.1], [0.31, 0.01], [0.27, 0.12]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] },
  { at: [-2.1, 0.35], s: 1.1, pts: [[0, 0], [0.05, 0.1], [0.14, 0.14], [0.2, 0.06], [0.28, 0.1], [0.12, -0.05]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 3]] },
  { at: [0.55, 1.15], s: 1, pts: [[0, 0], [0.1, 0.02], [0.18, -0.04], [0.26, 0.0]], e: [[0, 1], [1, 2], [2, 3]] },
];

export function createSky(mobile: boolean) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  const U = {
    uRot: { value: 0 }, uPiv: { value: PIVOT.clone() }, uPar: { value: new THREE.Vector2() }, uA: { value: 1 },
    uT: { value: 0 }, uTw: { value: 1 }, uDpr: { value: 1 },
    uTop: { value: v3(0x080a1e) }, uLow: { value: v3(0x231d4a) },
    uGlow: { value: new THREE.Vector2(0, -0.2) }, uGlowK: { value: 1 },
    uMoon: { value: new THREE.Vector2(1, 0.6) }, uMoonR: { value: 0.07 },
    uLilac: { value: v3(LILAC) }, uPeach: { value: v3(PEACH) }, uButter: { value: v3(BUTTER) },
    uRes: { value: new THREE.Vector2(1, 1) },
  };

  // backdrop quad
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: U, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: /* glsl */ `
        ${COMMON}
        uniform vec3 uTop, uLow, uLilac, uPeach, uButter; uniform vec2 uGlow, uMoon, uRes; uniform float uGlowK, uMoonR, uT;
        varying vec2 vUv;
        float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
        float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vn(p); p *= 2.07; a *= .5; } return s; }
        void main(){
          vec2 p = (vUv * 2. - 1.) * vec2(uA, 1.);
          float t = clamp((p.y + 1.) * .5, 0., 1.);
          vec3 col = mix(uLow, uTop, smoothstep(0., 1., pow(t, .85)));
          // dusk below the horizon: wide lilac, tight peach
          vec2 g = (p - uGlow) / vec2(max(uA, 1.) * 1.15, .55);
          float gd = dot(g, g);
          col += uLilac * exp(-gd * 1.4) * .07 * uGlowK + uPeach * exp(-gd * 7.) * .16 * uGlowK;
          // a faint band of dust, turns with the stars
          vec2 q = p - uPiv - uPar * .3; float c = cos(-uRot), s = sin(-uRot);
          vec2 l = vec2(c * q.x - s * q.y, s * q.x + c * q.y) + uPiv;
          float bd = dot(l - vec2(-.4, .2), normalize(vec2(.62, -1.)));
          float band = exp(-bd * bd * 9.) * (.35 + .65 * fb(l * 3.1 + 7.));
          band *= smoothstep(.25, .75, fb(l * 1.3 + 2.));
          col += mix(uLilac, uPeach, .25) * band * .055;
          // moon: thin crescent lit from below the horizon, earthshine on the rest
          vec2 m = p - uMoon; float r = length(m);
          float aa = fwidth(r) * .9;
          float disc = 1. - smoothstep(uMoonR - aa, uMoonR + aa, r);
          vec2 L = normalize(vec2(-.5, -.86));
          float sh = length(m + L * uMoonR * .34);
          float lit = disc * smoothstep(uMoonR * 1.0 - aa, uMoonR * 1.0 + aa, sh);
          float mar = fb(m / uMoonR * 2.2 + 3.);
          vec3 mc = mix(uButter, vec3(1.), .25) * (.92 + .08 * dot(normalize(m + 1e-5), -L)) * (1. - .12 * smoothstep(.45, .7, mar));
          col = mix(col, uLilac * .16 + col * .6, disc * (1. - lit) * .55);
          col = mix(col, mc, lit);
          col += mix(uButter, uLilac, .5) * exp(-max(r - uMoonR, 0.) / (uMoonR * 1.4)) * .07 * (1. - disc);
          col += (h21(gl_FragCoord.xy + fract(uT) * 91.) - .5) / 160.; // dither
          gl_FragColor = vec4(col, 1.);
        }`,
    }),
  );
  quad.frustumCulled = false;
  scene.add(quad);

  // stars
  const r = rng(424242);
  const P: number[] = [], S: number[] = [], B: number[] = [], C: number[] = [], PH: number[] = [], D: number[] = [], SP: number[] = [], TW: number[] = [];
  const tints = [v3(0xffffff), v3(0xffffff), v3(0xe4dcff), v3(LILAC), v3(0xfff1d6), v3(0xffd2bc)];
  const push = (x: number, y: number, size: number, b: number, tint: THREE.Vector3, spike = 0, tw = 0.25) => {
    P.push(x, y, 0); S.push(size); B.push(b); C.push(tint.x, tint.y, tint.z); PH.push(r()); D.push(0.15 + r() * 0.85); SP.push(spike); TW.push(tw);
  };
  const n = mobile ? 2600 : 4200;
  for (let i = 0; i < n; i++) {
    // area-uniform in an annulus around the pivot
    const rad = Math.sqrt(1.0 + r() * (4.3 * 4.3 - 1.0)), a = (r() - 0.5) * 3.4;
    const x = PIVOT.x + Math.sin(a) * rad, y = PIVOT.y + Math.cos(a) * rad;
    const k = Math.pow(r(), 5); // many faint, few bright
    push(x, y, 0.7 + k * 2.1, 0.22 + k * 0.9 + r() * 0.18, tints[Math.floor(r() * tints.length)], 0, 0.15 + r() * 0.5);
  }
  // denser fine dust along the band
  const nb = mobile ? 1100 : 1800;
  const bdir = new THREE.Vector2(1, 0.62).normalize(), bn = new THREE.Vector2(0.62, -1).normalize();
  for (let i = 0; i < nb; i++) {
    const u = (r() - 0.5) * 7, w = (r() + r() + r() - 1.5) * 0.34;
    push(-0.4 + bdir.x * u + bn.x * w, 0.2 + bdir.y * u + bn.y * w, 0.6 + r() * 0.6, 0.14 + r() * 0.22, tints[2 + Math.floor(r() * 3)], 0, 0.1);
  }
  // bright stars with hairline spikes
  for (let i = 0; i < 26; i++) {
    const rad = Math.sqrt(1.4 + r() * (4.1 * 4.1 - 1.4)), a = (r() - 0.5) * 3.2;
    push(PIVOT.x + Math.sin(a) * rad, PIVOT.y + Math.cos(a) * rad, 2.0 + r() * 1.4, 0.95, tints[Math.floor(r() * tints.length)], 14 + r() * 16, 0.35);
  }
  // patterns: a few stars joined by hairlines
  const L: number[] = [];
  for (const pt of PATTERNS) {
    const at = pt.pts.map(([x, y]) => [pt.at[0] + x * pt.s, pt.at[1] + y * pt.s] as [number, number]);
    at.forEach(([x, y], i) => push(x, y, 1.9 + (i % 3 === 0 ? 0.9 : 0.3), 1, tints[i % 2 ? 2 : 0], i % 3 === 0 ? 12 : 0, 0.2));
    for (const [a, b] of pt.e) {
      // gap at each end so lines stop short of the stars
      const A = new THREE.Vector2(...at[a]), Bv = new THREE.Vector2(...at[b]), d = Bv.clone().sub(A).normalize().multiplyScalar(0.012);
      L.push(A.x + d.x, A.y + d.y, 0, Bv.x - d.x, Bv.y - d.y, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(S, 1));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 1));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('aPh', new THREE.Float32BufferAttribute(PH, 1));
  g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 1));
  g.setAttribute('aSp', new THREE.Float32BufferAttribute(SP, 1));
  g.setAttribute('aTw', new THREE.Float32BufferAttribute(TW, 1));
  const stars = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      ${COMMON}
      uniform float uDpr, uT, uTw;
      attribute float aSize, aB, aPh, aD, aSp, aTw; attribute vec3 aCol;
      varying vec3 vCol; varying float vB, vS, vSp, vPS;
      void main(){
        vec2 p = skyPos(position.xy, aD);
        gl_Position = vec4(p.x / uA, p.y, 0., 1.);
        float tw = 1. - uTw * aTw * (.5 + .5 * sin(uT * (.5 + aPh * 1.6) + aPh * 40.));
        float px = aSize * uDpr;
        vB = aB * tw * min(1., px / 1.3);
        vS = max(px, 1.3);
        vSp = aSp * uDpr;
        vPS = max(vS * 3. + 2., vSp);
        gl_PointSize = vPS;
        vCol = aCol;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uDpr;
      varying vec3 vCol; varying float vB, vS, vSp, vPS;
      void main(){
        vec2 q = (gl_PointCoord - .5) * vPS;
        float sig = vS * .36;
        float a = exp(-dot(q, q) / (2. * sig * sig));
        if (vSp > 0.) {
          float h = vPS * .5, w = .45 * uDpr;
          a += (exp(-q.y * q.y / (w * w)) * pow(max(0., 1. - abs(q.x) / h), 3.) + exp(-q.x * q.x / (w * w)) * pow(max(0., 1. - abs(q.y) / h), 3.)) * .5;
        }
        a *= vB;
        if (a < .003) discard;
        gl_FragColor = vec4(vCol, min(a, 1.));
      }`,
  }));
  stars.frustumCulled = false;
  scene.add(stars);

  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
  const lines = new THREE.LineSegments(lg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `${COMMON}\nvoid main(){ vec2 p = skyPos(position.xy, .55); gl_Position = vec4(p.x / uA, p.y, 0., 1.); }`,
    fragmentShader: 'uniform vec3 uLilac; void main(){ gl_FragColor = vec4(uLilac, .26); }',
  }));
  lines.frustumCulled = false;
  scene.add(lines);

  const moonBase = new THREE.Vector2();
  const tmp = new THREE.Vector2();
  function resize(aspect: number, dpr: number, w: number, h: number) {
    U.uA.value = aspect; U.uDpr.value = dpr; U.uRes.value.set(w, h);
    U.uMoonR.value = aspect < 1 ? 0.058 : 0.064;
    moonBase.set(aspect < 1 ? aspect - 0.2 : aspect - 0.36, aspect < 1 ? 0.72 : 0.6);
  }
  // world -> sky units for the moon; same turn + parallax as the stars
  function update(rot: number, par: THREE.Vector2, t: number) {
    U.uRot.value = rot; U.uPar.value.copy(par); U.uT.value = t;
    const q = tmp.copy(moonBase).sub(PIVOT), c = Math.cos(rot), s = Math.sin(rot);
    U.uMoon.value.set(c * q.x - s * q.y + PIVOT.x + par.x * 0.2, s * q.x + c * q.y + PIVOT.y + par.y * 0.2);
  }
  const moonScreen = () => U.uMoon.value; // sky units
  return { scene, camera, U, resize, update, moonScreen, v3 };
}
export type Sky = ReturnType<typeof createSky>;
