// immediate-mode 2D batcher on three: rects, miter polylines, tris, SDF discs/rings.
// pixel space, y down, origin top-left. one instance shared by every geometry sim.
import * as THREE from 'three';
import type { C } from './palette';

const MAXV = 60000;

const vert = /* glsl */ `
attribute vec4 color; attribute vec4 shape;
varying vec4 vC; varying vec4 vS;
void main(){ vC = color; vS = shape; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
const frag = /* glsl */ `
varying vec4 vC; varying vec4 vS;
void main(){
  float a = vC.a;
  if (vS.z > .5) { // disc / ring: uv in -1..1, w = inner radius ratio
    float d = length(vS.xy); float aa = fwidth(d) * 1.2;
    a *= 1. - smoothstep(1. - aa, 1., d);
    if (vS.w > 0.) a *= smoothstep(vS.w - aa, vS.w, d);
  }
  if (a < .003) discard;
  gl_FragColor = vec4(vC.rgb, a);
}`;

export class Draw2D {
  W: number; H: number;
  pos = new Float32Array(MAXV * 3);
  col = new Float32Array(MAXV * 4);
  shp = new Float32Array(MAXV * 4);
  idx = new Uint32Array(MAXV * 1.5);
  nv = 0; ni = 0;
  geo = new THREE.BufferGeometry();
  mesh: THREE.Mesh;
  scene = new THREE.Scene();
  cam: THREE.OrthographicCamera;
  aPos: THREE.BufferAttribute; aCol: THREE.BufferAttribute; aShp: THREE.BufferAttribute; aIdx: THREE.BufferAttribute;

  constructor(W: number, H: number) {
    this.W = W; this.H = H;
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    this.aShp = new THREE.BufferAttribute(this.shp, 4).setUsage(THREE.DynamicDrawUsage);
    this.aIdx = new THREE.BufferAttribute(this.idx, 1).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', this.aPos);
    this.geo.setAttribute('color', this.aCol);
    this.geo.setAttribute('shape', this.aShp);
    this.geo.setIndex(this.aIdx);
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    this.cam = new THREE.OrthographicCamera(0, W, 0, -H, -1, 1); // y flipped in v()
  }
  begin() { this.nv = 0; this.ni = 0; }
  private v(x: number, y: number, c: C, u = 0, w = 0, k = 0, inner = 0) {
    const i = this.nv++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = -y; this.pos[i * 3 + 2] = 0;
    this.col[i * 4] = c[0]; this.col[i * 4 + 1] = c[1]; this.col[i * 4 + 2] = c[2]; this.col[i * 4 + 3] = c[3];
    this.shp[i * 4] = u; this.shp[i * 4 + 1] = w; this.shp[i * 4 + 2] = k; this.shp[i * 4 + 3] = inner;
    return i;
  }
  private q(a: number, b: number, c: number, d: number) {
    const I = this.idx; let n = this.ni;
    I[n++] = a; I[n++] = b; I[n++] = c; I[n++] = a; I[n++] = c; I[n++] = d; this.ni = n;
  }
  full() { return this.nv > MAXV - 64; }
  rect(x: number, y: number, w: number, h: number, c: C) {
    if (this.full()) return;
    const a = this.v(x, y, c), b = this.v(x + w, y, c), cc = this.v(x + w, y + h, c), d = this.v(x, y + h, c);
    this.q(a, b, cc, d);
  }
  // hairline box, butt joins inside
  box(x: number, y: number, w: number, h: number, t: number, c: C) {
    this.rect(x, y, w, t, c); this.rect(x, y + h - t, w, t, c);
    this.rect(x, y + t, t, h - 2 * t, c); this.rect(x + w - t, y + t, t, h - 2 * t, c);
  }
  tri(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, c: C) {
    if (this.full()) return;
    const a = this.v(x1, y1, c), b = this.v(x2, y2, c), d = this.v(x3, y3, c);
    this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = d;
  }
  line(x1: number, y1: number, x2: number, y2: number, w: number, c: C) {
    if (this.full()) return;
    let dx = x2 - x1, dy = y2 - y1; const L = Math.hypot(dx, dy) || 1;
    dx /= L; dy /= L; const nx = -dy * w * .5, ny = dx * w * .5;
    const a = this.v(x1 + nx, y1 + ny, c), b = this.v(x2 + nx, y2 + ny, c), cc = this.v(x2 - nx, y2 - ny, c), d = this.v(x1 - nx, y1 - ny, c);
    this.q(a, b, cc, d);
  }
  dash(x1: number, y1: number, x2: number, y2: number, w: number, on: number, off: number, c: C, phase = 0) {
    const L = Math.hypot(x2 - x1, y2 - y1); if (L < .01) return;
    const ux = (x2 - x1) / L, uy = (y2 - y1) / L; const P = on + off;
    for (let s = -((phase % P) + P) % P; s < L; s += P) {
      const s0 = Math.max(0, s), s1 = Math.min(L, s + on); if (s1 <= s0) continue;
      this.line(x1 + ux * s0, y1 + uy * s0, x1 + ux * s1, y1 + uy * s1, w, c);
    }
  }
  // miter polyline; pts flat [x,y,...]
  poly(pts: ArrayLike<number>, n: number, w: number, c: C, closed = false) {
    if (n < 2 || this.full() || this.nv + n * 2 > MAXV - 64) return;
    const hw = w * .5; const base = this.nv;
    for (let i = 0; i < n; i++) {
      const ip = closed ? (i - 1 + n) % n : Math.max(0, i - 1), inx = closed ? (i + 1) % n : Math.min(n - 1, i + 1);
      const x = pts[i * 2], y = pts[i * 2 + 1];
      let ax = x - pts[ip * 2], ay = y - pts[ip * 2 + 1], bx = pts[inx * 2] - x, by = pts[inx * 2 + 1] - y;
      let la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
      if (la < 1e-6) { ax = bx; ay = by; la = lb; } if (lb < 1e-6) { bx = ax; by = ay; lb = la; }
      ax /= la || 1; ay /= la || 1; bx /= lb || 1; by /= lb || 1;
      let tx = ax + bx, ty = ay + by; const lt = Math.hypot(tx, ty) || 1; tx /= lt; ty /= lt;
      const mx = -ty, my = tx; const dot = mx * -ay + my * ax; const m = hw / Math.max(.35, dot);
      this.v(x + mx * m, y + my * m, c); this.v(x - mx * m, y - my * m, c);
    }
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const a = base + i * 2, b = base + ((i + 1) % n) * 2;
      this.q(a, b, b + 1, a + 1);
    }
  }
  disc(x: number, y: number, r: number, c: C) { this.ring(x, y, r, 0, c); }
  // ring: outer radius r, stroke t (t=0 → filled)
  ring(x: number, y: number, r: number, t: number, c: C) {
    if (this.full()) return;
    const R = r + 1, inner = t > 0 ? (r - t) / R : 0, o = r / R; // pad 1px for AA
    const s = 1 / o;
    const a = this.v(x - R, y - R, c, -s, -s, 1, inner * s), b = this.v(x + R, y - R, c, s, -s, 1, inner * s),
      cc = this.v(x + R, y + R, c, s, s, 1, inner * s), d = this.v(x - R, y + R, c, -s, s, 1, inner * s);
    this.q(a, b, cc, d);
  }
  arc(x: number, y: number, r: number, a0: number, a1: number, w: number, c: C, seg = 48) {
    const n = Math.max(2, Math.ceil(seg * Math.abs(a1 - a0) / (Math.PI * 2)) + 1);
    const pts = tmp(n * 2);
    for (let i = 0; i < n; i++) { const t = a0 + (a1 - a0) * i / (n - 1); pts[i * 2] = x + Math.cos(t) * r; pts[i * 2 + 1] = y + Math.sin(t) * r; }
    this.poly(pts, n, w, c);
  }
  render(r: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null) {
    this.geo.setDrawRange(0, this.ni);
    for (const [at, n] of [[this.aPos, this.nv * 3], [this.aCol, this.nv * 4], [this.aShp, this.nv * 4], [this.aIdx, this.ni]] as const) {
      at.clearUpdateRanges(); at.addUpdateRange(0, Math.max(1, n)); at.needsUpdate = true;
    }
    r.setRenderTarget(target);
    r.render(this.scene, this.cam);
  }
}
let T = new Float32Array(1024);
export function tmp(n: number) { if (T.length < n) T = new Float32Array(n * 2); return T; }
