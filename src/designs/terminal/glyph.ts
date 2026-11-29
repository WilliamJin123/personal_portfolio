// terminal: work graph rasterised to a cell grid (1 texel = 1 glyph cell), then drawn as mono glyphs from an atlas
import * as THREE from 'three';
import { build, step, type Graph } from './graph';

const CW = 8, CH = 14; // css px per cell
const FONT = 12;
const PR = 0.6, TR = 0.06; // project / tool node radius (world)
const FAMILY = '"JetBrains Mono", ui-monospace, monospace';
const EXTRA = ['·']; // after printable ascii
const gi = (c: string) => (c.length === 1 && c.charCodeAt(0) >= 32 && c.charCodeAt(0) < 127 ? c.charCodeAt(0) - 32 : 95 + EXTRA.indexOf(c));
const NG = 95 + EXTRA.length;

// scene pass: nodes as lit spheres, edges as 1-cell lines; rgba = lum, dir2x, dir2y, class/8
const nodeVert = /* glsl */ `
uniform float uScale; uniform float uHl; uniform float uRatio; uniform float uDist; uniform float uR; uniform float uPR; uniform float uTR;
in float aIdx; in float aProj;
out float vLum; out float vCls;
void main(){
  vec4 mv = modelViewMatrix * vec4(position,1.);
  gl_Position = projectionMatrix * mv;
  float r = aProj > .5 ? uPR : uTR;
  gl_PointSize = max(1., uScale * r / -mv.z * uRatio);
  vLum = clamp(.72 - (-mv.z - uDist) / uR * .45, .3, 1.);
  bool hl = abs(aIdx - uHl) < .5;
  vCls = aProj > .5 ? (hl ? 6. : 5.) : (hl ? 4. : 3.);
}`;
const nodeFrag = /* glsl */ `
uniform float uRatio;
in float vLum; in float vCls;
layout(location=0) out vec4 o;
void main(){
  vec2 uv = gl_PointCoord * 2. - 1.;
  uv.y *= uRatio;
  float d = dot(uv, uv);
  if (vCls > 4.5) {
    if (d > 1.) discard;
    vec3 n = vec3(uv.x, -uv.y, sqrt(1. - d));
    float l = max(dot(n, normalize(vec3(-.5, .6, .65))), 0.);
    o = vec4((.12 + .88 * l) * vLum, .5, .5, vCls / 8.);
  } else {
    o = vec4(vLum, .5, .5, vCls / 8.);
  }
}`;
const edgeVert = /* glsl */ `
uniform vec2 uPx; uniform float uHl; uniform float uDist; uniform float uR;
in vec3 aOther; in float aIdx;
out float vLum; out vec2 vDir; out float vCls;
void main(){
  vec4 mv = modelViewMatrix * vec4(position,1.);
  vec4 a = projectionMatrix * mv;
  vec4 b = projectionMatrix * modelViewMatrix * vec4(aOther,1.);
  gl_Position = a;
  vec2 d = (b.xy / b.w - a.xy / a.w) * uPx;
  float t = atan(d.y, d.x) * 2.;
  vDir = vec2(cos(t), sin(t));
  vLum = clamp(.6 - (-mv.z - uDist) / uR * .5, .12, 1.);
  vCls = abs(aIdx - uHl) < .5 ? 2. : 1.;
}`;
const edgeFrag = /* glsl */ `
in float vLum; in vec2 vDir; in float vCls;
layout(location=0) out vec4 o;
void main(){ o = vec4(vLum, .5 + .5 * vDir, floor(vCls + .5) / 8.); }`;

