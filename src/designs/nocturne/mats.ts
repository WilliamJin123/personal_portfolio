// shaders: planet (sharp terminator, relief, two-tone rim), atmosphere shell, banded ring, sun, silhouette
// all maths in sRGB space so colours match the CSS
import * as THREE from 'three';

export const v3 = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

export const NOISE = /* glsl */ `
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.07 + 1.3; a *= 0.5; } return s; }
// crater field: smooth bowls with a soft raised lip (continuous, so the bump never stair-steps)
float craters(vec3 p) {
  vec3 i = floor(p), f = fract(p); float h = 0.0;
  for (int z = 0; z <= 1; z++) for (int y = 0; y <= 1; y++) for (int x = 0; x <= 1; x++) {
    vec3 g = vec3(x, y, z) - step(f, vec3(0.5)), o = vec3(hash3(i + g), hash3(i + g + 7.1), hash3(i + g + 3.3));
    float r = 0.16 + 0.26 * hash3(i + g + 11.0);
    float d = length(g + o - f) / r;
    float on = step(0.6, hash3(i + g + 5.0));
    h += on * (-0.5 * smoothstep(1.0, 0.0, d) * smoothstep(1.0, 0.75, d) + 0.16 * exp(-(d - 1.0) * (d - 1.0) * 18.0));
  }
  return h;
}
`;

const planetVert = /* glsl */ `
varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vO;
void main() {
  vUv = uv; vO = normalize(position);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const planetFrag = /* glsl */ `
