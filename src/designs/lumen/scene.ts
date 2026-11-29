// sky, stars, aurora curtains, thin horizon sliver. one renderer, camera at origin
import * as THREE from 'three';

const NOISE = /* glsl */ `
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); float u = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), u); }
`;
// horizon: a planet limb, highest at az 0, falls off to the sides
const HZ = /* glsl */ `
uniform float uK;
float hzE(vec3 d){ d = normalize(d); return d.y + uK * d.x * d.x; }
`;

export interface Look { low: THREE.Color; high: THREE.Color; warm: number; dim: number; calm: number }

export function createScene(canvas: HTMLCanvasElement, mobile: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x06081a, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const FOV = 38;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 400);
  camera.rotation.order = 'YXZ';
  const tanH = Math.tan((FOV / 2) * Math.PI / 180);

  const uni = {
    uTime: { value: 0 },
    uLow: { value: new THREE.Color('#a6f2d4') },
    uHigh: { value: new THREE.Color('#c7b5ff') },
    uWarm: { value: 0.3 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uCalm: { value: 0 }, // dims the left side (hero text)
    uDim: { value: 1 },
    uDpr: { value: 1 },
    uK: { value: 0.16 },
    uStreak: { value: new THREE.Color(1, 0.3, 0.4) },
    uStreakAt: { value: 0 },
    uStreakAmt: { value: 0 },
    uBox: { value: new THREE.Vector4(0, 0, 1, 1) }, // name box: centre, half size (device px, GL y)
    uBoxAmt: { value: 0 },
    uRib: { value: new THREE.Vector4(0, 0, 1, 1) }, // name plane in camera space: centre x, y, width, height
  };

  // sky dome: ink zenith, airglow at the horizon, dark ground below a crisp lit limb
  const skyMat = new THREE.ShaderMaterial({
    uniforms: uni, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLow; uniform vec3 uHigh; uniform float uTime; uniform float uDim;
      varying vec3 vDir;
      ${HZ}
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vDir);
        float e = hzE(d);
        float fw = max(fwidth(e), 1e-5);
        vec3 zen = vec3(0.020, 0.025, 0.066);
        vec3 hor = vec3(0.050, 0.054, 0.120);
        vec3 c = mix(hor, zen, smoothstep(0.0, 0.8, e));
        c += mix(uLow, uHigh, 0.3) * 0.07 * exp(-max(e, 0.0) * 9.0) * uDim;
        // ground: near black, faint lift toward the limb
        vec3 g = vec3(0.012, 0.014, 0.034) + mix(uLow, uHigh, 0.4) * 0.02 * exp(e * 30.0);
        float above = smoothstep(-fw, fw, e);
        c = mix(g, c, above);
        // limb: 1px line, brightest at the crest
        float px = abs(e) / fw;
        float rim = exp(-px * px * 0.5) * (0.35 + 0.65 * exp(-d.x * d.x * 6.0));
        c += mix(uLow, vec3(1.0), 0.35) * rim * 0.55 * uDim;
        c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0 * 2.0;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 32), skyMat);
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  // stars: mostly faint, a band, a few bright with spikes; cut at the horizon
  {
    const N = mobile ? 3600 : 6400;
    const pos = new Float32Array(N * 3), size = new Float32Array(N), col = new Float32Array(N * 3), ph = new Float32Array(N);
    const bandN = new THREE.Vector3(0.42, 0.55, 0.72).normalize();
    const tints = [[0.88, 0.91, 1], [0.88, 0.91, 1], [0.88, 0.91, 1], [1, 0.9, 0.84], [0.88, 0.84, 1], [0.84, 1, 0.94]];
    const v = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < 20; k++) {
        v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
        if (v.lengthSq() > 1 || v.lengthSq() < 1e-4) continue;
        v.normalize();
        if (v.y < -0.2) continue;
        if (i % 20 < 8 && Math.abs(v.dot(bandN)) > 0.12 * Math.random() + 0.02) continue;
        break;
      }
      v.multiplyScalar(260);
      pos.set([v.x, v.y, v.z], i * 3);
      const r = Math.random();
      const m = Math.pow(r, 5.5);
      const bright = r > 0.997;
      size[i] = bright ? 20 : 1.1 + m * 3.2;
      const t = tints[(Math.random() * tints.length) | 0];
      const lum = bright ? 0.95 : 0.26 + m * 0.72 + Math.random() * 0.12;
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
        ${HZ}
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = aSize > 10.0 ? 1.0 : 0.82 + 0.18 * sin(uTime * (0.6 + fract(aPh) * 1.6) + aPh);
          float up = smoothstep(0.004, 0.03, hzE(position));
          vCol = aCol * tw * up;
          vSize = aSize * uDpr;
          gl_PointSize = up > 0.0 ? vSize : 0.0;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vCol; varying float vSize;
        void main(){
          vec2 p = (gl_PointCoord - 0.5) * vSize;
          float r = length(p);
          float a;
          if (vSize > 18.0) {
            float core = 1.0 - smoothstep(1.0, 2.0, r);
            float sp = max(1.0 - smoothstep(0.0, 0.9, abs(p.x)), 1.0 - smoothstep(0.0, 0.9, abs(p.y))) * (1.0 - smoothstep(0.0, vSize * 0.5, r));
            a = core + sp * 0.5 + exp(-r * r / 18.0) * 0.3;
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
    scene.add(pts);
  }

  // aurora: tall ribbons shaded per pixel (rays, soft wandering base), cut at the horizon
  const farMat = new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aR; // arc length, v (0 base, 1 top), s (0..1 along)
      attribute vec4 aK; // seed, intensity, path normal xz
      varying vec3 vR; varying vec2 vK; varying vec3 vD;
      void main(){
        vR = aR; vK = aK.xy;
        vec3 p = position;
        float w = sin(aR.x * 0.06 + uTime * 0.05 + aK.x) * 1.6 + sin(aR.x * 0.19 - uTime * 0.07 + aK.x * 3.0) * 0.5;
        p.xz += aK.zw * w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vD = wp.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uLow; uniform vec3 uHigh; uniform float uWarm;
      uniform vec2 uRes; uniform float uCalm; uniform float uDim; uniform vec4 uBox; uniform float uBoxAmt;
      uniform vec3 uStreak; uniform float uStreakAt; uniform float uStreakAmt;
      varying vec3 vR; varying vec2 vK; varying vec3 vD;
      ${NOISE}
      ${HZ}
      void main(){
        float u = vR.x, v = vR.y, s = vR.z, t = uTime;
        float sd = vK.x;
        // soft, wandering lower edge; curtains fade down into open sky
        float edge = 0.015 + 0.035 * n1(u * 0.09 + t * 0.03 + sd) + 0.012 * n1(u * 0.5 - t * 0.05);
        float above = smoothstep(edge - 0.028, edge + 0.004, v);
        float dv = max(v - edge, 0.0), db = max(edge - v, 0.0);
        float r0 = n1(u * 0.55 + t * 0.035 + sd * 7.0);
        float r1 = n1(u * 3.1 - t * 0.09 + sd * 3.0);
        float r2 = n1(u * 9.0 + t * 0.14 + sd);
        float r3 = n1(u * 27.0 - t * 0.07 + sd * 5.0);
        float rays = smoothstep(0.2, 0.9, r0) * (0.12 + 0.88 * r1 * r1) * (0.3 + 0.7 * r2 * r2) * (0.6 + 0.4 * r3);
        float top = 0.18 + 0.7 * n1(u * 4.0 + sd * 11.0 - t * 0.04) * (0.5 + 0.5 * r0);
        float tall = 1.0 - smoothstep(top * 0.4, top, dv);
        float lit = 0.2 + 0.8 * smoothstep(0.1, 0.8, r0);
        float line = exp(-dv * 28.0) * lit;
        float skirt = exp(-db * 12.0) * smoothstep(-0.3, -0.1, v) * (0.3 + 0.7 * lit);
        float body = rays * (exp(-dv * 4.5) * 1.1 + exp(-dv * 1.6) * 0.4 * tall);
        float ends = smoothstep(0.0, 0.12, s) * smoothstep(1.0, 0.8, s);
        float gap = 0.15 + 0.85 * smoothstep(0.2, 0.6, n1(u * 0.03 + sd * 13.0 + t * 0.008)); // breaks the curtain into segments
        float I = (above * (line * 0.7 + body * 1.4) + (1.0 - above) * skirt * 0.09) * ends * gap * vK.y;
        vec3 c = mix(uLow, uHigh, smoothstep(0.0, 0.14, dv) * 0.85 + (1.0 - above) * 0.3);
        vec3 rose = vec3(1.0, 0.74, 0.76);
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
          if (uStreakAt < 0.5) at = exp(-dv * 40.0) * above * 0.5 + exp(-db * 6.0) * (1.0 - above) * smoothstep(-0.3, -0.06, v); // fringe hangs under the lit edge
          else if (uStreakAt < 1.5) at = smoothstep(top * 0.3, top * 0.75, dv) * (1.0 - smoothstep(top * 0.95, top * 1.5, dv));
          else at = 1.0 - smoothstep(top * 0.7, top * 1.3, dv);
          float sk = sel * thin * at * ends * gap;
          c = mix(c, uStreak, clamp(sk * 1.6, 0.0, 1.0));
          I += sk * (uStreakAt < 0.5 ? 1.5 : uStreakAt < 1.5 ? 0.45 : 0.4) * vK.y;
        }
        // horizon cut
        float e = hzE(vD);
        float hz = smoothstep(0.0, max(fwidth(e), 1e-5) * 1.5, e);
        // calm the left (text) side, and the name box so the ribbon is the one object there
        vec2 fc = gl_FragCoord.xy;
        float calm = mix(1.0, 0.18 + 0.82 * smoothstep(0.22, 0.62, fc.x / uRes.x), uCalm);
        vec2 q = max(abs(fc - uBox.xy) - uBox.zw, 0.0);
        calm *= 1.0 - 0.6 * uBoxAmt * exp(-dot(q, q) / (uBox.w * uBox.w * 1.5));
        vec3 o = c * I * 1.5 * calm * uDim * hz;
        gl_FragColor = vec4(1.0 - exp(-o), 1.0);
      }`,
  });

  // one strip of curtain along a path: pt(s) -> [x, z, base height]
  function strip(N: number, ht: number, seed: number, inten: number, uScale: number, pt: (s: number) => number[], mat: THREE.Material) {
    const p = new Float32Array((N + 1) * 6), r = new Float32Array((N + 1) * 6), k = new Float32Array((N + 1) * 8);
    const idx: number[] = [];
    let arc = 0, px = 0, pz = 0;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const [x, z, hs] = pt(s);
      if (i) arc += Math.hypot(x - px, z - pz);
      const [qx, qz] = pt(Math.min(1, s + 1 / N)), [ox, oz] = pt(Math.max(0, s - 1 / N));
      const L = Math.hypot(qx - ox, qz - oz) || 1, nx = -(qz - oz) / L, nz = (qx - ox) / L;
      px = x; pz = z;
      p.set([x, hs - ht * 0.3, z, x, hs + ht, z], i * 6);
      r.set([arc * uScale, -0.3, s, arc * uScale, 1, s], i * 6);
      k.set([seed, inten, nx, nz, seed, inten, nx, nz], i * 8);
      if (i < N) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aR', new THREE.BufferAttribute(r, 3));
    g.setAttribute('aK', new THREE.BufferAttribute(k, 4));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    return m;
  }

  // ribbons in the ground plane: [x0, z0, x1, z1, base height, curtain height, fold amp, seed, intensity]
  const ribbons: number[][] = [
    [46, -22, -120, -180, 10, 46, 34, 0.3, 1.0],
    [-95, -55, 80, -160, 17, 36, 28, 1.9, 0.55],
    [-20, -38, 120, -95, 26, 30, 20, 3.7, 0.4],
  ];
  for (const [x0, z0, x1, z1, hb, ht, amp, seed, inten] of ribbons) {
    const L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
    const m = strip(mobile ? 360 : 480, ht, seed, inten, 1, (s) => {
      const f = (Math.sin(s * 9.0 + seed) * 0.65 + Math.sin(s * 23.0 + seed * 2) * 0.35) * amp * (0.55 + 0.45 * Math.sin(s * 3.1 + seed * 5));
      const hs = hb * (1 + 0.4 * Math.sin(s * 6.3 + seed * 2) + 0.22 * Math.sin(s * 15 + seed)); // base rises and dips along the fold
      return [x0 + (x1 - x0) * s + nx * f, z0 + (z1 - z0) * s + nz * f, hs];
    }, farMat);
    m.renderOrder = -2;
    scene.add(m);
  }

  // name plane: HTML type drawn to a texture, set at depth D in camera space, so the near fold weaves through it
  const D = 14;
  scene.add(camera);
  const mkTex = (cv: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };
  const nameTex = mkTex(document.createElement('canvas'));
  const nameUni = {
    uTex: { value: nameTex },
    uCol: { value: new THREE.Vector3(1, 1, 1) },
    uL0: { value: new THREE.Vector4(0, 1, 1, 0) }, // line box top, bottom (uv from top), reveal 0..1, shift
    uL1: { value: new THREE.Vector4(2, 2, 1, 0) },
  };
  const nameVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const nameFrag = (depth: boolean) => /* glsl */ `
    uniform sampler2D uTex; uniform vec3 uCol; uniform vec4 uL0; uniform vec4 uL1;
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

  // weave: silk ribbons in camera space that wrap the name in a slow helix; depth tested against the name plane
  const ribbonMat = (seed: number, amp: number, width: number, gain: number, behind = false) => new THREE.ShaderMaterial({
    uniforms: { ...uni, uSeed: { value: seed }, uAmp: { value: amp }, uWid: { value: width }, uGain: { value: gain } },
    transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    depthFunc: behind ? THREE.GreaterDepth : THREE.LessEqualDepth, // behind pass: only under the letters, drawn before them so glyph AA covers it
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
        float pk = -z / ${D.toFixed(1)}; // keep the screen path on the name; depth shows as size + occlusion
        vec3 p = vec3(x * pk, y * pk, z) + vec3(0.0, cos(tw), sin(tw)) * hw * aS.y;
        vS = aS; vOn = abs(cos(tw));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uLow; uniform vec3 uHigh; uniform float uDim; uniform float uGain;
      uniform vec3 uStreak; uniform float uStreakAmt; uniform float uSeed;
      varying vec2 vS; varying float vOn;
      void main(){
        float s = vS.x, d = abs(vS.y);
        float prof = smoothstep(1.0, 0.55, d) * (0.3 + 0.7 * exp(-d * d * 5.0)); // clean edge, bright centre
        prof *= 1.0 - 0.07 * (0.5 + 0.5 * sin(vS.y * 38.0)); // faint lengthwise striation
        float ends = smoothstep(0.0, 0.16, s) * smoothstep(1.0, 0.84, s);
        float edgeOn = 1.0 - vOn; // twist reads as brightness
        vec3 c = mix(uLow, uHigh, 0.5 + 0.5 * sin(s * 3.4 + uTime * 0.04 + uSeed * 2.0));
        c = mix(c, uStreak, step(0.001, uStreakAmt) * exp(-d * d * 40.0) * 0.7); // tone: a thin accent core
        float I = prof * ends * (0.55 + 0.75 * edgeOn) * uGain * uDim;
        vec3 col = 1.0 - exp(-c * I * 1.7);
        float veil = 0.8 * exp(-d * d * 3.0) * smoothstep(1.0, 0.5, d) * ends * min(1.0, uGain * 1.25) * uDim; // covers strokes at the centre, edges let them show
        gl_FragColor = vec4(col, clamp(max(veil, max(col.r, max(col.g, col.b)) * 0.5), 0.0, 0.82));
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
  const ribbons2 = [
    new THREE.Mesh(ribbonGeo(mobile ? 160 : 260), ribbonMat(0, mobile ? 1.6 : 2.4, mobile ? 0.09 : 0.13, 1.0)),
    new THREE.Mesh(ribbonGeo(mobile ? 160 : 260), ribbonMat(1.6, mobile ? 1.3 : 2.0, mobile ? 0.04 : 0.055, 0.6)),
  ];
  ribbons2.push(
    new THREE.Mesh(ribbons2[0].geometry, ribbonMat(0, mobile ? 1.6 : 2.4, mobile ? 0.09 : 0.13, 1.0, true)),
    new THREE.Mesh(ribbons2[1].geometry, ribbonMat(1.6, mobile ? 1.3 : 2.0, mobile ? 0.04 : 0.055, 0.6, true)),
  );
  ribbons2.forEach((m, i) => { m.frustumCulled = false; m.renderOrder = i < 2 ? 1 + i : -1; m.visible = false; camera.add(m); });

  let W = 1, H = 1, hzF = 0.88;
  return {
    renderer,
    resize(w: number, h: number) {
      W = w; H = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      uni.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
      uni.uK.value = w / h < 0.8 ? 0.05 : 0.16;
    },
    setDpr(d: number) { renderer.setPixelRatio(d); uni.uDpr.value = d; uni.uRes.value.set(renderer.domElement.width, renderer.domElement.height); },
    // horizon crest at screen fraction f (from top) when lift = 0
    setHorizon(f: number) { hzF = f; },
    // lift: radians of pitch above the hero view; yaw radians; px, py pointer -1..1
    setView(lift: number, yaw: number, px: number, py: number) {
      const p0 = Math.atan((2 * hzF - 1) * tanH);
      camera.position.set(px * 0.6, -py * 0.25, 0);
      camera.rotation.set(p0 + lift - py * 0.01, yaw - px * 0.015, 0);
      camera.updateMatrixWorld();
    },
    setLook(l: Look) {
      uni.uLow.value.copy(l.low); uni.uHigh.value.copy(l.high); uni.uWarm.value = l.warm;
      uni.uDim.value = l.dim; uni.uCalm.value = l.calm;
    },
    // tone streaks: at 0 base, 1 crown, 2 body
    setStreak(c: THREE.Color, at: number) { uni.uStreak.value.copy(c); uni.uStreakAt.value = at; },
    setStreakAmt(a: number) { uni.uStreakAmt.value = a; },
    // name type: canvas with the glyphs (alpha), text colour (raw sRGB 0..1), line boxes
    setName(cv: HTMLCanvasElement, col: [number, number, number]) {
      // new texture per redraw: size changes break an in-place update (GPU storage keeps the old size)
      nameUni.uTex.value.dispose(); nameUni.uTex.value = mkTex(cv);
      nameUni.uCol.value.set(...col);
      namePlane.visible = true; ribbons2.forEach((m) => { m.visible = true; }); uni.uBoxAmt.value = 1;
    },
    // lines: [top, bottom, reveal, shift] in uv from top; unused line: top > 1
    setLines(l0: number[], l1: number[]) { nameUni.uL0.value.set(l0[0], l0[1], l0[2], l0[3]); nameUni.uL1.value.set(l1[0], l1[1], l1[2], l1[3]); },
    // name rect on screen, CSS px
    placeName(x: number, y: number, w: number, h: number) {
      const sh = 2 * D * tanH, sw = sh * camera.aspect;
      namePlane.position.set(((x + w / 2) / W - 0.5) * sw, (0.5 - (y + h / 2) / H) * sh, -D);
      namePlane.scale.set((w / W) * sw, (h / H) * sh, 1);
      uni.uRib.value.set(namePlane.position.x, namePlane.position.y, namePlane.scale.x, namePlane.scale.y);
      const k = renderer.getPixelRatio();
      uni.uBox.value.set((x + w / 2) * k, (H - y - h / 2) * k, (w / 2) * k, (h / 2) * k);
    },
    render(t: number) { uni.uTime.value = t; renderer.render(scene, camera); },
    get size() { return { W, H }; },
  };
}
export type LumenScene = ReturnType<typeof createScene>;