// screen pass: cell -> glyph
const screenFrag = /* glsl */ `
precision highp float; precision highp int;
uniform sampler2D uScene; uniform sampler2D uLabels; uniform sampler2D uAtlas;
uniform vec2 uCell; uniform vec2 uMouse; uniform float uLight; uniform float uRatio;
uniform vec3 uInk; uniform vec3 uDim; uniform vec3 uSig; uniform vec3 uBg;
out vec4 o;
int ramp(float l){
  // ' .:-=+*#%@'
  if (l < .1) return 14; if (l < .2) return 26; if (l < .32) return 13; if (l < .44) return 29;
  if (l < .56) return 11; if (l < .68) return 10; if (l < .8) return 3; if (l < .9) return 5; return 32;
}
void main(){
  ivec2 px = ivec2(gl_FragCoord.xy);
  ivec2 cs = ivec2(uCell);
  ivec2 c = px / cs;
  ivec2 lp = px - c * cs;
  vec4 s = texelFetch(uScene, c, 0);
  vec2 lb = texelFetch(uLabels, c, 0).rg * 255.;
  vec2 dm = (vec2(c) + .5 - uMouse) * vec2(1., uRatio);
  float light = uLight * exp(-dot(dm, dm) / 90.);
  int k = int(s.a * 8. + .5);
  int g = 0; float a = 0.; vec3 col = uInk;
  if (lb.r > .5) {
    g = int(lb.r + .5) - 1;
    int t = int(lb.g + .5);
    col = t == 2 ? uSig : t == 1 ? uInk : uDim; a = 1.;
  } else if (k >= 5) {
    g = ramp(s.r); a = .55 + .45 * s.r; if (k == 6) col = uSig;
  } else if (k >= 3) {
    g = 11; a = .35 + .5 * s.r; if (k == 4) { col = uSig; a = 1.; }
  } else if (k >= 1) {
    float t = atan(s.b - .5, s.g - .5) * .5; // undirected angle, -pi/2..pi/2
    float at = abs(t);
    g = at < .42 ? 13 : at > 1.15 ? 92 : (t > 0. ? 15 : 60); // - | / backslash
    a = .18 + .5 * s.r; if (k == 2) { col = uSig; a = .95; }
  } else if ((c.x & 1) == 0 && (c.y & 1) == 0) {
    g = 95; a = .07 + light * .5; col = uDim;
  }
  a = min(1., a * (1. + light * 1.4));
  float cov = texelFetch(uAtlas, ivec2(g * cs.x + lp.x, lp.y), 0).a;
  vec3 rgb = mix(uBg, col, cov * a);
  // block cursor, snapped to the grid
  if (uLight > .01 && c == ivec2(floor(uMouse))) rgb = mix(uInk, uBg, cov);
  o = vec4(rgb, 1.);
}`;

// raw srgb, no colour management in the screen pass
const hex = (h: string) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));

export interface GlyphOpts {
  canvas: HTMLCanvasElement;
  reduced: boolean;
  colors: { ink: string; dim: string; sig: string; bg: string };
  onHover?: (i: number) => void;
  onPick?: (id: string) => void;
  onStats?: (s: { nodes: number; edges: number; energy: number; yaw: number; cols: number; rows: number; dpr: number }) => void;
}

