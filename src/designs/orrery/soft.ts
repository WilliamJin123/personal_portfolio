// one soft-lit material for every body: wrap diffuse, tinted shade, gentle rim. all maths in sRGB space (matches CSS)
import * as THREE from 'three';

export const v3 = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

const vert = /* glsl */ `
varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vO;
void main() {
  vUv = uv; vO = normalize(position);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const frag = /* glsl */ `
uniform vec3 uColor; uniform sampler2D uMap; uniform float uUseMap;
uniform vec3 uLight; uniform float uPoint;
uniform vec3 uFillDir; uniform float uFill;
uniform vec3 uShade; uniform vec3 uRim; uniform float uRimAmt; uniform float uSoft;
uniform float uEmit; uniform float uAlpha;
varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vO;
#ifdef EARTH
// land from 3D value noise on the unit sphere: crisp at any zoom, no seam
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }
vec3 earth() {
  float v = fbm(vO * 2.4 + 3.0), w = fwidth(v) * 0.8;
  float land = smoothstep(0.515 - w, 0.515 + w, v);
  float shore = smoothstep(0.497 - w, 0.497 + w, v) - land;
  float high = smoothstep(0.585 - w, 0.585 + w, v);
  vec3 sea = mix(vec3(0.655, 0.765, 0.905), vec3(0.76, 0.84, 0.94), smoothstep(0.3, 0.5, v));
  vec3 c = mix(sea, vec3(0.53, 0.73, 0.63), shore);
  c = mix(c, vec3(0.71, 0.878, 0.78), land);
  return mix(c, vec3(0.82, 0.93, 0.83), high);
}
#endif
void main() {
#ifdef EARTH
  vec3 base = earth();
#else
  vec3 base = uUseMap > 0.5 ? texture2D(uMap, vUv).rgb : uColor;
#endif
  vec3 N = normalize(vN);
  vec3 L = uPoint > 0.5 ? normalize(uLight - vW) : normalize(uLight);
  float k = smoothstep(0.5 - uSoft, 0.5 + uSoft, dot(N, L) * 0.5 + 0.5);
  float f = max(dot(N, normalize(uFillDir)), 0.0) * uFill;
  float lit = clamp(max(k, f), 0.0, 1.0);
  vec3 c = mix(base * uShade, base, lit);
  vec3 V = normalize(cameraPosition - vW);
  float r = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  c += uRim * r * uRimAmt * (0.3 + 0.7 * k);
  c = mix(c, base, uEmit);
  gl_FragColor = vec4(c, uAlpha);
}`;

export interface SoftOpts {
  color?: string; map?: THREE.Texture; light?: THREE.Vector3; point?: boolean;
  shade?: string; rim?: string; rimAmt?: number; soft?: number; fill?: number; fillDir?: THREE.Vector3; emit?: number; earth?: boolean;
}

export function soft(o: SoftOpts = {}) {
  return new THREE.ShaderMaterial({
    defines: o.earth ? { EARTH: '' } : {},
    vertexShader: vert,
    fragmentShader: frag,
    uniforms: {
      uColor: { value: v3(o.color ?? '#ffffff') },
      uMap: { value: o.map ?? null },
      uUseMap: { value: o.map ? 1 : 0 },
      uLight: { value: o.light ?? new THREE.Vector3(-0.4, 0.8, 0.5) },
      uPoint: { value: o.point ? 1 : 0 },
      uFillDir: { value: o.fillDir ?? new THREE.Vector3(0.2, 0.4, 1) },
      uFill: { value: o.fill ?? 0 },
      uShade: { value: v3(o.shade ?? '#8e86b0') },
      uRim: { value: v3(o.rim ?? '#ffe6dc') },
      uRimAmt: { value: o.rimAmt ?? 0.35 },
      uSoft: { value: o.soft ?? 0.42 },
      uEmit: { value: o.emit ?? 0 },
      uAlpha: { value: 1 },
    },
  });
}

// canvas -> texture (raw sRGB, read as-is by the soft shader)
export function tex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
