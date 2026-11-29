// night sky: gradient dome with a faint milky band, a dense star field at infinity (follows the camera), near dust for parallax
import * as THREE from 'three';
import { NOISE } from './mats';

// galactic pole: the band runs diagonally across the hero sky
const GP = new THREE.Vector3(0.55, 0.42, 0.72).normalize();

export function buildDome() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { uGP: { value: GP }, uLift: { value: 0 } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uGP; uniform float uLift; varying vec3 vD;
      ${NOISE}
      void main() {
        vec3 d = normalize(vD);
        float e = d.y;
        // ink at the zenith, dusk-navy and a lilac haze at the horizon; uLift fades the horizon out in deep space
        float hz = mix(1.0 - smoothstep(-0.06, 0.55, e), 0.18, uLift);
        vec3 c = mix(vec3(0.027, 0.035, 0.085), vec3(0.085, 0.1, 0.22), hz);
        c = mix(c, vec3(0.2, 0.18, 0.36), pow(max(hz, 0.0), 3.5) * 0.55 * (1.0 - uLift));
        // milky band: lit dust along the galactic plane, with dark lanes
        float b = dot(d, uGP);
        float band = exp(-b * b * 22.0);
        float n = fbm(d * 3.2 + 4.0), lane = fbm(d * 7.0 + 11.0);
        float m = band * (0.45 + 0.9 * n) * (1.0 - 0.75 * smoothstep(0.52, 0.7, lane) * exp(-b * b * 90.0));
        c += vec3(0.12, 0.11, 0.19) * m * 0.9 + vec3(0.12, 0.08, 0.07) * m * m * 0.6;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), m);
  dome.renderOrder = -10; dome.frustumCulled = false;
  return { dome, mat: m };
}

// gaussian-ish
const gauss = (r: () => number) => (r() + r() + r() - 1.5) / 1.5;

export function buildStars(count: number, mobile: boolean) {
  const pos = new Float32Array(count * 3), mag = new Float32Array(count), ph = new Float32Array(count), col = new Float32Array(count * 3);
  // star tints: butter, white, lilac, peach, mint-cold
  const tints = [[1, 0.97, 0.88], [0.96, 0.97, 1], [0.84, 0.8, 1], [1, 0.85, 0.76], [0.8, 0.95, 0.92]];
  const v = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
  u.set(1, 0, 0).cross(GP).normalize(); w.crossVectors(GP, u);
  let seed = 9; const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < count; i++) {
    if (r() < 0.45) {
      // on the band
      const a = r() * 6.2832, lat = gauss(r) * 0.16;
      v.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)).addScaledVector(GP, lat).normalize();
    } else v.randomDirection();
    v.multiplyScalar(400);
    pos.set([v.x, v.y, v.z], i * 3);
    // magnitude: many faint, few bright
    const q = r();
    mag[i] = Math.pow(q, 5.5);
    ph[i] = r();
    col.set(tints[Math.floor(r() * (r() < 0.6 ? 2 : 5))], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
  g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uPx: { value: 1 }, uTw: { value: 1 }, uK: { value: mobile ? 0.85 : 1 } },
    vertexShader: /* glsl */ `
      attribute float aMag; attribute float aPh; attribute vec3 aCol;
      uniform float uT; uniform float uPx; uniform float uTw; uniform float uK;
      varying vec3 vC; varying float vR; varying float vS; varying float vSz;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        float tw = 1.0 + uTw * (0.22 * sin(uT * (1.3 + aPh * 2.1) + aPh * 60.0) * (1.0 - aMag));
        // radius in css px: 0.45 .. 2.4, spikes on the brightest
        vR = (0.45 + 1.95 * aMag) * uK;
        vS = step(0.55, aMag);
        float pad = vS > 0.5 ? 9.0 : 2.0;
        vSz = vR * 2.0 + pad * 2.0;
        gl_PointSize = vSz * uPx;
        vC = aCol * (0.42 + 0.58 * pow(aMag, 0.3)) * tw;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying float vR; varying float vS; varying float vSz;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * vSz; // css px from centre
        float d = length(p);
        float core = clamp(vR + 0.5 - d, 0.0, 1.0);
        float halo = exp(-d * d / (vR * vR * 5.0)) * 0.25;
        float spk = vS * (exp(-abs(p.x) * 2.2) + exp(-abs(p.y) * 2.2)) * exp(-d / 5.0) * 0.6;
        float a = max(core, halo) + spk;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vC * a, 1.0);
      }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false; pts.renderOrder = -9;
  return { pts, mat: m };
}

// near dust along the climb: real parallax as the camera rises
export function buildDust(count: number, a: THREE.Vector3, b: THREE.Vector3, spread: number) {
  const pos = new Float32Array(count * 3), mag = new Float32Array(count);
  let seed = 41; const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    v.lerpVectors(a, b, r());
    const ang = r() * 6.2832, rad = 2.5 + r() * spread;
    v.x += Math.cos(ang) * rad; v.z += Math.sin(ang) * rad; v.y += (r() - 0.5) * 5;
    pos.set([v.x, v.y, v.z], i * 3); mag[i] = Math.pow(r(), 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uPx: { value: 1 }, uO: { value: 1 } },
    vertexShader: `attribute float aMag; uniform float uPx; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; float s = clamp(14.0 / -mv.z, 0.6, 3.0) * (0.6 + aMag); gl_PointSize = (s * 2.0 + 2.0) * uPx; vA = 0.35 + 0.65 * aMag; }`,
    fragmentShader: `uniform float uO; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.55, d) * vA * uO; if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.95, 0.93, 1.0) * a, 1.0); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false;
  return { pts, mat: m };
}