export function mountGlyph(o: GlyphOpts) {
  const { canvas, reduced } = o;
  const g: Graph = build();
  const n = g.ids.length;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.autoClear = true;
  let dpr = Math.min(2, devicePixelRatio || 1);
  let cols = 0, rows = 0, cpx = 0, cpy = 0;

  // scene pass
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const posAttr = new THREE.BufferAttribute(g.pos, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', posAttr);
  ng.setAttribute('aIdx', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => i), 1));
  ng.setAttribute('aProj', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => (i < g.proj ? 1 : 0)), 1));
  const common = { uHl: { value: -1 }, uRatio: { value: CH / CW }, uDist: { value: 9 }, uR: { value: 3 } };
  const nodeMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: nodeVert, fragmentShader: nodeFrag,
    uniforms: { ...common, uScale: { value: 1 }, uPR: { value: PR }, uTR: { value: TR } }, blending: THREE.NoBlending,
  });
  const nodes = new THREE.Points(ng, nodeMat);
  nodes.renderOrder = 1;
  nodes.frustumCulled = false;
  const ne = g.edges.length / 2;
  const ePos = new Float32Array(ne * 6), eOther = new Float32Array(ne * 6), eIdx = new Float32Array(ne * 2);
  const eg = new THREE.BufferGeometry();
  const ePosAttr = new THREE.BufferAttribute(ePos, 3).setUsage(THREE.DynamicDrawUsage);
  const eOthAttr = new THREE.BufferAttribute(eOther, 3).setUsage(THREE.DynamicDrawUsage);
  eg.setAttribute('position', ePosAttr);
  eg.setAttribute('aOther', eOthAttr);
  for (let k = 0; k < ne; k++) eIdx[k * 2] = eIdx[k * 2 + 1] = g.edges[k * 2];
  eg.setAttribute('aIdx', new THREE.BufferAttribute(eIdx, 1));
  const edgeMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: edgeVert, fragmentShader: edgeFrag,
    uniforms: { uHl: common.uHl, uDist: common.uDist, uR: common.uR, uPx: { value: new THREE.Vector2(1, 1) } }, blending: THREE.NoBlending, depthWrite: false,
  });
  const lines = new THREE.LineSegments(eg, edgeMat);
  lines.frustumCulled = false;
  scene.add(lines, nodes);

  let rt: THREE.WebGLRenderTarget | null = null;
  let labels: THREE.DataTexture | null = null;
  let lab = new Uint8Array(0);
  let atlas: THREE.CanvasTexture | null = null;

  // screen pass
  const screen = new THREE.Scene();
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const C = o.colors;
  const sMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: screenFrag,
    uniforms: {
      uScene: { value: null }, uLabels: { value: null }, uAtlas: { value: null },
      uCell: { value: new THREE.Vector2() }, uMouse: { value: new THREE.Vector2(-99, -99) }, uLight: { value: 0 },
      uRatio: { value: CH / CW },
      uInk: { value: hex(C.ink) }, uDim: { value: hex(C.dim) }, uSig: { value: hex(C.sig) }, uBg: { value: hex(C.bg) },
    },
    depthTest: false, depthWrite: false,
  });
  screen.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sMat));

  function makeAtlas() {
    const w = cpx, h = cpy;
    const c = document.createElement('canvas');
    c.width = w * NG; c.height = h;
    const x = c.getContext('2d')!;
    x.fillStyle = '#fff';
    x.font = `${FONT * dpr}px ${FAMILY}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const chars = [...Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)), ...EXTRA];
    chars.forEach((ch, i) => x.fillText(ch, Math.round(i * w + w / 2), Math.round(h / 2)));
    atlas?.dispose();
    atlas = new THREE.CanvasTexture(c);
    atlas.minFilter = atlas.magFilter = THREE.NearestFilter;
    atlas.generateMipmaps = false;
    sMat.uniforms.uAtlas.value = atlas;
  }

  function resize() {
    const r = canvas.parentElement!.getBoundingClientRect();
    cols = Math.max(8, Math.floor(r.width / CW));
    rows = Math.max(6, Math.floor(r.height / CH));
    cpx = Math.round(CW * dpr); cpy = Math.round(CH * dpr);
    renderer.setPixelRatio(1);
    renderer.setSize(cols * cpx, rows * cpy, false);
    canvas.style.width = `${(cols * cpx) / dpr}px`;
    canvas.style.height = `${(rows * cpy) / dpr}px`;
    rt?.dispose();
    rt = new THREE.WebGLRenderTarget(cols, rows, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false });
    labels?.dispose();
    lab = new Uint8Array(cols * rows * 2);
    labels = new THREE.DataTexture(lab, cols, rows, THREE.RGFormat, THREE.UnsignedByteType);
    labels.unpackAlignment = 1;
    labels.needsUpdate = true;
    sMat.uniforms.uScene.value = rt.texture;
    sMat.uniforms.uLabels.value = labels;
    sMat.uniforms.uCell.value.set(cpx, cpy);
    cam.aspect = (cols * CW) / (rows * CH);
    cam.updateProjectionMatrix();
    edgeMat.uniforms.uPx.value.set(cols * CW, rows * CH);
    // point diameter in texels (x) = r * rows / tan(fov/2) / z * ratio
    nodeMat.uniforms.uScale.value = rows / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    makeAtlas();
    dirty = true;
  }

  // camera orbit
  let yaw = 0.6, yawTo: number | null = null, dist = 9, pitch = 0.32;
  const look = new THREE.Vector3(), lookTo = new THREE.Vector3();
  const v = new THREE.Vector3();
  const sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n); // projected cell coords (bottom-up), view depth
  function place() {
    cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
    cam.position.add(look);
    cam.lookAt(look);
    cam.updateMatrixWorld();
    for (let i = 0; i < n; i++) {
      v.set(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]).project(cam);
      sx[i] = (v.x * 0.5 + 0.5) * cols;
      sy[i] = (v.y * 0.5 + 0.5) * rows;
      sz[i] = cam.position.distanceTo(v.set(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]));
    }
  }

  // fit graph radius into the frustum
  function fit() {
    let R = 0;
    for (let i = 0; i < n * 3; i += 3) R = Math.max(R, Math.hypot(g.pos[i], g.pos[i + 1], g.pos[i + 2]));
    const half = THREE.MathUtils.degToRad(cam.fov / 2);
    const hx = Math.atan(Math.tan(half) * cam.aspect);
    common.uR.value = Math.max(1, R);
    const want = (R + PR) / Math.sin(Math.min(half, hx));
    return Math.max(4, want);
  }

  // labels written into the cell grid, front to back, no overlap
  const order = Array.from({ length: n }, (_, i) => i);
  let sel = -1, hov = -1;
  function writeLabels() {
    lab.fill(0);
    const hl = hov >= 0 ? hov : sel;
    const nb = new Set<number>();
    if (hl >= 0) for (let k = 0; k < g.edges.length; k += 2) if (g.edges[k] === hl) nb.add(g.edges[k + 1]);
    order.sort((a, b) => (a === hl ? -1 : b === hl ? 1 : sz[a] - sz[b]));
    const taken = new Uint8Array(cols * rows);
    for (const i of order) {
      const isP = i < g.proj;
      if (!isP && !nb.has(i)) continue;
      if (isP && i !== hl && cols < 60 && sz[i] > dist) continue; // narrow grid: front half only
      const tone = i === hl ? 2 : isP ? (hl >= 0 ? 0 : 1) : 1;
      const text = isP ? g.labels[i] : g.labels[i];
      const rad = isP ? Math.ceil(nodeMat.uniforms.uScale.value * PR / sz[i] * (CH / CW) / 2) : 0;
      const row = Math.floor(sy[i]);
      let col = Math.floor(sx[i]) + rad + 2;
      if (col + text.length + 1 > cols) col = Math.floor(sx[i]) - rad - 2 - text.length;
      if (row < 0 || row >= rows || col < 1) continue;
      let ok = true;
      for (let x = col - 1; x <= col + text.length && ok; x++) if (x >= 0 && x < cols && taken[row * cols + x]) ok = false;
      if (!ok) continue;
      for (let x = col - 1; x <= col + text.length; x++) {
        if (x < 0 || x >= cols) continue;
        const ch = x < col || x >= col + text.length ? ' ' : text[x - col];
        const p = (row * cols + x) * 2;
        lab[p] = gi(ch) + 1;
        lab[p + 1] = tone;
        taken[row * cols + x] = 1;
      }
    }
    labels!.needsUpdate = true;
  }

  function syncEdges() {
    for (let k = 0; k < ne; k++) {
      const a = g.edges[k * 2] * 3, b = g.edges[k * 2 + 1] * 3, o6 = k * 6;
      for (let j = 0; j < 3; j++) {
        ePos[o6 + j] = g.pos[a + j]; ePos[o6 + 3 + j] = g.pos[b + j];
        eOther[o6 + j] = g.pos[b + j]; eOther[o6 + 3 + j] = g.pos[a + j];
      }
    }
    ePosAttr.needsUpdate = eOthAttr.needsUpdate = true;
    posAttr.needsUpdate = true;
  }

  // pointer
  let mx = -99, my = -99, light = 0, lightTo = 0, moving = 0;
  const camR = new THREE.Vector3(), camU = new THREE.Vector3();
  const onPoint = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    mx = ((e.clientX - r.left) / r.width) * cols;
    my = (1 - (e.clientY - r.top) / r.height) * rows;
    lightTo = 1; moving = 1;
    let best = -1, bd = 1e9;
    for (let i = 0; i < g.proj; i++) {
      const d = Math.hypot((sx[i] - mx) * CW, (sy[i] - my) * CH);
      if (d < bd) { bd = d; best = i; }
    }
    const nh = bd < 26 ? best : -1;
    if (nh !== hov) { hov = nh; o.onHover?.(hov); }
    canvas.style.cursor = hov >= 0 ? 'pointer' : 'none';
    dirty = true;
  };
  canvas.addEventListener('pointermove', onPoint);
  canvas.addEventListener('pointerdown', onPoint); // touch: no hover before tap
  canvas.addEventListener('pointerleave', () => {
    lightTo = 0; mx = my = -99;
    if (hov !== -1) { hov = -1; o.onHover?.(-1); }
    dirty = true;
  });
  canvas.addEventListener('click', () => { if (hov >= 0) o.onPick?.(g.ids[hov]); });

  // cursor pushes nodes in the camera plane
  function push(i: number, f: Float32Array) {
    if (!moving || reduced) return;
    const dx = (sx[i] - mx) * CW, dy = (sy[i] - my) * CH;
    const d2 = dx * dx + dy * dy;
    if (d2 > 70 * 70) return;
    const s = 0.0016 * (1 - Math.sqrt(d2) / 70);
    const l = Math.sqrt(d2) + 1e-3;
    f[0] = (camR.x * dx + camU.x * dy) / l * s;
    f[1] = (camR.y * dx + camU.y * dy) / l * s;
    f[2] = (camR.z * dx + camU.z * dy) / l * s;
  }

  let dirty = true, running = false, raf = 0, last = 0, energy = 0;
  let slow = 0, frames = 0;
  function frame(t: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016);
    last = t;
    // dpr step-down on slow frames
    if (dt > 0.024) slow++; frames++;
    if (frames === 90) { if (slow > 45 && dpr > 1) { dpr = 1; resize(); } frames = slow = 0; }
    camR.setFromMatrixColumn(cam.matrixWorld, 0); camU.setFromMatrixColumn(cam.matrixWorld, 1);
    energy = step(g, push);
    moving = Math.max(0, moving - dt * 2);
    if (yawTo !== null) {
      let d = yawTo - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      yaw += d * Math.min(1, dt * 2.2);
    } else yaw += dt * 0.07;
    dist += (fit() - dist) * Math.min(1, dt * 1.5);
    if (sel >= 0 && hov < 0) lookTo.set(g.pos[sel * 3], g.pos[sel * 3 + 1], g.pos[sel * 3 + 2]).multiplyScalar(0.5);
    else lookTo.set(0, 0, 0);
    look.lerp(lookTo, Math.min(1, dt * 2));
    light += (lightTo - light) * Math.min(1, dt * 8);
    draw();
  }

  function draw() {
    syncEdges();
    place();
    writeLabels();
    const hl = hov >= 0 ? hov : sel;
    common.uHl.value = hl;
    common.uDist.value = dist;
    sMat.uniforms.uMouse.value.set(mx, my);
    sMat.uniforms.uLight.value = reduced ? lightTo : light;
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.setRenderTarget(null);
    renderer.render(screen, ortho);
    dirty = false;
    let y = ((yaw * 180) / Math.PI) % 360; if (y < 0) y += 360;
    o.onStats?.({ nodes: n, edges: ne, energy, yaw: y, cols, rows, dpr });
  }

  function start() { if (!running && !reduced) { running = true; last = 0; raf = requestAnimationFrame(frame); } }
  function stop() { running = false; cancelAnimationFrame(raf); }

  // reduced: settle offline, draw on demand only
  function still() { if (dirty) draw(); }

  const ro = new ResizeObserver(() => { resize(); if (reduced) still(); });
  ro.observe(canvas.parentElement!);
  resize();
  dist = fit();
  if (reduced) {
    for (let i = 0; i < 500; i++) step(g);
    dist = fit();
    canvas.addEventListener('pointermove', () => requestAnimationFrame(still));
    canvas.addEventListener('pointerleave', () => requestAnimationFrame(still));
  }

  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible && !document.hidden ? start() : stop(); });
  io.observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden || !visible ? stop() : start()));

  // fonts can land after the first atlas
  document.fonts?.ready.then(() => { makeAtlas(); dirty = true; if (reduced) still(); });

  return {
    select(id: string | null) {
      sel = id ? g.ids.indexOf(id) : -1;
      if (sel >= 0 && !reduced) {
        const i = sel * 3;
        yawTo = Math.atan2(g.pos[i], g.pos[i + 2]);
      } else yawTo = null;
      dirty = true;
      if (reduced) requestAnimationFrame(still);
    },
    ids: g.ids,
    labels: g.labels,
  };
}
