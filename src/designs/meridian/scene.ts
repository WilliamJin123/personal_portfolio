// meridian sky: stars + aurora curtains, open sky below (no ground). one renderer, camera at origin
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

export interface Look { low: THREE.Color; high: THREE.Color; warm: number; dim: number; calm: number; amt: number }
export interface Streak { color: string; at: 'base' | 'crown' | 'body' }

export function createScene(canvas: HTMLCanvasElement, mobile: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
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
    uStreak: { value: new THREE.Color('#ff9cc4') },
    uStreakAt: { value: 0 }, // 0 base, 1 crown, 2 body
    uStreakAmt: { value: 0 }, // 0: no streaks (default look)
    uRect: { value: new THREE.Vector4(0, 0, 0, 0) }, // name box, framebuffer px (x0, y0, x1, y1); curtains calm there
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
        vec3 zen = vec3(0.020, 0.025, 0.066);
        vec3 hor = vec3(0.046, 0.050, 0.112);
        vec3 c = mix(hor, zen, smoothstep(-0.05, 0.8, e));
        // airglow, soft, no line
        c += mix(uLow, uHigh, 0.3) * 0.05 * exp(-abs(e) * 6.0) * uDim;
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
        if (v.y < -0.35) continue;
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
          float up = 0.35 + 0.65 * smoothstep(-0.2, 0.12, hzE(position)); // extinction low in the sky
          vCol = aCol * tw * up;
          vSize = aSize * uDpr;
          gl_PointSize = vSize;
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

  // aurora: tall ribbons shaded per pixel. each ray ends at its own height, then open sky
  const auroraVS = /* glsl */ `
      uniform float uTime;
      attribute vec3 aR; // arc length, v (0 base, 1 top), s (0..1 along)
      attribute vec4 aK; // seed, intensity, path normal xz
      varying vec3 vR; varying vec2 vK;
      void main(){
        vR = aR; vK = aK.xy;
        vec3 p = position;
        float w = sin(aR.x * 0.06 + uTime * 0.05 + aK.x) * 1.6 + sin(aR.x * 0.19 - uTime * 0.07 + aK.x * 3.0) * 0.5;
        p.xz += aK.zw * w;
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
      }`;
  const auroraFS = /* glsl */ `
      uniform float uTime; uniform vec3 uLow; uniform vec3 uHigh; uniform float uWarm;
      uniform vec2 uRes; uniform float uCalm; uniform float uDim;
      uniform vec3 uStreak; uniform float uStreakAt; uniform float uStreakAmt;
      uniform vec4 uRect;
      varying vec3 vR; varying vec2 vK;
      ${NOISE}
      void main(){
        vec2 fc = gl_FragCoord.xy;
        float u = vR.x, v = vR.y, s = vR.z, t = uTime;
        float sd = vK.x;
        float r0 = n1(u * 0.55 + t * 0.035 + sd * 7.0);
        float r1 = n1(u * 3.1 - t * 0.09 + sd * 3.0);
        float r2 = n1(u * 9.0 + t * 0.14 + sd);
        float r3 = n1(u * 27.0 - t * 0.07 + sd * 5.0);
        // lower end: slow wander + a per-ray offset at ray scale, so each ray stops on its own
        float edge = 0.02 + 0.05 * n1(u * 0.09 + t * 0.03 + sd) + 0.05 * r2 * r2 + 0.035 * r3;
        float above = smoothstep(edge - 0.01, edge + 0.004, v);
        float dv = max(v - edge, 0.0);
        float rays = smoothstep(0.2, 0.9, r0) * (0.12 + 0.88 * r1 * r1) * (0.3 + 0.7 * r2 * r2) * (0.6 + 0.4 * r3);
        float top = 0.18 + 0.7 * n1(u * 4.0 + sd * 11.0 - t * 0.04) * (0.5 + 0.5 * r0);
        float tall = 1.0 - smoothstep(top * 0.4, top, dv);
        float lit = 0.2 + 0.8 * smoothstep(0.1, 0.8, r0);
        float rk = rays / (rays + 0.06); // ray mask: tips only where a ray is
        float line = exp(-dv * 26.0) * lit * rk;
        float body = rays * (exp(-dv * 4.5) * 1.1 + exp(-dv * 1.6) * 0.32 * tall);
        float ends = smoothstep(0.0, 0.12, s) * smoothstep(1.0, 0.8, s);
        float gap = 0.15 + 0.85 * smoothstep(0.2, 0.6, n1(u * 0.03 + sd * 13.0 + t * 0.008)); // breaks the curtain into segments
        float I = above * (line * 0.7 + body * 1.4) * ends * gap * vK.y;
        vec3 c = mix(uLow, uHigh, smoothstep(0.0, 0.14, dv) * 0.85);
        vec3 rose = vec3(1.0, 0.74, 0.76);
        float wn = smoothstep(0.35, 0.8, n1(u * 0.09 + sd * 5.0 + t * 0.01));
        c = mix(c, rose, min(1.0, uWarm * 1.3 * (0.4 + 0.6 * wn)) * smoothstep(top * 0.2, top * 0.75, dv));
        // tone streaks: thin, inside single rays
        float th = 1.0 - uStreakAmt;
        float sel = smoothstep(th, th + 0.035, n1(u * 9.0 + sd * 19.0 + 3.7 + t * 0.012));
        float selB = smoothstep(th, th + 0.035, n1(u * 27.0 + sd * 23.0 + 1.3 - t * 0.01));
        float sw = uStreakAt < 0.5 ? sel * exp(-dv * 14.0)
                 : uStreakAt < 1.5 ? sel * smoothstep(top * 0.3, top * 0.8, dv)
                 : selB * (0.55 + 0.45 * tall);
        sw *= step(0.001, uStreakAmt);
        c = mix(c, uStreak, clamp(sw, 0.0, 1.0) * 0.92);
        I *= 1.0 + sw * 0.6;
        c = mix(c, vec3(0.93, 0.92, 1.0), 0.12 * (1.0 - sw));
        c = mix(c, vec3(1.0), clamp(exp(-dv * 50.0) * above * 0.22 * rk, 0.0, 0.3) * (1.0 - sw));
        // calm the left (text) side
        float x = fc.x / uRes.x;
        float calm = mix(1.0, 0.18 + 0.82 * smoothstep(0.22, 0.62, x), uCalm);
        // calm near the name: the ribbon is the one clear object there
        float rh = max(uRect.w - uRect.y, 1.0);
        vec2 dq = max(vec2(uRect.x, uRect.y) - fc, fc - vec2(uRect.z, uRect.w));
        float nearN = 1.0 - smoothstep(0.0, rh * 1.4, max(max(dq.x, dq.y), 0.0));
        calm *= 1.0 - 0.8 * nearN * step(1.0, rh);
        vec3 o = c * I * 1.5 * calm * uDim;
        gl_FragColor = vec4(1.0 - exp(-o), 1.0);
      }`;
  const mkAurora = () => new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: auroraVS, fragmentShader: auroraFS,
  });
  const auroraMat = mkAurora();
  const ribbonMeshes: THREE.Mesh[] = [];

  // ribbons in the ground plane: [x0, z0, x1, z1, base height, curtain height, fold amp, seed, intensity]
  const ribbons: number[][] = [
    [46, -22, -120, -180, 10, 46, 34, 0.3, 1.0],
    [-95, -55, 80, -160, 17, 36, 28, 1.9, 0.55],
    [-20, -38, 120, -95, 26, 30, 20, 3.7, 0.4],
  ];
  for (const [x0, z0, x1, z1, hb, ht, amp, seed, inten] of ribbons) {
    const N = mobile ? 360 : 480;
    const p = new Float32Array((N + 1) * 6), r = new Float32Array((N + 1) * 6), k = new Float32Array((N + 1) * 8);
    const idx: number[] = [];
    const L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
    let arc = 0, px = 0, pz = 0;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const f = (Math.sin(s * 9.0 + seed) * 0.65 + Math.sin(s * 23.0 + seed * 2) * 0.35) * amp * (0.55 + 0.45 * Math.sin(s * 3.1 + seed * 5));
      const x = x0 + (x1 - x0) * s + nx * f, z = z0 + (z1 - z0) * s + nz * f;
      const hs = hb * (1 + 0.4 * Math.sin(s * 6.3 + seed * 2) + 0.22 * Math.sin(s * 15 + seed)); // base rises and dips along the fold
      if (i) arc += Math.hypot(x - px, z - pz);
      px = x; pz = z;
      p.set([x, hs - ht * 0.3, z, x, hs + ht, z], i * 6);
      r.set([arc, -0.3, s, arc, 1, s], i * 6);
      k.set([seed, inten, nx, nz, seed, inten, nx, nz], i * 8);
      if (i < N) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aR', new THREE.BufferAttribute(r, 3));
    g.setAttribute('aK', new THREE.BufferAttribute(k, 4));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, auroraMat);
    ribbonMeshes.push(m);
    m.frustumCulled = false; m.renderOrder = -2;
    scene.add(m);
  }

  // weave ribbons: smooth silk bands screen-anchored to the name box, helix in depth through the name plane.
  // vF > 0: in front of the letters. split per pass by uMode (0 all, 1 behind + outside box, 2 in front inside box)
  const RIB_N = 220, RIB_E = 24;
  const ribGeo = new THREE.BufferGeometry();
  {
    const a = new Float32Array((RIB_N + 1) * (RIB_E + 1) * 2), idx: number[] = [];
    for (let i = 0; i <= RIB_N; i++) for (let j = 0; j <= RIB_E; j++) a.set([i / RIB_N, (j / RIB_E) * 2 - 1], (i * (RIB_E + 1) + j) * 2);
    for (let i = 0; i < RIB_N; i++) for (let j = 0; j < RIB_E; j++) {
      const o = i * (RIB_E + 1) + j;
      idx.push(o, o + 1, o + RIB_E + 1, o + 1, o + RIB_E + 2, o + RIB_E + 1);
    }
    ribGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((RIB_N + 1) * (RIB_E + 1) * 3), 3));
    ribGeo.setAttribute('aS', new THREE.BufferAttribute(a, 2));
    ribGeo.setIndex(idx);
  }
  const ribVS = /* glsl */ `
      uniform float uTime; uniform vec4 uBox; uniform float uSeed; uniform float uWid; uniform float uRise; uniform float uAsp;
      attribute vec2 aS;
      varying float vU; varying float vS; varying float vF; varying float vTw; varying float vP;
      void main(){
        float s = aS.x, e = aS.y, t = uTime, sd = uSeed;
        float bw = uBox.z - uBox.x, bh = uBox.w - uBox.y;
        float x = mix(uBox.x - bw * 0.2, uBox.z + bw * 0.2, s);
        float yc = mix(uBox.y, uBox.w, 0.5 + uRise * (s - 0.5))
                 + bh * (0.2 * sin(s * 3.1 + t * 0.10 + sd) + 0.07 * sin(s * 7.3 - t * 0.07 + sd * 2.0));
        float ph = s * 8.6 + t * 0.13 + sd * 3.0;      // depth phase: about three crossings per word
        float f = sin(ph);
        float zk = 1.0 / (1.0 - 0.16 * f);             // nearer = larger
        float tw = s * 4.2 + t * 0.08 + sd * 1.7;      // twist
        float ct = abs(cos(tw));
        float hw = bh * uWid * (0.85 + 0.15 * sin(s * 4.0 + t * 0.05 + sd * 5.0)) * (0.14 + 0.86 * ct) * zk; // twist narrows the band
        // slope-normal offset keeps the band width even where it climbs
        float dy = bh * (0.2 * 3.1 * cos(s * 3.1 + t * 0.10 + sd) + 0.07 * 7.3 * cos(s * 7.3 - t * 0.07 + sd * 2.0)) + (uBox.w - uBox.y) * uRise;
        vec2 tg = normalize(vec2(bw * 1.4 * uAsp, dy));
        vec2 nrm = vec2(-tg.y / uAsp, tg.x);
        vec2 p = vec2(x, yc) + nrm * e * hw * 1.6;     // geometry spans the soft halo too
        vU = e * 1.6; vS = s; vF = f; vTw = ct; vP = ph;
        gl_Position = vec4(p, 0.0, 1.0);
      }`;
  const ribFS = /* glsl */ `
      uniform float uTime; uniform vec3 uLow; uniform vec3 uHigh; uniform float uDim; uniform float uInt; uniform float uSeed;
      uniform vec4 uRect; uniform float uMode; uniform vec3 uStreak; uniform float uStreakAmt; uniform float uTone;
      varying float vU; varying float vS; varying float vF; varying float vTw; varying float vP;
      void main(){
        vec2 fc = gl_FragCoord.xy;
        float inR = step(uRect.x, fc.x) * step(fc.x, uRect.z) * step(uRect.y, fc.y) * step(fc.y, uRect.w);
        float fr = smoothstep(-0.14, 0.14, vF);
        float w = uMode < 0.5 ? 1.0 : uMode < 1.5 ? 1.0 - fr * inR : fr * inR;
        if (w < 0.002) discard;
        float u2 = vU * vU;
        // silk: flat body, soft edges, brighter centre line
        float au = abs(vU);
        float core = (1.0 - smoothstep(0.55, 1.0, au)) * (0.62 + 0.38 * exp(-u2 * 5.0));
        float spill = exp(-u2 * 1.2) * 0.1;
        float stri = 1.0 + 0.06 * sin(vU * 26.0 + vS * 3.0 + uSeed) * core;
        float ends = smoothstep(0.0, 0.16, vS) * smoothstep(1.0, 0.84, vS);
        float br = 0.4 + 0.6 * vTw; // twist shows as light: face-on bright, edge-on dim
        vec3 c = mix(uLow, uHigh, 0.5 + 0.5 * sin(vS * 3.4 - uTime * 0.05 + uSeed));
        // tone: thin ribbon takes the streak colour, the wide one a fringe of it
        c = mix(c, uStreak, step(0.001, uStreakAmt) * (uTone > 0.5 ? 0.8 : 0.55 * (1.0 - core)));
        c = mix(c, vec3(1.0), core * core * 0.3);
        vec3 o = c * (core * br * stri + spill) * ends * uInt * uDim * w;
        vec3 glow = 1.0 - exp(-o * 1.6);
        if (uMode > 1.5) {
          // in front: covers the strokes, ~0.8 at the centre line, soft to the edges (premultiplied)
          float a = min(0.8, 0.86 * core * (0.65 + 0.35 * vTw)) * ends * min(1.0, uInt / 0.85) * w;
          vec3 body = mix(c, vec3(1.0), core * 0.25) * stri;
          gl_FragColor = vec4(body * a + glow * 0.35 * (1.0 - a), a);
        } else gl_FragColor = vec4(glow, 0.0); // additive, keeps the opaque sky alpha
      }`;
  const ribbonsW: THREE.Mesh[] = [];
  const ribUni = { uBox: { value: new THREE.Vector4(-1, -1, 1, 1) }, uAsp: { value: 1 } };
  for (const [sd, wid, inten, rise, tn] of [[0.4, 0.24, 0.85, -0.2, 0], [2.9, 0.07, 0.6, 0.35, 1]]) {
    const m = new THREE.Mesh(ribGeo, new THREE.ShaderMaterial({
      uniforms: { ...uni, ...ribUni, uSeed: { value: sd }, uWid: { value: wid }, uInt: { value: inten }, uRise: { value: rise }, uTone: { value: tn }, uMode: { value: 0 } },
      vertexShader: ribVS, fragmentShader: ribFS, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    }));
    m.frustumCulled = false; m.renderOrder = 5; m.visible = false;
    ribbonsW.push(m); scene.add(m);
  }
  const ribMode = (v: number) => ribbonsW.forEach((m) => { (m.material as THREE.ShaderMaterial).uniforms.uMode.value = v; });

  let W = 1, H = 1, hzF = 0.88;
  return {
    renderer,
    resize(w: number, h: number) {
      W = w; H = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      uni.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
      uni.uK.value = 0.0; // flat: no planet limb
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
      uni.uDim.value = l.dim; uni.uCalm.value = l.calm; uni.uStreakAmt.value = l.amt;
    },
    setStreak(st: Streak) { uni.uStreak.value.set(st.color); uni.uStreakAt.value = st.at === 'base' ? 0 : st.at === 'crown' ? 1 : 2; },
    // weave: rect = name box (css px, viewport) or null when the hero is gone.
    // ribbon parts in front of the letters render alone first (rgba), copied to ctx above the HTML; main pass draws the rest
    render(t: number, rect?: { x: number; y: number; w: number; h: number } | null, ctx?: CanvasRenderingContext2D | null) {
      uni.uTime.value = t;
      const d = renderer.getPixelRatio(), fh = renderer.domElement.height;
      const on = !!rect && rect.y + rect.h > 0 && rect.y < H;
      ribbonsW.forEach((m) => { m.visible = on; });
      if (!rect || !on) { uni.uRect.value.set(0, 0, 0, 0); renderer.render(scene, camera); return; }
      const x0 = Math.max(0, rect.x), y0 = Math.max(0, rect.y), x1 = Math.min(W, rect.x + rect.w), y1 = Math.min(H, rect.y + rect.h);
      uni.uRect.value.set(x0 * d, fh - y1 * d, x1 * d, fh - y0 * d);
      ribUni.uBox.value.set((rect.x / W) * 2 - 1, 1 - ((rect.y + rect.h) / H) * 2, ((rect.x + rect.w) / W) * 2 - 1, 1 - (rect.y / H) * 2);
      ribUni.uAsp.value = W / H;
      if (ctx && x1 > x0 && y1 > y0) {
        ribMode(2);
        scene.children.forEach((o) => { o.userData.v = o.visible; o.visible = ribbonsW.includes(o as THREE.Mesh); });
        renderer.setClearColor(0x000000, 0);
        renderer.setScissorTest(true); renderer.setScissor(x0, H - y1, x1 - x0, y1 - y0);
        renderer.render(scene, camera);
        renderer.setScissorTest(false); renderer.setClearColor(0x06081a, 1);
        scene.children.forEach((o) => { o.visible = o.userData.v; });
        const cw = ctx.canvas.width / W;
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.drawImage(renderer.domElement, x0 * d, y0 * d, (x1 - x0) * d, (y1 - y0) * d, x0 * cw, y0 * cw, (x1 - x0) * cw, (y1 - y0) * cw);
        ribMode(1);
      } else ribMode(0);
      renderer.render(scene, camera);
    },
    get size() { return { W, H }; },
  };
}
export type MeridianScene = ReturnType<typeof createScene>;
