// the diorama: ortho camera in CSS px, paper planes back to front, one earth shader
import * as THREE from 'three';
import { grain, type Piece } from './paper';
import { APEX, cloud, crescent, figure, rocket, sparkle, tree, tube, type Cut } from './pieces';
import { MR } from './moons';

const D2R = Math.PI / 180;
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const hex = (h: string) => new THREE.Color(h);
const raw = (h: string) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace); // shader uniforms: sRGB values as is

export interface Frame {
  t: number; a: number; c: number; rot: number; // a hero->feed, c feed->contact, rot clockwise rad
  px: number; py: number; // pointer, -1..1
  aim: { x: number; y: number } | null; // pointer target for the telescope, screen px
  rocketT: number; rocketOn: number;
  moonY: number[]; // desktop: screen y of each entry title
  slots: { x: number; y: number }[]; // phone: screen centre of each moon slot
  lift: number; // phone: scene scrolls up with the hero, px
}

const GRAIN_GLSL = /* glsl */ `uniform sampler2D uGrain; float grain(vec2 p){ return texture2D(uGrain, p / 192.).r; }`;
const NOISE_GLSL = /* glsl */ `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
vec2 rot2(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }`;

// premultiplied paper texture, grain in its own units so it travels with the paper
function paperMat(tex: THREE.Texture, size: THREE.Vector2, g: THREE.Texture) {
  return new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true,
    uniforms: { map: { value: tex }, uGrain: { value: g }, uSize: { value: size }, uOp: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D map; uniform vec2 uSize; uniform float uOp; varying vec2 vUv; ${GRAIN_GLSL}
      void main(){ vec4 t = texture2D(map, vUv); t.rgb *= .9 + .2 * grain(vUv * uSize); gl_FragColor = t * uOp; }`,
  });
}

function cutMesh(cut: Cut, g: THREE.Texture) {
  const p: Piece = cut.piece;
  const tw = p.w + p.pad * 2, th = p.h + p.pad * 2;
  const tex = new THREE.CanvasTexture(p.c);
  tex.premultiplyAlpha = true; tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  const geo = new THREE.PlaneGeometry(tw, th);
  geo.translate(tw / 2 - p.pad - cut.ax, -(th / 2 - p.pad - cut.ay), 0); // anchor at origin
  const m = new THREE.Mesh(geo, paperMat(tex, new THREE.Vector2(tw, th), g));
  m.frustumCulled = false;
  return m;
}

// stitched line: short quads along a polyline (world coords)
function dashes(pts: [number, number][], dash: number, gap: number, w: number) {
  const pos: number[] = [], idx: number[] = [];
  let carry = 0, on = true, n = 0;
  const quad = (ax: number, ay: number, bx: number, by: number) => {
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = (-dy / L) * w * 0.5, ny = (dx / L) * w * 0.5;
    pos.push(ax + nx, ay + ny, 0, ax - nx, ay - ny, 0, bx - nx, by - ny, 0, bx + nx, by + ny, 0);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
  };
  let start: [number, number] | null = pts[0];
  const at: number[] = [0]; // index count reached at each input point
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const L = Math.hypot(bx - ax, by - ay); let u = 0;
    while (u < L) {
      const need = (on ? dash : gap) - carry, take = Math.min(need, L - u);
      const x = ax + ((bx - ax) * (u + take)) / L, y = ay + ((by - ay) * (u + take)) / L;
      if (on && start) quad(start[0], start[1], x, y);
      u += take; carry += take;
      if (carry >= (on ? dash : gap) - 1e-6) { on = !on; carry = 0; start = [x, y]; }
      else if (on) start = [x, y];
    }
    at.push(idx.length);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.userData.at = at;
  return g;
}

export function createScene(canvas: HTMLCanvasElement, moonCuts: Piece[]) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; // shaders write sRGB as is
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(0, 1, 0, -1, -10, 10);

  const gc = grain();
  const gTex = new THREE.CanvasTexture(gc);
  gTex.wrapS = gTex.wrapT = THREE.RepeatWrapping; gTex.colorSpace = THREE.NoColorSpace;

  let order = 0;
  const add = <T extends THREE.Object3D>(o: T) => { o.renderOrder = order++; scene.add(o); return o; };

  // sky: gradient + paper grain fixed to the screen
  const sky = { top: new THREE.Color(), bot: new THREE.Color() };
  const SKY = {
    hero: [raw('#b9d8f2'), raw('#fbefdc')],
    feed: [raw('#e4eef6'), raw('#fbf5ea')],
    contact: [raw('#d9cff2'), raw('#fde6d6')],
  };
  const back = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { uTop: { value: sky.top }, uBot: { value: sky.bot }, uGrain: { value: gTex }, uDpr: { value: 1 }, uH: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uTop, uBot; uniform float uDpr; varying vec2 vUv; ${GRAIN_GLSL}
      void main(){ vec3 c = mix(uBot, uTop, smoothstep(0., 1., vUv.y)); c *= .94 + .1 * grain(gl_FragCoord.xy / uDpr); gl_FragColor = vec4(c, 1.); }`,
  })));
  back.frustumCulled = false;

  // stars, crescent
  const STARS_D: [number, number, number, number][] = [[.05, .13, .8, 0], [.43, .1, .55, 2], [.53, .33, .7, 1], [.36, .55, .5, 0], [.95, .45, .6, 2], [.75, .4, .45, 0], [.97, .09, .5, 1], [.1, .6, .6, 2], [.63, .07, .5, 0]];
  const STARS_M: [number, number, number, number][] = [[.07, .09, .5, 0], [.62, .06, .4, 2], [.66, .55, .5, 1], [.12, .58, .45, 0], [.94, .6, .4, 2], [.42, .52, .35, 0]];
  const sparks = [0, 1, 2].map(sparkle);
  const stars = STARS_D.map((_, i) => add(cutMesh(sparks[i % 3], gTex)));
  const moon = add(cutMesh(crescent(), gTex));
  // cloud banks on the horizon, behind the earth
  const CLOUDS_D: [number, number, number][] = [[.07, .74, 1.15], [.95, .66, .9], [.8, .78, .7]];
  const CLOUDS_M: [number, number, number][] = [[.1, .7, .6], [.92, .66, .55]];
  const clouds = [cloud(3), cloud(8), cloud(13)].map((c) => add(cutMesh(c, gTex)));

  // rocket path + rocket
  const dashMat = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: hex(c), transparent: true, opacity: o, depthTest: false, depthWrite: false });
  const trailMat = dashMat('#9a86c9', 0.75);
  const trail = add(new THREE.Mesh(new THREE.BufferGeometry(), trailMat));
  trail.frustumCulled = false;
  const ship = add(cutMesh(rocket(), gTex));

  // orbit ring for the moons
  const orbitMat = dashMat('#9a86c9', 0.55);
  const orbit = add(new THREE.Mesh(new THREE.BufferGeometry(), orbitMat));
  orbit.frustumCulled = false;

  // earth: halo rings, sea, land, all in one shader
  const E = {
    uR: { value: 400 }, uRot: { value: 0 }, uHalf: { value: new THREE.Vector2(1, 1) }, uK: { value: 1 },
    uGrain: { value: gTex },
    cR2: { value: raw('#e4d7f5') }, cR1: { value: raw('#f9d6c4') }, cSea: { value: raw('#9fc6ec') },
    cLand: { value: raw('#a5dbbd') }, cHigh: { value: raw('#f6d98c') }, cSh: { value: raw('#3a2a68') },
  };
  const earth = add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true, uniforms: E,
    vertexShader: 'uniform vec2 uHalf; varying vec2 vP; void main(){ vP = position.xy * uHalf; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `
      uniform float uR, uRot, uK; uniform vec3 cR2, cR1, cSea, cLand, cHigh, cSh; varying vec2 vP;
      ${GRAIN_GLSL} ${NOISE_GLSL}
      // rough cut circle, edge fixed to the paper
      float circ(vec2 p, float r, float seed){
        vec2 d = normalize(rot2(p, -uRot) + 1e-4);
        float e = (vn(d * 6. + seed) - .5) * 5. * uK + (vn(d * 38. + seed) - .5) * 1.6;
        return length(p) - r - e;
      }
      float land(vec2 q){
        vec2 u = q / uR;
        float f = fbm(u * 2.3 + vec2(3.1, 7.7));
        f += .28 * exp(-dot(u - vec2(-.28, .96), u - vec2(-.28, .96)) / .03); // under the tree
        f += .22 * exp(-dot(u - vec2(.17, .98), u - vec2(.17, .98)) / .02);  // under the figure
        return f;
      }
      vec4 acc;
      void over(vec3 c, float a){ acc = vec4(c * a, a) + acc * (1. - a); }
      float fill(float d){ return clamp(.5 - d / max(fwidth(d), 1e-3), 0., 1.); }
      float shade(float d, float soft){ return 1. - smoothstep(-soft, soft, d); }
      void main(){
        acc = vec4(0.);
        vec2 p = vP, off = vec2(4., -6.) * uK; float soft = 7. * uK;
        float d2 = circ(p, uR * 1.075, 1.7), d1 = circ(p, uR * 1.035, 5.3), d0 = circ(p, uR, 9.1);
        over(cSh, shade(circ(p - off * 1.2, uR * 1.075, 1.7), soft) * .16); over(cR2, fill(d2));
        over(cSh, shade(circ(p - off, uR * 1.035, 5.3), soft) * .2); over(cR1, fill(d1));
        over(cSh, shade(circ(p - off, uR, 9.1), soft) * .24);
        float a0 = fill(d0);
        if (a0 > 0.) {
          vec3 c = cSea;
          vec2 q = rot2(p, -uRot), qo = rot2(p - off * .7, -uRot);
          float f = land(q), fo = land(qo), w = fwidth(f);
          float t1 = .56, t2 = .7;
          c = mix(c, cSh, (smoothstep(t1 - .05, t1 + .01, fo)) * .2);
          float l1 = smoothstep(t1 - w, t1 + w, f);
          c = mix(c, cLand, l1);
          c = mix(c, cSh * .9 + cLand * .1, smoothstep(t2 - .05, t2 + .01, fo) * .2 * l1);
          c = mix(c, cHigh, smoothstep(t2 - w, t2 + w, f));
          over(c, a0);
        }
        // cut edges catch light, top-left
        vec2 n = normalize(p + 1e-4);
        float lit = clamp(dot(n, vec2(-.6, .8)), 0., 1.);
        over(vec3(1.), lit * .45 * fill(d0) * (1. - smoothstep(0., 1.6, -d0)));
        over(vec3(1.), lit * .4 * fill(d1) * (1. - smoothstep(0., 1.6, -d1)) * (1. - fill(d0)));
        acc.rgb *= .9 + .2 * grain(rot2(p, -uRot));
        gl_FragColor = acc;
      }`,
  })));
  earth.frustumCulled = false;

  // on the earth: tree (rides), figure + tube (stay facing the sky)
  const treeM = add(cutMesh(tree(), gTex));
  const figCut = figure();
  const tubeM = add(cutMesh(tube(), gTex));
  const figM = add(cutMesh(figCut, gTex));
  const apexDx = APEX[0] - figCut.ax, apexDy = APEX[1] - figCut.ay;

  // work moons
  const moons = moonCuts.map((p) => add(cutMesh({ piece: p, ax: p.w / 2, ay: p.h / 2 }, gTex)));

  // layout, set on resize
  let W = 1, H = 1, mobile = false, readX = 0, mD = 120;
  const L = {
    hero: { x: 0, y: 0, r: 1, fig: 10 }, feed: { x: 0, y: 0, r: 1, fig: 52 }, contact: { x: 0, y: 0, r: 1, fig: 10 },
    P: { x: 0, y: 0 }, Ro: 1, phiP: 0, path: [] as [number, number][],
  };
  const bez = (p0: number[], p1: number[], p2: number[], p3: number[], t: number): [number, number] => {
    const u = 1 - t;
    return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
  };
  let pathPts: number[][] = [];

  function resize(w: number, h: number, dpr: number, isMobile: boolean, colLeft: number) {
    W = w; H = h; mobile = isMobile; readX = colLeft;
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    cam.left = 0; cam.right = W; cam.top = 0; cam.bottom = -H; cam.updateProjectionMatrix();
    back.scale.set(W, H, 1); back.position.set(W / 2, -H / 2, -5);
    (back.material as THREE.ShaderMaterial).uniforms.uDpr.value = dpr;
    if (!mobile) {
      const rh = Math.max(0.6 * W, 0.9 * H);
      L.hero = { x: 0.5 * W, y: 0.65 * H + rh, r: rh, fig: 12 };
      const rf = Math.min(0.27 * W, 0.46 * H);
      L.feed = { x: -0.05 * W, y: 0.54 * H, r: rf, fig: 52 };
      L.contact = { x: 0.5 * W, y: 0.8 * H + rh, r: rh, fig: 12 };
      mD = Math.max(96, Math.min(140, 0.095 * W));
      L.P = { x: readX - mD / 2 - 44, y: 0.42 * H };
      pathPts = [[0.86 * W, 0.8 * H], [0.6 * W, 0.42 * H], [0.6 * W, 0.12 * H], [0.79 * W, 0.12 * H]];
    } else {
      const rh = 1.05 * W;
      L.hero = { x: 0.5 * W, y: 0.68 * H + rh, r: rh, fig: 12 };
      L.feed = { x: 0.5 * W, y: H + 0.95 * W - 30, r: 0.95 * W, fig: 12 }; // a thin turning horizon
      L.contact = { x: 0.5 * W, y: 0.84 * H + rh, r: rh, fig: 12 };
      mD = 64;
      L.P = { x: W * 0.8, y: H * 0.4 };
      pathPts = [[0.7 * W, 0.8 * H], [1.0 * W, 0.6 * H], [0.98 * W, 0.4 * H], [0.9 * W, 0.3 * H]];
    }
    L.Ro = Math.hypot(L.P.x - L.feed.x, L.P.y - L.feed.y);
    L.phiP = Math.atan2(L.P.y - L.feed.y, L.P.x - L.feed.x);
    // trail, in world coords
    L.path = Array.from({ length: 61 }, (_, i) => bez(pathPts[0], pathPts[1], pathPts[2], pathPts[3], i / 60));
    trail.geometry.dispose();
    trail.geometry = dashes(L.path.map(([x, y]) => [x, -y]), mobile ? 5 : 7, mobile ? 5 : 7, mobile ? 1.6 : 2.2);
    orbit.geometry.dispose();
    const ring: [number, number][] = Array.from({ length: 241 }, (_, i) => { const a = (i / 240) * Math.PI * 2; return [Math.cos(a) * L.Ro, Math.sin(a) * L.Ro]; });
    orbit.geometry = dashes(ring, 6, 8, 2);
  }

  const op = (m: THREE.Mesh, o: number) => { (m.material as THREE.ShaderMaterial).uniforms.uOp.value = o; m.visible = o > 0.002; };
  let tubeA = 0.8;
  const out = { aimX: 0, aimY: 0 };

  function frame(f: Frame, dt: number) {
    const { a, c, rot, px, py, t } = f;
    cam.position.y = -f.lift; back.position.y = -H / 2 - f.lift;
    sky.top.copy(SKY.hero[0]).lerp(SKY.feed[0], a).lerp(SKY.contact[0], c);
    sky.bot.copy(SKY.hero[1]).lerp(SKY.feed[1], a).lerp(SKY.contact[1], c);
    const par = 1 - a * 0.6 * (1 - c);
    const pxo = (d: number) => px * d * par, pyo = (d: number) => py * d * par;

    // stars, crescent
    const SP = mobile ? STARS_M : STARS_D;
    stars.forEach((m, i) => {
      const s = SP[i]; if (!s) { m.visible = false; return; }
      const fade = 1 - a * (1 - c) * (s[0] > 0.4 && !mobile ? 1 : 0.85);
      m.position.set(s[0] * W + pxo(5), -(s[1] * H) + pyo(4), 0);
      m.scale.setScalar(s[2] * (mobile ? 0.8 : 1) * (1 + 0.12 * Math.sin(t * 0.9 + i * 1.7)));
      m.rotation.z = 0.1 * Math.sin(t * 0.3 + i);
      op(m, fade);
    });
    const mk = mobile ? 0.5 : Math.max(0.8, Math.min(1.2, W / 1300));
    const mx = mobile ? 0.83 * W : 0.88 * W, my = mobile ? 0.13 * H : 0.2 * H;
    moon.position.set(mx + pxo(9), -(my - a * (1 - c) * 0.35 * H) + pyo(6), 0);
    moon.scale.setScalar(mk);
    op(moon, 1 - a * (1 - c) * (mobile ? 1 : 0.4));

    const CL = mobile ? CLOUDS_M : CLOUDS_D;
    clouds.forEach((m, i) => {
      const cl = CL[i]; if (!cl) { m.visible = false; return; }
      const lift = (a * (1 - c)) * 0.25 * H;
      m.position.set(cl[0] * W + pxo(10) + Math.sin(t * 0.05 + i * 2) * 8, -(cl[1] * H + lift) + pyo(6), 0);
      m.scale.setScalar(cl[2] * (mobile ? 1 : Math.max(0.9, W / 1400)));
      op(m, 1 - a * (1 - c));
    });

    // rocket on its trail
    trail.position.set(pxo(12), pyo(8), 0);
    trailMat.opacity = 0.75 * f.rocketOn;
    trail.visible = f.rocketOn > 0.01;
    const rt = Math.min(1, Math.max(0, f.rocketT));
    const i0 = Math.min(59, Math.floor(rt * 60)), u = rt * 60 - i0;
    const pa = L.path[i0], pb = L.path[i0 + 1];
    trail.geometry.setDrawRange(0, (trail.geometry.userData.at as number[])[i0] ?? 0); // only the path flown
    const rx = mix(pa[0], pb[0], u), ry = mix(pa[1], pb[1], u) + Math.sin(t * 1.3) * 2.5;
    ship.position.set(rx + pxo(12), -ry + pyo(8), 0);
    ship.rotation.z = Math.atan2(-(pb[1] - pa[1]), pb[0] - pa[0]) + Math.sin(t * 1.1) * 0.04;
    ship.scale.setScalar(mobile ? 0.55 : 0.95);
    op(ship, f.rocketOn);

    // earth state
    const e = {
      x: mix(mix(L.hero.x, L.feed.x, a), L.contact.x, c), y: mix(mix(L.hero.y, L.feed.y, a), L.contact.y, c),
      r: mix(mix(L.hero.r, L.feed.r, a), L.contact.r, c), fig: mix(mix(L.hero.fig, L.feed.fig, a), L.contact.fig, c) * D2R,
    };
    const ex = e.x + pxo(16), ey = e.y - pyo(10); // screen
    const half = e.r * 1.1 + 24;
    earth.position.set(ex, -ey, 0); earth.scale.set(half, half, 1);
    E.uHalf.value.set(half, half); E.uR.value = e.r; E.uRot.value = -rot;
    const kRef = mobile ? 1.05 * W : Math.max(0.6 * W, 0.9 * H);
    const k = Math.pow(e.r / kRef, 0.6) * (mobile ? 0.62 : Math.max(0.85, Math.min(1.15, W / 1400)));
    E.uK.value = Math.max(0.6, k);

    const onEarth = (m: THREE.Object3D, alpha: number, extra: number) => {
      const sink = 3 * k;
      const sx = ex + Math.sin(alpha) * (e.r - sink) + pxo(extra), sy = ey - Math.cos(alpha) * (e.r - sink) + pyo(extra);
      m.position.set(sx, -sy, 0); m.rotation.z = -alpha; m.scale.setScalar(k);
      return [sx, sy];
    };
    onEarth(treeM, -16 * D2R + rot, 2);
    const [fx, fy] = onEarth(figM, e.fig, 3);
    const onPh = mobile ? 1 - a * (1 - c) : 1; // phone feed: only the horizon stays
    op(treeM, onPh); op(figM, onPh); op(tubeM, onPh);
    // tube pivot: figure-local offset, rotated with the figure
    const ux = Math.sin(e.fig), uy = -Math.cos(e.fig), rx2 = Math.cos(e.fig), ry2 = Math.sin(e.fig);
    const pvx = fx + rx2 * apexDx * k - ux * apexDy * k, pvy = fy + ry2 * apexDx * k - uy * apexDy * k;
    tubeM.position.set(pvx, -pvy, 0); tubeM.scale.setScalar(k);

    // moons
    let best = -1, bestD = 1e9;
    const mScale = mD / (2 * MR);
    moons.forEach((m, i) => {
      let x: number, y: number, s = mScale, o = a * (1 - c), spin: number;
      if (!mobile) {
        const dy = (f.moonY[i] ?? 1e5) - L.P.y;
        const phi = L.phiP + dy / L.Ro;
        x = e.x + Math.cos(phi) * L.Ro + pxo(20); y = e.y + Math.sin(phi) * L.Ro + pyo(12);
        const near = 1 - ss(0, 0.75, Math.abs(dy) / H);
        s *= 0.72 + 0.28 * near;
        o *= ss(1.6, 1.0, Math.abs(phi - L.phiP));
        spin = (phi - L.phiP) * 0.9;
      } else {
        const sl = f.slots[i] ?? { x: -999, y: -999 };
        const dy = sl.y - H * 0.45;
        x = sl.x + (dy / H) * 26; y = sl.y; spin = (dy / H) * 0.9;
      }
      m.position.set(x, -y, 0); m.scale.setScalar(s); m.rotation.z = spin;
      op(m, o);
      const d = Math.hypot(x - L.P.x, y - L.P.y);
      if (o > 0.3 && d < bestD && y > 0 && y < H) { bestD = d; best = i; }
      if (best === i) { out.aimX = x; out.aimY = y; }
    });
    orbit.position.set(e.x + pxo(20), -(e.y + pyo(12)), 0);
    orbitMat.opacity = 0.5 * a * (1 - c); orbit.visible = !mobile && orbitMat.opacity > 0.01;

    // telescope: pointer in the hero, the rocket by default, the nearest moon in the feed
    let tx = f.aim ? f.aim.x : rx, ty = f.aim ? f.aim.y : ry;
    const w = a * (1 - c);
    if (best >= 0 && w > 0) { tx = mix(tx, out.aimX, ss(0.3, 0.9, w)); ty = mix(ty, out.aimY, ss(0.3, 0.9, w)); }
    const dx = tx - pvx, dy = ty - pvy;
    const lx = dx * rx2 + dy * ry2, ly = dx * ux + dy * uy;
    const want = Math.min(1.45, Math.max(-0.35, Math.atan2(ly, lx)));
    tubeA += (want - tubeA) * (dt > 0 ? 1 - Math.exp(-dt * 5) : 1);
    tubeM.rotation.z = -e.fig + tubeA;
  }

  return {
    resize, frame,
    render: () => renderer.render(scene, cam),
    dispose: () => renderer.dispose(),
  };
}
export type Scene = ReturnType<typeof createScene>;
