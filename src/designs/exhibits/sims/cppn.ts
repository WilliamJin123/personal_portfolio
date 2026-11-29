// KAN-CPPN: a tiny KAN (learnable spline per edge) maps (x, y, r) to tone; genome mutates and morphs
import * as THREE from 'three';
import { ShaderSim, rng, smooth } from '../sim';

const IN = 3, HID = 4, K = 6; // inputs, hidden nodes, basis bumps per edge
const N1 = IN * HID * K, N2 = HID * K;
const frag = /* glsl */ `
precision highp float;
varying vec2 vUv; uniform float uT; uniform vec2 uRes;
uniform float w1[${N1}]; uniform float w2[${N2}];
uniform vec3 cBg; uniform vec3 cInk; uniform vec3 cRed; uniform vec3 cDim;
// edge function: sum of gaussian bumps on a fixed grid (B-spline stand-in) + silu base
float phi1(int e, float z){
  float s = z / (1. + exp(-z)) * .25;
  for (int k = 0; k < ${K}; k++) { float c = -2. + 4. * float(k) / ${K - 1}.; s += w1[e * ${K} + k] * exp(-pow((z - c) * 1.5, 2.)); }
  return s;
}
float phi2(int e, float z){
  float s = 0.;
  for (int k = 0; k < ${K}; k++) { float c = -2. + 4. * float(k) / ${K - 1}.; s += w2[e * ${K} + k] * exp(-pow((z - c) * 1.3, 2.)); }
  return s;
}
float net(vec2 p){
  float x[3]; x[0] = abs(p.x) * 2.4 - .6; x[1] = p.y * 2.; x[2] = length(p) * 2.6 - 1.3;
  float o = 0.;
  for (int j = 0; j < ${HID}; j++) {
    float h = 0.;
    for (int i = 0; i < 3; i++) h += phi1(i * ${HID} + j, x[i]);
    o += phi2(j, clamp(h, -2.5, 2.5));
  }
  return o;
}
void main(){
  vec2 px = vUv * uRes;
  // plot window on the left, spline inspector on the right
  vec2 c = vec2(.5 * uRes.y, .5 * uRes.y);
  float side = uRes.y - 32.;
  vec2 q = (px - vec2(16., 16.)) / side; // 0..1 inside the square image
  vec3 col = cBg;
  if (q.x >= 0. && q.x <= 1. && q.y >= 0. && q.y <= 1.) {
    vec2 g = floor(q * 88.) / 88. + .5 / 88.; // visible pixels: the CPPN paints a grid
    float v = net((g - .5) * 2.);
    float t = .5 + .5 * tanh(v * 1.3);
    float bands = smoothstep(.02, .0, abs(fract(t * 6.) - .5) - .46);
    col = mix(cBg * 1.15, cDim * .8, smoothstep(.12, .45, t));
    col = mix(col, cInk, smoothstep(.5, .92, t));
    col = mix(col, cRed, smoothstep(.06, 0., abs(t - .5)) * .9);
    vec2 cell = fract(q * 88.);
    col *= .9 + .1 * step(.12, min(cell.x, cell.y));
  }
  // spline inspector: one edge function per hidden node
  float x0 = side + 40., wdt = uRes.x - x0 - 16.;
  for (int j = 0; j < 4; j++) {
    float y0 = 16. + float(j) * (side / 4.), hh = side / 4. - 10.;
    vec2 r = (px - vec2(x0, y0)) / vec2(wdt, hh);
    if (r.x >= 0. && r.x <= 1. && r.y >= 0. && r.y <= 1.) {
      float z = mix(-2.5, 2.5, r.x);
      float f = phi2(j, z) * .55 + .5;
      float dz = 5. / wdt;
      float f2 = phi2(j, z + dz) * .55 + .5;
      float slope = (f2 - f) / (1. / wdt) * hh / wdt;
      float d = abs(r.y - (1. - f)) * hh / sqrt(1. + slope * slope);
      col = mix(col, cDim * .45, step(abs(r.y - .5) * hh, .5) * .6);
      col = mix(col, j == 1 ? cRed : cInk, smoothstep(1.1, .3, d));
      // knot ticks
      for (int k = 0; k < ${K}; k++) { float kx = (float(k) / ${K - 1}. * 4. + .5) / 5.; col = mix(col, cDim, step(abs(r.x - kx) * wdt, .5) * step(.9, r.y) ); }
    }
  }
  gl_FragColor = vec4(col, 1.);
}`;

export class Cppn extends ShaderSim {
  r = rng(21); A1 = new Float32Array(N1); A2 = new Float32Array(N2); B1 = new Float32Array(N1); B2 = new Float32Array(N2);
  w1 = new Float32Array(N1); w2 = new Float32Array(N2); phase = 0;
  constructor(pal: { bg: number[]; ink: number[]; red: number[]; dim: number[] }) {
    super(frag, {
      w1: { value: null }, w2: { value: null },
      cBg: { value: new THREE.Vector3(...pal.bg.slice(0, 3)) }, cInk: { value: new THREE.Vector3(...pal.ink.slice(0, 3)) },
      cRed: { value: new THREE.Vector3(...pal.red.slice(0, 3)) }, cDim: { value: new THREE.Vector3(...pal.dim.slice(0, 3)) },
    });
    this.rand(this.A1, 1.4); this.rand(this.A2, 1.2); this.mutate();
    this.mat.uniforms.w1.value = this.w1; this.mat.uniforms.w2.value = this.w2;
    this.mix();
  }
  rand(a: Float32Array, s: number) { for (let i = 0; i < a.length; i++) a[i] = (this.r() * 2 - 1) * s; }
  mutate() {
    // child: parent plus a few big edits, like picking an offspring in Picbreeder
    this.B1.set(this.A1); this.B2.set(this.A2);
    for (let i = 0; i < 8; i++) this.B1[Math.floor(this.r() * N1)] += (this.r() * 2 - 1) * 1.6;
    for (let i = 0; i < 3; i++) this.B2[Math.floor(this.r() * N2)] += (this.r() * 2 - 1) * 1.2;
    for (let i = 0; i < N1; i++) this.B1[i] = Math.max(-2.2, Math.min(2.2, this.B1[i]));
  }
  mix() {
    const k = smooth(Math.min(1, this.phase / 2.2));
    for (let i = 0; i < N1; i++) this.w1[i] = this.A1[i] + (this.B1[i] - this.A1[i]) * k;
    for (let i = 0; i < N2; i++) this.w2[i] = this.A2[i] + (this.B2[i] - this.A2[i]) * k;
  }
  step(dt: number) {
    this.t += dt; this.phase += dt;
    if (this.phase > 4) { this.phase = 0; this.A1.set(this.B1); this.A2.set(this.B2); this.mutate(); }
    this.mix();
  }
}