uniform sampler2D uMap; uniform float uUseMap; uniform vec3 uBase;
uniform vec3 uSun; uniform float uSunPoint; uniform vec3 uSunCol;
uniform vec3 uNight; uniform vec3 uFillDir; uniform float uFill;
uniform vec3 uRimLit; uniform vec3 uRimDark; uniform float uAtm;
uniform float uRelief; uniform float uSeed; uniform float uCrater;
uniform vec4 uOcc; // a second sphere that can shadow this one (pair)
varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vO;
${NOISE}
void main() {
  vec3 p = vO + uSeed;
  float hgt = fbm(p * 5.0) * 0.55 + craters(p * 11.0) * uCrater * 0.45 + vnoise(p * 42.0) * 0.06;
  vec3 alb = uUseMap > 0.5 ? texture2D(uMap, vUv).rgb : uBase;
  alb *= 0.9 + 0.16 * (fbm(p * 2.2 + 9.0) - 0.5) + 0.1 * (hgt - 0.3);
  // survey isolines of the relief: hairline, only once the body is large on screen
  float iv = hgt * 16.0, iw = fwidth(iv);
  float iso = 1.0 - clamp(abs(fract(iv - 0.5) - 0.5) / max(iw, 1e-4), 0.0, 1.0);
  alb *= 1.0 - 0.2 * iso * (1.0 - smoothstep(0.12, 0.35, iw));
  vec3 Ng = normalize(vN);
  // derivative bump, faded out when the body is small on screen
  float fade = 1.0 - smoothstep(0.004, 0.03, length(fwidth(vO)));
  vec3 dpdx = dFdx(vW), dpdy = dFdy(vW);
  vec3 r1 = cross(dpdy, Ng), r2 = cross(Ng, dpdx);
  float det = dot(dpdx, r1);
  vec3 grad = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2);
  vec3 N = normalize(abs(det) * Ng - grad * uRelief * 0.06 * fade);
  vec3 L = uSunPoint > 0.5 ? normalize(uSun - vW) : normalize(uSun);
  float ng = dot(Ng, L), nb = dot(N, L);
  float term = smoothstep(-0.015, 0.045, ng);
  // pair: the other body's shadow, hard edged
  if (uOcc.w > 0.0) {
    vec3 oc = vW - uOcc.xyz; float b = dot(oc, L), c = dot(oc, oc) - uOcc.w * uOcc.w;
    if (b < 0.0 && b * b - c > 0.0) term *= 0.08;
  }
  float diff = term * clamp(0.18 + 1.0 * nb, 0.0, 1.1);
  vec3 col = alb * diff * uSunCol;
  float fill = max(dot(Ng, normalize(uFillDir)), 0.0) * uFill;
  col += alb * uNight * (1.0 - term) * (0.55 + fill);
  vec3 V = normalize(cameraPosition - vW);
  float f = 1.0 - max(dot(Ng, V), 0.0);
  float side = smoothstep(-0.3, 0.35, ng);
  vec3 rc = mix(uRimDark, uRimLit, side);
  col += rc * pow(f, mix(7.0, 3.2, side)) * (0.3 + 0.75 * side) * uAtm;
  gl_FragColor = vec4(col, 1.0);
}`;

export interface PlanetOpts {
  map?: THREE.Texture; base?: string; sun: THREE.Vector3; point?: boolean; sunCol?: string;
  night?: string; fill?: number; fillDir?: THREE.Vector3; rimLit?: string; rimDark?: string; atm?: number;
  relief?: number; seed?: number; crater?: number;
}
export function planetMat(o: PlanetOpts) {
  return new THREE.ShaderMaterial({
    vertexShader: planetVert, fragmentShader: planetFrag,
    uniforms: {
      uMap: { value: o.map ?? null }, uUseMap: { value: o.map ? 1 : 0 }, uBase: { value: v3(o.base ?? '#bbbbcc') },
      uSun: { value: o.sun }, uSunPoint: { value: o.point ? 1 : 0 }, uSunCol: { value: v3(o.sunCol ?? '#fff6e0') },
      uNight: { value: v3(o.night ?? '#20264e') }, uFillDir: { value: o.fillDir ?? new THREE.Vector3(0, 1, 0.4) }, uFill: { value: o.fill ?? 0.3 },
      uRimLit: { value: v3(o.rimLit ?? '#ffd9bd') }, uRimDark: { value: v3(o.rimDark ?? '#c9bcf4') }, uAtm: { value: o.atm ?? 1 },
      uRelief: { value: o.relief ?? 0.5 }, uSeed: { value: o.seed ?? 0 }, uCrater: { value: o.crater ?? 1 },
      uOcc: { value: new THREE.Vector4(0, 0, 0, 0) },
    },
  });
}
export const setMap = (m: THREE.ShaderMaterial, t: THREE.Texture) => { m.uniforms.uMap.value = t; m.uniforms.uUseMap.value = 1; };

// thin atmosphere shell: back faces of a slightly larger sphere; bright at the limb, more on the lit side, flares when backlit
const atmFrag = /* glsl */ `
uniform vec3 uSun; uniform float uSunPoint; uniform vec3 uLit; uniform vec3 uDark; uniform float uK; uniform float uAmt;
varying vec3 vN; varying vec3 vW;
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  vec3 L = uSunPoint > 0.5 ? normalize(uSun - vW) : normalize(uSun);
  float ndv = dot(N, V);
  float I = smoothstep(0.0, uK, ndv); I = I * I;
  float lit = smoothstep(-0.35, 0.45, dot(N, L));
  float fwd = pow(max(dot(-V, L), 0.0), 10.0);
  vec3 c = mix(uDark, uLit, lit) * I * (0.18 + 0.75 * lit + 1.3 * fwd) * uAmt;
  gl_FragColor = vec4(c, 1.0);
}`;
export function atmMat(o: { sun: THREE.Vector3; point?: boolean; lit: string; dark: string; scale: number; amt?: number }) {
  return new THREE.ShaderMaterial({
    vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: atmFrag, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uSun: { value: o.sun }, uSunPoint: { value: o.point ? 1 : 0 }, uLit: { value: v3(o.lit) }, uDark: { value: v3(o.dark) },
      uK: { value: -Math.sqrt(1 - 1 / (o.scale * o.scale)) }, uAmt: { value: o.amt ?? 1 },
    },
  });
}

// banded ring with the planet's hard shadow across it
export function ringMat(o: { inner: number; outer: number; color: string; sun: THREE.Vector3; seed?: number }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {
      uIn: { value: o.inner }, uOut: { value: o.outer }, uCol: { value: v3(o.color) }, uSun: { value: o.sun },
      uC: { value: new THREE.Vector3() }, uR: { value: 1 }, uSeed: { value: o.seed ?? 0 }, uNrm: { value: new THREE.Vector3(0, 1, 0) },
    },
    vertexShader: `varying vec3 vW; varying float vR; void main(){ vR = length(position.xy); vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uIn; uniform float uOut; uniform vec3 uCol; uniform vec3 uSun; uniform vec3 uC; uniform float uR; uniform float uSeed; uniform vec3 uNrm;
      varying vec3 vW; varying float vR;
      float h1(float x) { return fract(sin(x * 127.1 + uSeed) * 43758.5453); }
      float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
      void main() {
        float t = (vR - uIn) / (uOut - uIn);
        float w = fwidth(t);
        float edge = smoothstep(0.0, w * 1.5, t) * smoothstep(1.0, 1.0 - w * 1.5, t);
        float d = 0.25 + 0.45 * n1(t * 18.0) + 0.3 * n1(t * 70.0);
        d *= 1.0 - smoothstep(0.6, 0.6 + w, t) * smoothstep(0.66, 0.66 - w, t); // gap
        d *= 0.55 + 0.45 * smoothstep(0.0, 0.25, t);
        float lines = smoothstep(w * 1.2, 0.0, abs(fract(t * 14.0) - 0.5) - 0.5 + w * 1.2);
        vec3 L = normalize(uSun - vW);
        vec3 oc = vW - uC; float b = dot(oc, L), c = dot(oc, oc) - uR * uR;
        float dp = sqrt(max(c + uR * uR - b * b, 0.0));
        float sh = b < 0.0 ? mix(0.1, 1.0, smoothstep(uR * 0.94, uR * 1.01, dp)) : 1.0;
        float lit = 0.4 + 0.6 * abs(dot(normalize(uNrm), L));
        vec3 col = uCol * lit * sh;
        gl_FragColor = vec4(col, edge * clamp(d * 0.75 + lines * 0.25, 0.0, 1.0) * 0.9 * mix(0.35, 1.0, sh));
      }`,
  });
}

// the star: butter-white disc, limb darkening, fine granulation
export function sunMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vW; varying vec3 vO; void main(){ vO = position; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uT; varying vec3 vN; varying vec3 vW; varying vec3 vO;
      ${NOISE}
      void main() {
        float mu = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0);
        float g = vnoise(normalize(vO) * 34.0 + uT * 0.05) * 0.6 + vnoise(normalize(vO) * 90.0 - uT * 0.03) * 0.4;
        vec3 c = mix(vec3(0.99, 0.84, 0.7), vec3(1.0, 0.985, 0.93), pow(mu, 0.45));
        c *= 0.94 + 0.08 * g;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

// silhouettes: ink with a thin rim from a back light
export function inkMat(o: { ink?: string; rim?: string; light: THREE.Vector3; amt?: number }) {
  return new THREE.ShaderMaterial({
    uniforms: { uInk: { value: v3(o.ink ?? '#06070f') }, uRim: { value: v3(o.rim ?? '#f6c4a6') }, uL: { value: o.light.clone().normalize() }, uAmt: { value: o.amt ?? 0.8 } },
    vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk; uniform vec3 uRim; uniform vec3 uL; uniform float uAmt; varying vec3 vN; varying vec3 vW;
      void main() {
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        float f = pow(1.0 - abs(dot(N, V)), 2.5);
        float l = smoothstep(0.0, 0.6, dot(N, uL));
        gl_FragColor = vec4(uInk + uRim * f * l * uAmt, 1.0);
      }`,
  });
}
