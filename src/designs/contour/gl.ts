// one WebGL2 context: landscape isolines, descent overlay, motif plates
import { GLSL_LOSS } from './field';
import { MOTIF_FRAG } from './motifs';

const VS_FULL = `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }`;

const FS_LAND = `#version 300 es
precision highp float;
uniform vec3 uDom;   // centre px (x, y), θ per px
uniform vec3 uCur;   // cursor θ, press depth 0..1
uniform float uMin;
uniform float uPx;
out vec4 o;
${GLSL_LOSS}
void main(){
  vec2 p = (gl_FragCoord.xy - uDom.xy) * uDom.z;
  float h = L(p) - uMin + .035;
  vec2 q = p - uCur.xy;
  h *= 1. - uCur.z * exp(-dot(q, q) / .028);  // pressed basin
  float c = log(h) * 7.;
  float fw = max(fwidth(c), 1e-4);
  float d = abs(fract(c + .5) - .5) / fw;
  float idx = mod(floor(c + .5), 5.) == 0. ? 1.8 : 1.;
  float a = 1. - smoothstep(idx * uPx * .5 - .5, idx * uPx * .5 + .5, d);
  a *= 1. - smoothstep(.45, .8, fw);  // drop rings too dense to resolve
  o = vec4(vec3(.055, .04, .035) * a, a);
}`;

// overlay: segments + sprites in device px. attrs: pos px, local (u, v), kind
const VS_OV = `#version 300 es
in vec2 aPos; in vec2 aUv; in float aKind;
uniform vec2 uRes;
out vec2 vUv; out float vKind;
void main(){ vUv = aUv; vKind = aKind; gl_Position = vec4(aPos / uRes * 2. - 1., 0., 1.); }`;
const FS_OV = `#version 300 es
precision highp float;
in vec2 vUv; in float vKind;
uniform float uPx;
out vec4 o;
void main(){
  vec3 W = vec3(1.), K = vec3(.055, .04, .035);
  if (vKind < .5) { // trail segment, v across in px
    float a = 1. - smoothstep(uPx * .6 - .5, uPx * .6 + .5, abs(vUv.y));
    o = vec4(W * a, a); return;
  }
  float r = length(vUv); float aa = fwidth(r);
  if (vKind < 1.5) { // step tick
    float a = 1. - smoothstep(1. - aa, 1., r); o = vec4(W * a, a); return;
  }
  if (vKind < 2.5) { // current θ: white disc, ink ring
    float disc = 1. - smoothstep(.62 - aa, .62, r);
    float ring = (1. - smoothstep(1. - aa, 1., r)) * smoothstep(.62 - aa, .62, r);
    vec3 col = W * disc + K * ring; float a = disc + ring; o = vec4(col, a); return;
  }
  // θ*: ink cross + ring
  float cr = min(abs(vUv.x), abs(vUv.y)); float cw = fwidth(cr);
  float cross = (1. - smoothstep(.06 - cw, .06 + cw, cr)) * (1. - step(1., r));
  float ring = 1. - smoothstep(.06 - aa, .06 + aa, abs(r - .55));
  float a = max(cross * step(.75, r) , ring); o = vec4(K * a, a);
}`;

function sh(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
  return s;
}
function prog(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
  gl.attachShader(p, sh(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
  const u: Record<string, WebGLUniformLocation | null> = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i)!.name; u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}

export interface Rect { x: number; y: number; w: number; h: number } // device px, GL origin bottom-left

export function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const land = prog(gl, VS_FULL, FS_LAND);
  const motif = prog(gl, VS_FULL, MOTIF_FRAG);
  const ov = prog(gl, VS_OV, FS_OV);
  const vao = gl.createVertexArray()!;
  const ovVao = gl.createVertexArray()!;
  const buf = gl.createBuffer()!;
  gl.bindVertexArray(ovVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  const stride = 5 * 4;
  const lp = gl.getAttribLocation(ov.p, 'aPos'), lu = gl.getAttribLocation(ov.p, 'aUv'), lk = gl.getAttribLocation(ov.p, 'aKind');
  gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(lu); gl.vertexAttribPointer(lu, 2, gl.FLOAT, false, stride, 8);
  gl.enableVertexAttribArray(lk); gl.vertexAttribPointer(lk, 1, gl.FLOAT, false, stride, 16);
  gl.bindVertexArray(null);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let verts = new Float32Array(4096);

  function clear() {
    gl!.disable(gl!.SCISSOR_TEST);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.clearColor(0, 0, 0, 0); gl!.clear(gl!.COLOR_BUFFER_BIT);
  }

  // landscape + overlay into each window rect
  function drawLand(rects: Rect[], dom: [number, number, number], cur: [number, number, number], lmin: number, px: number, overlay: Float32Array, nOv: number) {
    const g = gl!;
    g.viewport(0, 0, canvas.width, canvas.height);
    g.enable(g.SCISSOR_TEST);
    if (nOv) {
      g.bindBuffer(g.ARRAY_BUFFER, buf);
      g.bufferData(g.ARRAY_BUFFER, overlay.subarray(0, nOv * 5), g.DYNAMIC_DRAW);
    }
    for (const r of rects) {
      g.scissor(r.x, r.y, r.w, r.h);
      g.useProgram(land.p); g.bindVertexArray(vao);
      g.uniform3f(land.u.uDom, dom[0], dom[1], dom[2]);
      g.uniform3f(land.u.uCur, cur[0], cur[1], cur[2]);
      g.uniform1f(land.u.uMin, lmin); g.uniform1f(land.u.uPx, px);
      g.drawArrays(g.TRIANGLES, 0, 3);
      if (nOv) {
        g.useProgram(ov.p); g.bindVertexArray(ovVao);
        g.uniform2f(ov.u.uRes, canvas.width, canvas.height); g.uniform1f(ov.u.uPx, px);
        g.drawArrays(g.TRIANGLES, 0, nOv);
      }
    }
    g.disable(g.SCISSOR_TEST);
    g.bindVertexArray(null);
  }

  // motif into bottom-left w×h of the drawing buffer; caller copies it out right away
  function drawMotif(m: number, t: number, w: number, h: number, px: number) {
    const g = gl!;
    g.disable(g.SCISSOR_TEST);
    g.viewport(0, 0, w, h);
    g.enable(g.SCISSOR_TEST); g.scissor(0, 0, w, h);
    g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
    g.useProgram(motif.p); g.bindVertexArray(vao);
    g.uniform2f(motif.u.uRes, w, h); g.uniform1i(motif.u.uM, m); g.uniform1f(motif.u.uT, t); g.uniform1f(motif.u.uPx, px);
    g.drawArrays(g.TRIANGLES, 0, 3);
    g.disable(g.SCISSOR_TEST);
  }

  function ensure(n: number) { if (verts.length < n * 5) verts = new Float32Array(n * 5 * 2); return verts; }

  return { gl, clear, drawLand, drawMotif, ensure };
}
export type Renderer = NonNullable<ReturnType<typeof createRenderer>>;
