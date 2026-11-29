// polaris: sky, stars, aurora curtains, a thin dark horizon. one renderer. sky rides a group centred on the camera
import * as THREE from 'three';

const NOISE = /* glsl */ `
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); float u = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), u); }
vec4 perm(vec4 x){ return mod(((x * 34.0) + 1.0) * x, 289.0); }
// 3d value-gradient noise (simplex, ashima, MIT)
vec3 mod289(vec3 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0); const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy)); vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz); vec3 l = 1.0 - g; vec3 i1 = min(g.xyz, l.zxy); vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx; vec3 x2 = x0 - i2 + C.yyy; vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = perm(perm(perm(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857; vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z); vec4 x_ = floor(j * ns.z); vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy; vec4 y = y_ * ns.x + ns.yyyy; vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy); vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0; vec4 s1 = floor(b1) * 2.0 + 1.0; vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy; vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x); vec3 p1 = vec3(a0.zw, h.y); vec3 p2 = vec3(a1.xy, h.z); vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0); m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

export interface Palette { low: THREE.Color; high: THREE.Color; warm: number }

const D2R = Math.PI / 180;

export function createScene(canvas: HTMLCanvasElement, mobile: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x070a18, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const FOV = 36;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.005, 400);
  camera.rotation.order = 'YXZ';
  const sky = new THREE.Group(); // follows camera base position
  scene.add(sky);

  const uni = {
    uTime: { value: 0 },
    uLow: { value: new THREE.Color('#a6f2d4') },
    uHigh: { value: new THREE.Color('#c7b5ff') },
    uWarm: { value: 0.25 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uCalm: { value: 0 }, // 0 none, 1 calm the text side
    uCalmX: { value: 0.5 }, // screen x where the calm side ends
    uDim: { value: 1 },
    uDpr: { value: 1 },
    uHz: { value: 0 }, // sin of horizon elevation seen from camera
    uGain: { value: 1 },
    uStreak: { value: new THREE.Color(1, 0.3, 0.4) },
    uStreakAt: { value: 0 }, // 0 base, 1 crown, 2 body
    uStreakAmt: { value: 0 },
    uBox: { value: new THREE.Vector4(0, 0, 1, 1) }, // name box: centre, half size (device px, GL y)
    uBoxAmt: { value: 0 },
    uRib: { value: new THREE.Vector4(0, 0, 1, 1) }, // name plane in camera space: centre x, y, width, height
    uWeave: { value: 0 }, // ribbon fade in
    uTop: { value: new THREE.Vector2(74, 150) }, // top bar fade, CSS px (matches main mask)
  };

  // sky dome: ink zenith, faint airglow at the horizon tinted by the aurora
  const skyMat = new THREE.ShaderMaterial({
    uniforms: uni, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLow; uniform vec3 uHigh; uniform float uHz; uniform float uTime; uniform float uDim;
      varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vDir);
        float e = d.y - uHz;
        vec3 zen = vec3(0.022, 0.027, 0.072);
        vec3 hor = vec3(0.055, 0.058, 0.13);
        vec3 c = mix(hor, zen, smoothstep(0.0, 0.75, e));
        c += uLow * 0.035 * exp(-max(e, 0.0) * 9.0) * uDim;
        // milky band, faint
        vec3 bandN = normalize(vec3(0.42, 0.55, 0.72));
        float b = exp(-pow(dot(d, bandN) * 5.0, 2.0));
        c += vec3(0.05, 0.05, 0.08) * b * 0.5;
        c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0 * 2.0;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), skyMat);
  skyDome.renderOrder = -10;
  sky.add(skyDome);

  // stars: varied size and brightness, a band, a few with spikes
  {
    const N = mobile ? 4200 : 7600;
    const pos = new Float32Array(N * 3), size = new Float32Array(N), col = new Float32Array(N * 3), ph = new Float32Array(N);
    const bandN = new THREE.Vector3(0.42, 0.55, 0.72).normalize();
    const tints = [[0.88, 0.91, 1], [0.88, 0.91, 1], [0.88, 0.91, 1], [1, 0.9, 0.8], [0.86, 0.82, 1], [0.8, 1, 0.92]];
    const v = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      // 45% in the band
      for (let k = 0; k < 20; k++) {
        v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
        if (v.lengthSq() > 1 || v.lengthSq() < 1e-4) continue;
        v.normalize();
        if (v.y < -0.35) continue;
        if (i % 20 < 9 && Math.abs(v.dot(bandN)) > 0.12 * Math.random() + 0.02) continue;
        break;
      }
      v.multiplyScalar(260);
      pos.set([v.x, v.y, v.z], i * 3);
      const r = Math.random();
      const m = Math.pow(r, 5.5); // most faint
      const bright = r > 0.9965;
      size[i] = bright ? 22 : 1.1 + m * 3.4;
      const t = tints[(Math.random() * tints.length) | 0];
      const lum = bright ? 1 : 0.28 + m * 0.75 + Math.random() * 0.12;
      col.set([t[0] * lum, t[1] * lum, t[2] * lum], i * 3);
      ph[i] = Math.random() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform float uDpr; uniform float uTime;
        attribute float aSize; attribute vec3 aCol; attribute float aPh;
        varying vec3 vCol; varying float vSize;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = aSize > 10.0 ? 1.0 : 0.82 + 0.18 * sin(uTime * (0.6 + fract(aPh) * 1.6) + aPh);
          vCol = aCol * tw;
          vSize = aSize * uDpr;
          gl_PointSize = vSize;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vCol; varying float vSize;
        void main(){
          vec2 p = (gl_PointCoord - 0.5) * vSize; // px from centre
          float r = length(p);
          float a;
          if (vSize > 20.0) {
            // bright: crisp core, short spikes, faint halo
            float core = 1.0 - smoothstep(1.1, 2.2, r);
            float sp = max(1.0 - smoothstep(0.0, 0.9, abs(p.x)), 1.0 - smoothstep(0.0, 0.9, abs(p.y))) * (1.0 - smoothstep(0.0, vSize * 0.5, r));
            float halo = exp(-r * r / 18.0) * 0.35;
            a = core + sp * 0.55 + halo;
          } else {
            float rad = vSize * 0.32;
            a = 1.0 - smoothstep(rad - 0.5, rad + 0.6, r);
          }
          if (a < 0.003) discard;
          gl_FragColor = vec4(vCol * a, 1.0);
        }`,
    });
    const pts = new THREE.Points(g, mat);
    pts.renderOrder = -5;
    pts.frustumCulled = false;
    sky.add(pts);
  }

  // aurora: tall ribbons shaded per pixel. lumen look: soft wandering base, curtains fade down into open sky
  const VERT = /* glsl */ `
      uniform float uTime;
      attribute vec3 aR; // u (arc length), v (0 base, 1 top), s (0..1 along)
      attribute vec4 aK; // seed, intensity, path normal xz
      varying vec3 vR; varying vec2 vK;
      void main(){
        vR = aR; vK = aK.xy;
        vec3 p = position;
        float w = sin(aR.x * 0.06 + uTime * 0.05 + aK.x) * 1.6 + sin(aR.x * 0.19 - uTime * 0.07 + aK.x * 3.0) * 0.5;
        p.xz += aK.zw * w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`;
  const FRAG = /* glsl */ `
      uniform float uTime; uniform vec3 uLow; uniform vec3 uHigh; uniform float uWarm;
      uniform vec2 uRes; uniform float uCalm; uniform float uCalmX; uniform float uDim; uniform float uGain;
      uniform vec3 uStreak; uniform float uStreakAt; uniform float uStreakAmt; uniform vec4 uBox; uniform float uBoxAmt;
      varying vec3 vR; varying vec2 vK;
      ${NOISE}
      void main(){
        float u = vR.x, v = vR.y, s = vR.z, t = uTime;
        float sd = vK.x;
        float r0 = n1(u * 0.55 + t * 0.035 + sd * 7.0);
        float r1 = n1(u * 3.1 - t * 0.09 + sd * 3.0);
        float r2 = n1(u * 9.0 + t * 0.14 + sd);
        float r3 = n1(u * 27.0 - t * 0.07 + sd * 5.0);
        // per-ray lower tip: height changes along x at ray scale, crisp, then a short fade below
        // two lower edges: soft for the faint haze, crisp per ray group (brighter groups reach lower)
        float eS = 0.015 + 0.03 * n1(u * 0.09 + t * 0.03 + sd);
        float edge = eS + 0.045 * n1(u * 1.3 - t * 0.05 + sd * 4.0) + 0.035 * (1.0 - r1) + 0.012 * n1(u * 6.0 + t * 0.1 + sd * 2.0);
        float fw = max(fwidth(v), 1e-4);
        float above = smoothstep(edge - fw * 2.0, edge + fw * 2.5, v);
        float aS = smoothstep(eS - 0.03, eS + 0.09, v);
        float dv = max(v - edge, 0.0), db = max(edge - v, 0.0), dS = max(v - eS, 0.0);
        float g0 = smoothstep(0.2, 0.9, r0) * (0.3 + 0.7 * r2 * r2) * (0.6 + 0.4 * r3);
        float rays = g0 * 0.88 * r1 * r1, haze = g0 * 0.12;
        float top = 0.18 + 0.7 * n1(u * 4.0 + sd * 11.0 - t * 0.04) * (0.5 + 0.5 * r0);
        float tall = 1.0 - smoothstep(top * 0.4, top, dv);
        float lit = 0.2 + 0.8 * smoothstep(0.1, 0.8, r0);
        float line = exp(-dv * 28.0) * lit * r1 * r1; // bright tip only where a ray is
        float skirt = exp(-db * 9.0) * smoothstep(-0.3, -0.12, v) * rays; // each ray fades down on its own
        float body = rays * (exp(-dv * 4.5) * 1.1 + exp(-dv * 1.6) * 0.4 * tall);
        float mist = haze * (exp(-dS * 4.5) * 1.1 + exp(-dS * 1.6) * 0.4 * tall);
        float ends = smoothstep(0.0, 0.12, s) * smoothstep(1.0, 0.8, s);
        float gap = 0.15 + 0.85 * smoothstep(0.2, 0.6, n1(u * 0.03 + sd * 13.0 + t * 0.008)); // segments
        float I = (above * (line * 0.8 + body * 1.4) + aS * mist * 1.4 + (1.0 - above) * skirt * 0.6) * ends * gap * vK.y;
        vec3 c = mix(uLow, uHigh, smoothstep(0.0, 0.14, dv) * 0.85 + (1.0 - above) * 0.3);
        vec3 rose = vec3(1.0, 0.74, 0.74);
        float wn = smoothstep(0.35, 0.8, n1(u * 0.09 + sd * 5.0 + t * 0.01));
        c = mix(c, rose, min(1.0, uWarm * 1.3 * (0.4 + 0.6 * wn)) * smoothstep(top * 0.2, top * 0.75, dv));
        c = mix(c, vec3(0.93, 0.92, 1.0), 0.12);
        c = mix(c, vec3(1.0), clamp(exp(-dv * 50.0) * above * 0.22, 0.0, 0.3));
        // tone streaks: single thin rays, base fringe | crown | full body
        if (uStreakAmt > 0.001) {
          float cu = u * 0.8 + sd * 7.0, cf = fract(cu);
          float sel = (1.0 - smoothstep(uStreakAmt - 0.08, uStreakAmt, h1(floor(cu) * 3.7 + sd * 11.0))) * smoothstep(0.0, 0.2, cf) * smoothstep(1.0, 0.8, cf);
          float thin = smoothstep(0.5, 0.85, r2) * smoothstep(0.2, 0.6, r1);
          float at;
          if (uStreakAt < 0.5) at = exp(-dv * 40.0) * above * 0.5 + exp(-db * 30.0) * (1.0 - above); // short fringe under the lit tip
          else if (uStreakAt < 1.5) at = smoothstep(top * 0.3, top * 0.75, dv) * (1.0 - smoothstep(top * 0.95, top * 1.5, dv));
          else at = (1.0 - smoothstep(top * 0.7, top * 1.3, dv)) * max(above, exp(-db * 30.0));
          float sk = sel * thin * at * ends * gap;
          c = mix(c, uStreak, clamp(sk * 1.6, 0.0, 1.0));
          I += sk * (uStreakAt < 0.5 ? 1.5 : uStreakAt < 1.5 ? 0.45 : 0.4) * vK.y;
        }
        float cx = abs(gl_FragCoord.x / uRes.x - 0.5); // calm the centre column
        float calm = mix(1.0, 0.16 + 0.84 * smoothstep(uCalmX - 0.04, uCalmX + 0.16, cx), uCalm);
        vec2 q = max(abs(gl_FragCoord.xy - uBox.xy) - uBox.zw, 0.0); // and the name box: the ribbon is the one object there
        calm *= 1.0 - 0.6 * uBoxAmt * exp(-dot(q, q) / (uBox.w * uBox.w * 1.5));
        vec3 o = c * I * 1.5 * calm * uDim * uGain;
        gl_FragColor = vec4(1.0 - exp(-o), 1.0);
      }`;
  const auroraMat = new THREE.ShaderMaterial({ uniforms: uni, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  // body band: same curtains, own gain + calm, drifts with scroll
  const bodyU = { ...uni, uGain: { value: 0 }, uCalm: { value: 1 } };
  const bodyMat = new THREE.ShaderMaterial({ uniforms: bodyU, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

  // ribbon from a path: at(s) -> [x, z, base y, height]; lo = share of height below the base
  function ribbon(at: (s: number) => number[], seed: number, inten: number, mat: THREE.Material, lo = 0.3) {
    const N = mobile ? 360 : 480;
    const p = new Float32Array((N + 1) * 6), r = new Float32Array((N + 1) * 6), k = new Float32Array((N + 1) * 8);
    const idx: number[] = [];
    let arc = 0, px = 0, pz = 0;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const [x, z, yb, ht] = at(s);
      const [xa, za] = at(Math.max(0, s - 1e-3)), [xb, zb] = at(Math.min(1, s + 1e-3));
      const L = Math.hypot(xb - xa, zb - za) || 1, nx = -(zb - za) / L, nz = (xb - xa) / L;
      if (i) arc += Math.hypot(x - px, z - pz);
      px = x; pz = z;
      p.set([x, yb - ht * lo, z, x, yb + ht, z], i * 6);
      r.set([arc, -lo, s, arc, 1, s], i * 6);
      k.set([seed, inten, nx, nz, seed, inten, nx, nz], i * 8);
      if (i < N) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aR', new THREE.BufferAttribute(r, 3));
    g.setAttribute('aK', new THREE.BufferAttribute(k, 4));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false; m.renderOrder = -2;
    return m;
  }

  // hero curtains fold in depth; bases rise and dip above the horizon
  // [x0, z0, x1, z1, base lift, curtain height, fold amp, seed, intensity]
  const ribbons: number[][] = [
    [60, -78, -200, -190, 4, 92, 30, 0.3, 1.2],
    [-150, -90, 130, -250, 12, 62, 40, 1.9, 0.5],
  ];
  const auroraGroup = new THREE.Group(), bodyGroup = new THREE.Group();
  sky.add(auroraGroup, bodyGroup);
  function buildAurora(hz: number) {
    for (const g of [auroraGroup, bodyGroup]) { g.children.forEach((m) => (m as THREE.Mesh).geometry.dispose()); g.clear(); }
    for (const [x0, z0, x1, z1, hb, ht, amp, seed, inten] of ribbons) {
      const L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
      auroraGroup.add(ribbon((s) => {
        const f = (Math.sin(s * 9.0 + seed) * 0.65 + Math.sin(s * 23.0 + seed * 2) * 0.35) * amp * (0.55 + 0.45 * Math.sin(s * 3.1 + seed * 5));
        const x = x0 + (x1 - x0) * s + nx * f, z = z0 + (z1 - z0) * s + nz * f;
        const hs = hb * (1 + 0.4 * Math.sin(s * 6.3 + seed * 2) + 0.22 * Math.sin(s * 15 + seed));
        return [x, z, Math.hypot(x, z) * Math.tan(hz) + hs, ht];
      }, seed, inten, auroraMat));
    }
    // body: one long arc around the camera, base ~0.3 rad above the horizon (lower third once tilted)
    for (const [e0, sd, inten, R] of [[0.3, 4.3, 1, 170], [0.5, 6.1, 0.45, 230]]) {
      bodyGroup.add(ribbon((s) => {
        const az = (s - 0.5) * 3.8;
        const r = R + (Math.sin(s * 11 + sd) * 0.6 + Math.sin(s * 27 + sd * 2) * 0.4) * 34;
        const e = hz + e0 + 0.07 * Math.sin(s * 7 + sd) + 0.03 * Math.sin(s * 19 + sd * 3);
        return [r * Math.sin(az), -r * Math.cos(az), r * Math.tan(e), r * 0.42];
      }, sd, inten, bodyMat));
    }
  }

  // name plane: HTML type drawn to a texture at depth D in camera space; ribbons weave through it (from lumen)
  const D = 14;
  scene.add(camera);
  const mkTex = (cv: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };
  const nameUni = {
    uTex: { value: mkTex(document.createElement('canvas')) },
    uCol: { value: new THREE.Vector3(1, 1, 1) },
    uL0: { value: new THREE.Vector4(0, 1, 1, 0) }, // line box top, bottom (uv from top), reveal 0..1, shift
    uL1: { value: new THREE.Vector4(2, 2, 1, 0) },
    uRes: uni.uRes, uDpr: uni.uDpr, uTop: uni.uTop,
  };
  const nameVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const nameFrag = (depth: boolean) => /* glsl */ `
    uniform sampler2D uTex; uniform vec3 uCol; uniform vec4 uL0; uniform vec4 uL1;
    uniform vec2 uRes; uniform float uDpr; uniform vec2 uTop;
    varying vec2 vUv;
    float lineA(vec4 L, float ty){
      if (ty < L.x || ty > L.y) return 0.0;
      float sy = ty - (1.0 - L.z) * L.w; // line rises into its box
      if (sy < L.x) return 0.0;
      return texture2D(uTex, vec2(vUv.x, 1.0 - sy)).a;
    }
    void main(){
      float ty = 1.0 - vUv.y;
      float a = max(lineA(uL0, ty), lineA(uL1, ty));
      a *= smoothstep(uTop.x, uTop.y, (uRes.y - gl_FragCoord.y) / uDpr); // under the top bar
      ${depth ? 'if (a < 0.02) discard; gl_FragColor = vec4(0.0);' : 'gl_FragColor = vec4(uCol, a);'}
    }`;
  const nameGeo = new THREE.PlaneGeometry(1, 1);
  const nameColor = new THREE.Mesh(nameGeo, new THREE.ShaderMaterial({ uniforms: nameUni, vertexShader: nameVert, fragmentShader: nameFrag(false), transparent: true, depthWrite: false, depthTest: false }));
  const nameDepth = new THREE.Mesh(nameGeo, new THREE.ShaderMaterial({ uniforms: nameUni, vertexShader: nameVert, fragmentShader: nameFrag(true), colorWrite: false, depthWrite: true }));
  nameColor.renderOrder = 0; nameDepth.renderOrder = 0.5;
  const namePlane = new THREE.Group();
  namePlane.add(nameColor, nameDepth);
  namePlane.visible = false;
  camera.add(namePlane);

  // silk ribbons in camera space, a slow helix around the name; depth tested against the name plane
  const ribU = (seed: number, gain: number) => ({ ...uni, uSeed: { value: seed }, uAmp: { value: 2.4 }, uWid: { value: 0.13 }, uGain: { value: gain } });
  const ribbonMat = (u: ReturnType<typeof ribU>, behind = false) => new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    depthFunc: behind ? THREE.GreaterDepth : THREE.LessEqualDepth, // behind pass: only under letters, drawn before them so glyph AA covers it
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // premultiplied: glow + light veil
    vertexShader: /* glsl */ `
      uniform float uTime; uniform vec4 uRib; uniform float uSeed; uniform float uAmp; uniform float uWid;
      attribute vec2 aS; // s along 0..1, side -1..1
      varying vec2 vS; varying float vOn;
      void main(){
        float s = aS.x, t = uTime * (1.0 + uSeed * 0.1);
        float ph = s * 7.6 - t * 0.11 + uSeed * 2.1;
        float x = uRib.x + (s - 0.5) * uRib.z * 1.24;
        float y = uRib.y + uRib.w * (-0.07 + 0.17 * sin(s * 4.1 + t * 0.07 + uSeed * 3.0) + 0.06 * sin(s * 9.3 - t * 0.05));
        float z = -${D.toFixed(1)} + uAmp * sin(ph);
        float tw = s * 5.2 + t * 0.09 + uSeed * 1.7; // twist
        float hw = uRib.w * uWid * (0.85 + 0.2 * sin(s * 3.3 - t * 0.06 + uSeed));
        float pk = -z / ${D.toFixed(1)}; // screen path stays on the name; depth shows as size + occlusion
        vec3 p = vec3(x * pk, y * pk, z) + vec3(0.0, cos(tw), sin(tw)) * hw * aS.y;
        vS = aS; vOn = abs(cos(tw));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uLow; uniform vec3 uHigh; uniform float uDim; uniform float uGain;
      uniform vec3 uStreak; uniform float uStreakAmt; uniform float uSeed; uniform float uWeave;
      uniform vec2 uRes; uniform float uDpr; uniform vec2 uTop;
      varying vec2 vS; varying float vOn;
      void main(){
        float s = vS.x, d = abs(vS.y);
        float prof = smoothstep(1.0, 0.55, d) * (0.3 + 0.7 * exp(-d * d * 5.0)); // clean edge, bright centre
        prof *= 1.0 - 0.07 * (0.5 + 0.5 * sin(vS.y * 38.0)); // faint lengthwise striation
        float ends = smoothstep(0.0, 0.16, s) * smoothstep(1.0, 0.84, s);
        float edgeOn = 1.0 - vOn; // twist reads as brightness
        vec3 c = mix(uLow, uHigh, 0.5 + 0.5 * sin(s * 3.4 + uTime * 0.04 + uSeed * 2.0));
        c = mix(c, uStreak, step(0.001, uStreakAmt) * exp(-d * d * 40.0) * 0.7); // tone: thin accent core
        float g = uGain * uWeave * smoothstep(uTop.x, uTop.y, (uRes.y - gl_FragCoord.y) / uDpr);
        float I = prof * ends * (0.55 + 0.75 * edgeOn) * g;
        vec3 col = 1.0 - exp(-c * I * 1.7);
        float veil = 0.78 * exp(-d * d * 3.0) * smoothstep(1.0, 0.5, d) * ends * min(1.0, g * 1.25); // covers strokes at the centre, edges let them show
        gl_FragColor = vec4(col, clamp(max(veil, max(col.r, max(col.g, col.b)) * 0.5), 0.0, 0.8));
      }`,
  });
  const ribbonGeo = (N: number) => {
    const a = new Float32Array((N + 1) * 4), idx: number[] = [];
    for (let i = 0; i <= N; i++) { a.set([i / N, -1, i / N, 1], i * 4); if (i < N) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('aS', new THREE.BufferAttribute(a, 2));
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3));
    g.setIndex(idx);
    return g;
  };
  const ribUs = [ribU(0, 1.0), ribU(1.6, 0.6)];
  const ribGeos = [ribbonGeo(260), ribbonGeo(260)];
  const weaveMeshes = [
    new THREE.Mesh(ribGeos[0], ribbonMat(ribUs[0])), new THREE.Mesh(ribGeos[1], ribbonMat(ribUs[1])),
    new THREE.Mesh(ribGeos[0], ribbonMat(ribUs[0], true)), new THREE.Mesh(ribGeos[1], ribbonMat(ribUs[1], true)),
  ];
  weaveMeshes.forEach((m, i) => { m.frustumCulled = false; m.renderOrder = i < 2 ? 1 + i : -1; m.visible = false; camera.add(m); });
  let weaveOn = false;
  const showWeave = (on: boolean) => { namePlane.visible = on; weaveMeshes.forEach((m) => { m.visible = on; }); };

  // ground: near-black sliver, faint aurora fresnel, crisp limb line
  const earthMat = new THREE.ShaderMaterial({
    uniforms: { ...uni, uL: { value: new THREE.Vector3(0, 0.62, -1).normalize() } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vW;
      void main(){
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLow; uniform vec3 uHigh; uniform vec3 uL; uniform float uDim;
      varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        float ndv = max(dot(N, V), 0.0);
        vec3 c = vec3(0.012, 0.015, 0.036);
        float fr = pow(1.0 - ndv, 6.0);
        c += mix(uLow, uHigh, 0.3) * fr * 0.16;
        float px = ndv / max(fwidth(ndv), 1e-6);
        c += mix(uLow, vec3(1.0), 0.45) * (1.0 - smoothstep(0.5, 2.0, px)) * 0.55;
        gl_FragColor = vec4(c * mix(1.0, uDim, 0.4), 1.0);
      }`,
  });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, mobile ? 256 : 384, mobile ? 96 : 128), earthMat);
  scene.add(earth);

  // camera just above the north pole of a unit ground sphere: local up = world up, horizon dips a little
  const base = new THREE.Vector3();
  let W = 1, H = 1, pitch0 = 0, hzElev = 0;
  const tanH = Math.tan((FOV / 2) * D2R);
  function frame() {
    const aspect = W / H;
    const d = aspect < 0.8 ? 1.012 : 1.02;
    base.set(0, d, 0);
    hzElev = -Math.acos(1 / d);
    const want = aspect < 0.8 ? 0.885 : 0.87; // horizon at this share of height
    pitch0 = hzElev + Math.atan((want - 0.5) * 2 * tanH);
    uni.uHz.value = Math.sin(hzElev);
    sky.position.copy(base);
    buildAurora(hzElev);
  }

  const v = new THREE.Vector3();
  const project = (p: THREE.Vector3) => { v.copy(p).project(camera); return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, z: v.z }; };

  return {
    renderer,
    resize(w: number, h: number) {
      W = w; H = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      uni.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
      frame();
    },
    setDpr(d: number) { renderer.setPixelRatio(d); uni.uDpr.value = d; uni.uRes.value.set(renderer.domElement.width, renderer.domElement.height); },
    // tilt: radians above the hero pitch. px,py: smoothed pointer -1..1
    setView(tilt: number, px: number, py: number) {
      camera.position.copy(base);
      camera.rotation.set(pitch0 + tilt - py * 0.012, -px * 0.02, 0);
      camera.updateMatrixWorld();
    },
    setLook(p: Palette, calm: number, calmX: number, dim: number) {
      uni.uLow.value.copy(p.low); uni.uHigh.value.copy(p.high); uni.uWarm.value = p.warm;
      uni.uCalm.value = calm; uni.uCalmX.value = calmX; uni.uDim.value = dim;
    },
    // body band: gain 0..1, yaw drift (rad), calm over the column
    setBody(gain: number, yaw: number, calm: number) { bodyU.uGain.value = gain; bodyU.uCalm.value = calm; bodyGroup.rotation.y = yaw; },
    // tone streaks: at 0 base, 1 crown, 2 body
    setStreak(c: THREE.Color, at: number) { uni.uStreak.value.copy(c); uni.uStreakAt.value = at; },
    setStreakAmt(a: number) { uni.uStreakAmt.value = a; },
    // name type: glyph canvas (alpha), text colour (sRGB 0..1); narrow = phone breakpoint, read per call
    setName(cv: HTMLCanvasElement, col: [number, number, number], narrow: boolean) {
      // new texture per redraw: a size change breaks an in-place update
      nameUni.uTex.value.dispose(); nameUni.uTex.value = mkTex(cv);
      nameUni.uCol.value.set(...col);
      ribUs[0].uAmp.value = narrow ? 1.6 : 2.4; ribUs[0].uWid.value = narrow ? 0.09 : 0.13;
      ribUs[1].uAmp.value = narrow ? 1.3 : 2.0; ribUs[1].uWid.value = narrow ? 0.04 : 0.055;
      weaveOn = true; showWeave(true); uni.uBoxAmt.value = 1;
    },
    // lines: [top, bottom, reveal, shift] in uv from top; unused line: top > 1
    setLines(l0: number[], l1: number[]) { nameUni.uL0.value.set(l0[0], l0[1], l0[2], l0[3]); nameUni.uL1.value.set(l1[0], l1[1], l1[2], l1[3]); },
    // name rect on screen, CSS px; ribbons fade in with w; off-screen: hidden
    setTop(a: number, b: number) { uni.uTop.value.set(a, b); },
    placeName(x: number, y: number, w: number, h: number, weave: number) {
      if (!weaveOn) return;
      const vis = y + h > -40 && y < H;
      showWeave(vis); uni.uBoxAmt.value = vis ? 1 : 0;
      if (!vis) return;
      const sh = 2 * D * tanH, sw = sh * camera.aspect;
      namePlane.position.set(((x + w / 2) / W - 0.5) * sw, (0.5 - (y + h / 2) / H) * sh, -D);
      namePlane.scale.set((w / W) * sw, (h / H) * sh, 1);
      uni.uRib.value.set(namePlane.position.x, namePlane.position.y, namePlane.scale.x, namePlane.scale.y);
      uni.uWeave.value = weave;
      const k = renderer.getPixelRatio();
      uni.uBox.value.set((x + w / 2) * k, (H - y - h / 2) * k, (w / 2) * k, (h / 2) * k);
    },
    render(t: number) { uni.uTime.value = t; renderer.render(scene, camera); },
    project,
    // screen point -> fixed sky point (follows the sky as the camera moves)
    pick(x: number, y: number) {
      return new THREE.Vector3(x / W * 2 - 1, 1 - y / H * 2, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(200).add(camera.position);
    },
  };
}
export type AuroraScene = ReturnType<typeof createScene>;
