// sky, stars, aurora curtains. one renderer, camera at origin; pitch moves the aurora edge on screen
import * as THREE from 'three';

const NOISE = /* glsl */ `
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); float u = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), u); }
`;

export interface Palette { low: THREE.Color; high: THREE.Color; warm: number }

const D2R = Math.PI / 180;
const FOV = 36;
const TAN_H = Math.tan((FOV / 2) * D2R);

// [x0, z0, x1, z1, base height, curtain height, fold amp, seed, intensity, base swing]
const RIBBONS: number[][] = [
  [-210, -265, 200, -235, 36, 50, 56, 1.7, 0.55, 22], // far, high
  [170, -128, -175, -146, 10, 50, 40, 0.3, 1.0, 13], // main
  [-125, -96, 70, -124, 2, 32, 26, 2.9, 0.5, 6], // near, low arc
];
const EDGE = Math.atan(10 / 134); // main lower edge elevation at screen centre

export function createSky(canvas: HTMLCanvasElement, mobile: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x070a18, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 400);
  camera.rotation.order = 'YXZ';

  const uni = {
    uTime: { value: 0 },
    uLow: { value: new THREE.Color('#a6f2d4') },
    uHigh: { value: new THREE.Color('#c7b5ff') },
    uWarm: { value: 0.3 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uCalm: { value: 0 },
    uCalmX: { value: 0.5 },
    uDim: { value: 1 },
    uDpr: { value: 1 },
    uStreak: { value: new THREE.Color(1, 0.3, 0.4) },
    uStreakAt: { value: 0 },
    uStreakAmt: { value: 0 },
    uBox: { value: new THREE.Vector4(-9999, -9999, 1, 1) }, // name box, device px: centre, half size
    uBoxAmt: { value: 0 },
    uRib: { value: new THREE.Vector4(0, 0, 1, 1) }, // name plane, camera space: centre, size
  };

  // dome: ink zenith, airglow at the horizon, dark ground below
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(300, 48, 24),
    new THREE.ShaderMaterial({
      uniforms: uni, side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uLow; uniform float uTime; uniform float uDim;
        varying vec3 vDir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec3 d = normalize(vDir);
          float e = d.y;
          vec3 zen = vec3(0.022, 0.027, 0.072);
          vec3 hor = vec3(0.052, 0.056, 0.125);
          vec3 c = mix(hor, zen, smoothstep(0.0, 0.75, e));
          c += uLow * 0.045 * exp(-max(e, 0.0) * 7.0) * uDim;
          c *= 1.0 - 0.3 * smoothstep(0.0, -0.6, e); // long fall-off below, no band
          vec3 bandN = normalize(vec3(0.42, 0.55, 0.72));
          c += vec3(0.05, 0.05, 0.08) * exp(-pow(dot(d, bandN) * 5.0, 2.0)) * 0.5;
          c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0 * 2.0;
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  dome.renderOrder = -10;
  scene.add(dome);

  // stars
  {
    const N = mobile ? 3600 : 6800;
    const pos = new Float32Array(N * 3), size = new Float32Array(N), col = new Float32Array(N * 3), ph = new Float32Array(N);
    const bandN = new THREE.Vector3(0.42, 0.55, 0.72).normalize();
    const tints = [[0.88, 0.91, 1], [0.88, 0.91, 1], [0.88, 0.91, 1], [1, 0.9, 0.8], [0.86, 0.82, 1], [0.8, 1, 0.92]];
    const v = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < 20; k++) {
        v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
        if (v.lengthSq() > 1 || v.lengthSq() < 1e-4) continue;
        v.normalize();
        if (v.y < 0.01) continue;
        if (i % 20 < 9 && Math.abs(v.dot(bandN)) > 0.12 * Math.random() + 0.02) continue;
        break;
      }
      v.multiplyScalar(260);
      pos.set([v.x, Math.abs(v.y) + 2, v.z], i * 3);
      const r = Math.random();
      const m = Math.pow(r, 5.5);
      const bright = r > 0.997;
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
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform float uDpr; uniform float uTime;
        attribute float aSize; attribute vec3 aCol; attribute float aPh;
        varying vec3 vCol; varying float vSize;
        void main(){
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          float tw = aSize > 10.0 ? 1.0 : 0.82 + 0.18 * sin(uTime * (0.6 + fract(aPh) * 1.6) + aPh);
          vCol = aCol * tw;
          vSize = aSize * uDpr;
          gl_PointSize = vSize;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vCol; varying float vSize;
        void main(){
          vec2 p = (gl_PointCoord - 0.5) * vSize;
          float r = length(p);
          float a;
          if (vSize > 20.0) {
            float core = 1.0 - smoothstep(1.1, 2.2, r);
            float sp = max(1.0 - smoothstep(0.0, 0.9, abs(p.x)), 1.0 - smoothstep(0.0, 0.9, abs(p.y))) * (1.0 - smoothstep(0.0, vSize * 0.5, r));
            a = core + sp * 0.55 + exp(-r * r / 18.0) * 0.35;
          } else {
            float rad = vSize * 0.32;
            a = 1.0 - smoothstep(rad - 0.5, rad + 0.6, r);
          }
          if (a < 0.003) discard;
          gl_FragColor = vec4(vCol * a, 1.0);
        }`,
    }));
    pts.renderOrder = -5;
    pts.frustumCulled = false;
    scene.add(pts);
  }

  // aurora: tall ribbons, rays + sharp lower edge per pixel
  const auroraMat = new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aR; attribute vec4 aK;
      varying vec3 vR; varying vec2 vK;
      void main(){
        vR = aR; vK = aK.xy;
        vec3 p = position;
        float w = sin(aR.x * 0.06 + uTime * 0.05 + aK.x) * 1.6 + sin(aR.x * 0.19 - uTime * 0.07 + aK.x * 3.0) * 0.5;
        p.xz += aK.zw * w;
        p.y += sin(aR.x * 0.021 + uTime * 0.04 + aK.x * 2.0) * 1.4; // slow base swell
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uLow; uniform vec3 uHigh; uniform float uWarm;
      uniform vec2 uRes; uniform float uCalm; uniform float uCalmX; uniform float uDim;
      uniform vec3 uStreak; uniform float uStreakAt; uniform float uStreakAmt; uniform vec4 uBox; uniform float uBoxAmt;
      varying vec3 vR; varying vec2 vK;
      ${NOISE}
      void main(){
        float u = vR.x, v = vR.y, s = vR.z, t = uTime;
        float sd = vK.x;
        float edge = 0.012 + 0.02 * n1(u * 0.05 + t * 0.03 + sd) + 0.002 * n1(u * 0.4 - t * 0.05);
        float fw = max(fwidth(v), 1e-4);
        float above = smoothstep(edge - fw * 0.5, edge + fw * 1.2, v);
        float dv = max(v - edge, 0.0), db = max(edge - v, 0.0);
        float r0 = n1(u * 0.55 + t * 0.035 + sd * 7.0);
        float r1 = n1(u * 3.1 - t * 0.09 + sd * 3.0);
        float r2 = n1(u * 9.0 + t * 0.14 + sd);
        float r3 = n1(u * 27.0 - t * 0.07 + sd * 5.0);
        float rays = smoothstep(0.2, 0.9, r0) * (0.12 + 0.88 * r1 * r1) * (0.3 + 0.7 * r2 * r2) * (0.6 + 0.4 * r3);
        float top = 0.18 + 0.7 * n1(u * 4.0 + sd * 11.0 - t * 0.04) * (0.5 + 0.5 * r0);
        float tall = 1.0 - smoothstep(top * 0.4, top, dv);
        float lit = 0.2 + 0.8 * smoothstep(0.1, 0.8, r0);
        float line = exp(-dv * 45.0) * lit;
        float px = abs(v - edge) / fw;
        float fringe = exp(-px * px * 0.6) * lit;
        float skirt = exp(-db * 12.0) * smoothstep(-0.2, -0.04, v) * (0.3 + 0.7 * lit);
        float body = rays * (exp(-dv * 5.0) * 1.1 + exp(-dv * 1.6) * 0.4 * tall);
        float ends = smoothstep(0.0, 0.12, s) * smoothstep(1.0, 0.88, s);
        float I = (above * (line * 0.5 + body) + fringe * 0.4 + (1.0 - above) * skirt * 0.16) * ends * vK.y;
        vec3 c = mix(uLow, uHigh, smoothstep(0.0, 0.12, dv) * 0.85 + (1.0 - above) * 0.45);
        vec3 rose = vec3(1.0, 0.74, 0.72);
        float wn = smoothstep(0.35, 0.8, n1(u * 0.09 + sd * 5.0 + t * 0.01));
        c = mix(c, rose, min(1.0, uWarm * 1.3 * (0.4 + 0.6 * wn)) * smoothstep(top * 0.2, top * 0.75, dv));
        c = mix(c, vec3(0.93, 0.92, 1.0), 0.12);
        c = mix(c, vec3(1.0), clamp(fringe * 0.25 + exp(-dv * 60.0) * above * 0.12, 0.0, 0.4));
        // tone streaks: single thin rays; base fringe | crown | full body
        if (uStreakAmt > 0.001) {
          float cu = u * 0.8 + sd * 7.0, cf = fract(cu);
          float sel = (1.0 - smoothstep(uStreakAmt - 0.08, uStreakAmt, h1(floor(cu) * 3.7 + sd * 11.0))) * smoothstep(0.0, 0.2, cf) * smoothstep(1.0, 0.8, cf);
          float thin = smoothstep(0.5, 0.85, r2) * smoothstep(0.2, 0.6, r1);
          float at;
          if (uStreakAt < 0.5) at = exp(-dv * 40.0) * above * 0.5 + exp(-db * 8.0) * (1.0 - above) * smoothstep(-0.2, -0.04, v);
          else if (uStreakAt < 1.5) at = smoothstep(top * 0.3, top * 0.75, dv) * (1.0 - smoothstep(top * 0.95, top * 1.5, dv));
          else at = (1.0 - smoothstep(top * 0.7, top * 1.3, dv)) * (above + (1.0 - above) * exp(-db * 25.0)); // no hang below the edge
          float sk = sel * thin * at * ends;
          c = mix(c, uStreak, clamp(sk * 1.6, 0.0, 1.0));
          I += sk * (uStreakAt < 0.5 ? 1.2 : uStreakAt < 1.5 ? 0.45 : 0.4) * vK.y;
        }
        vec2 fc = gl_FragCoord.xy;
        float x = fc.x / uRes.x;
        float calm = mix(1.0, 0.14 + 0.86 * smoothstep(uCalmX - 0.16, uCalmX + 0.14, x), uCalm);
        vec2 q = max(abs(fc - uBox.xy) - uBox.zw, 0.0); // quiet round the name so the ribbon leads there
        calm *= 1.0 - 0.6 * uBoxAmt * exp(-dot(q, q) / (uBox.w * uBox.w * 1.5));
        vec3 o = c * I * 1.5 * calm * uDim;
        gl_FragColor = vec4(1.0 - exp(-o), 1.0);
      }`,
  });
  for (const [x0, z0, x1, z1, hb, ht, amp, seed, inten, sw] of RIBBONS) {
    const N = 520;
    const p = new Float32Array((N + 1) * 6), r = new Float32Array((N + 1) * 6), k = new Float32Array((N + 1) * 8);
    const idx: number[] = [];
    const L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
    let arc = 0, px = 0, pz = 0;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const f = (Math.sin(s * 9.0 + seed) * 0.65 + Math.sin(s * 23.0 + seed * 2) * 0.35) * amp * (0.55 + 0.45 * Math.sin(s * 3.1 + seed * 5));
      const x = x0 + (x1 - x0) * s + nx * f, z = z0 + (z1 - z0) * s + nz * f;
      if (i) arc += Math.hypot(x - px, z - pz);
      px = x; pz = z;
      const yb = hb + sw * (Math.sin(s * 5.3 + seed * 2) * 0.45 + Math.sin(s * 17 + seed * 4) * 0.3 + Math.sin(s * 31 + seed * 6) * 0.25); // arcs dip and rise
      p.set([x, yb - ht * 0.2, z, x, yb + ht, z], i * 6);
      r.set([arc, -0.2, s, arc, 1, s], i * 6);
      k.set([seed, inten, nx, nz, seed, inten, nx, nz], i * 8);
      if (i < N) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aR', new THREE.BufferAttribute(r, 3));
    g.setAttribute('aK', new THREE.BufferAttribute(k, 4));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, auroraMat);
    m.frustumCulled = false; m.renderOrder = -2;
    scene.add(m);
  }

  // weave: name as a plane at depth D (camera space); ribbons depth tested against it
  const D = 14;
  scene.add(camera);
  const nameTex = new THREE.CanvasTexture(document.createElement('canvas'));
  nameTex.minFilter = THREE.LinearFilter; nameTex.generateMipmaps = false;
  const nameUni = {
    uTex: { value: nameTex },
    uCol: { value: new THREE.Vector3(1, 1, 1) },
    uL0: { value: new THREE.Vector4(0, 1, 1, 0) }, // line box top, bottom (uv from top), reveal 0..1, shift
    uL1: { value: new THREE.Vector4(2, 2, 1, 0) },
  };
  const nameVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  // tex: r = ink (fill or stroke), g = glyph silhouette (depth), a = coverage
  const nameFrag = (depth: boolean) => /* glsl */ `
    uniform sampler2D uTex; uniform vec3 uCol; uniform vec4 uL0; uniform vec4 uL1;
    varying vec2 vUv;
    vec2 lineA(vec4 L, float ty){
      if (ty < L.x || ty > L.y) return vec2(0.0);
      float sy = ty - (1.0 - L.z) * L.w; // line rises into its box
      if (sy < L.x) return vec2(0.0);
      vec4 k = texture2D(uTex, vec2(vUv.x, 1.0 - sy));
      return k.rg * k.a;
    }
    void main(){
      float ty = 1.0 - vUv.y;
      vec2 a = max(lineA(uL0, ty), lineA(uL1, ty));
      ${depth ? 'if (a.y < 0.5) discard; gl_FragColor = vec4(0.0);' : 'gl_FragColor = vec4(uCol, a.x);'}
    }`;
  const nameGeo = new THREE.PlaneGeometry(1, 1);
  const nameColor = new THREE.Mesh(nameGeo, new THREE.ShaderMaterial({ uniforms: nameUni, vertexShader: nameVert, fragmentShader: nameFrag(false), transparent: true, depthWrite: false, depthTest: false }));
  const nameDepth = new THREE.Mesh(nameGeo, new THREE.ShaderMaterial({ uniforms: nameUni, vertexShader: nameVert, fragmentShader: nameFrag(true), transparent: true, colorWrite: false, depthWrite: true }));
  nameColor.renderOrder = 0; nameDepth.renderOrder = 0.5; // transparent list, after the sky
  const namePlane = new THREE.Group();
  namePlane.add(nameColor, nameDepth);
  namePlane.visible = false;
  camera.add(namePlane);

  const ribbonMat = (seed: number, amp: number, width: number, gain: number) => new THREE.ShaderMaterial({
    uniforms: { ...uni, uSeed: { value: seed }, uAmp: { value: amp }, uWid: { value: width }, uGain: { value: gain } },
    transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // premultiplied glow + light veil
    vertexShader: /* glsl */ `
      uniform float uTime; uniform vec4 uRib; uniform float uSeed; uniform float uAmp; uniform float uWid;
      attribute vec2 aS; // s 0..1, side -1..1
      varying vec2 vS; varying float vOn;
      void main(){
        float s = aS.x, t = uTime * (1.0 + uSeed * 0.1);
        float ph = s * 7.6 - t * 0.2 + uSeed * 2.1; // crossings travel along the word
        float x = uRib.x + (s - 0.5) * uRib.z * 1.24;
        float y = uRib.y + uRib.w * (-0.04 + 0.2 * sin(s * 4.1 + t * 0.12 + uSeed * 3.0) + 0.07 * sin(s * 9.3 - t * 0.05));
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
      uniform vec3 uStreak; uniform float uStreakAmt; uniform float uSeed;
      varying vec2 vS; varying float vOn;
      void main(){
        float s = vS.x, d = abs(vS.y);
        float prof = smoothstep(1.0, 0.55, d) * (0.3 + 0.7 * exp(-d * d * 5.0)); // clean edge, bright centre
        prof *= 1.0 - 0.07 * (0.5 + 0.5 * sin(vS.y * 38.0)); // faint striation
        float ends = smoothstep(0.0, 0.16, s) * smoothstep(1.0, 0.84, s);
        float edgeOn = 1.0 - vOn; // twist as brightness
        vec3 c = mix(uLow, uHigh, 0.5 + 0.5 * sin(s * 3.4 + uTime * 0.04 + uSeed * 2.0));
        c = mix(c, uStreak, step(0.001, uStreakAmt) * exp(-d * d * 40.0) * 0.7); // tone: thin accent core
        float I = prof * ends * (0.55 + 0.75 * edgeOn) * uGain * uDim;
        vec3 col = 1.0 - exp(-c * I * 1.7);
        gl_FragColor = vec4(col, 0.78 * prof * ends * min(1.0, uGain) * uDim); // veil ~0.78 at centre, soft to the edges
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
  const ribbons = [
    new THREE.Mesh(ribbonGeo(mobile ? 160 : 260), ribbonMat(0, mobile ? 1.6 : 2.4, mobile ? 0.09 : 0.13, 1.0)),
    new THREE.Mesh(ribbonGeo(mobile ? 160 : 260), ribbonMat(1.6, mobile ? 1.3 : 2.0, mobile ? 0.04 : 0.055, 0.6)),
  ];
  ribbons.forEach((m, i) => { m.frustumCulled = false; m.renderOrder = 1 + i; m.visible = false; camera.add(m); });
  let W = 1, H = 1, nameOn = false;

  return {
    resize(w: number, h: number) {
      W = w; H = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      uni.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
    },
    setDpr(d: number) { renderer.setPixelRatio(d); uni.uDpr.value = d; uni.uRes.value.set(renderer.domElement.width, renderer.domElement.height); },
    // edgeY: screen share (0 top) where the aurora's lower edge sits; px,py: pointer -1..1
    setView(edgeY: number, px: number, py: number) {
      const pitch = EDGE - Math.atan((0.5 - edgeY) * 2 * TAN_H);
      camera.rotation.set(pitch - py * 0.01, -px * 0.018, 0);
      camera.updateMatrixWorld();
    },
    setLook(p: Palette, calm: number, calmX: number, dim: number) {
      uni.uLow.value.copy(p.low); uni.uHigh.value.copy(p.high); uni.uWarm.value = p.warm;
      uni.uCalm.value = calm; uni.uCalmX.value = calmX; uni.uDim.value = dim;
    },
    // tone streaks: at 0 base, 1 crown, 2 body
    setStreak(c: THREE.Color, at: number, amt: number) { uni.uStreak.value.copy(c); uni.uStreakAt.value = at; uni.uStreakAmt.value = amt; },
    // name glyph canvas (see nameFrag), text colour (sRGB 0..1)
    setName(cv: HTMLCanvasElement, col: [number, number, number]) {
      const old = nameUni.uTex.value; // new texture: storage is fixed-size once uploaded
      const tx = new THREE.CanvasTexture(cv); tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false;
      nameUni.uTex.value = tx; old.dispose();
      nameUni.uCol.value.set(...col);
      nameOn = true;
    },
    // lines: [top, bottom, reveal, shift], uv from top; unused line: top > 1
    setLines(l0: number[], l1: number[]) { nameUni.uL0.value.set(l0[0], l0[1], l0[2], l0[3]); nameUni.uL1.value.set(l1[0], l1[1], l1[2], l1[3]); },
    // name rect on screen, CSS px; hidden once off screen
    placeName(x: number, y: number, w: number, h: number) {
      const vis = nameOn && y + h > -40 && y < H + 40;
      namePlane.visible = vis; ribbons.forEach((m) => { m.visible = vis; });
      uni.uBoxAmt.value = vis ? 1 : 0;
      if (!vis) return;
      const sh = 2 * D * TAN_H, sw = sh * camera.aspect;
      namePlane.position.set(((x + w / 2) / W - 0.5) * sw, (0.5 - (y + h / 2) / H) * sh, -D);
      namePlane.scale.set((w / W) * sw, (h / H) * sh, 1);
      uni.uRib.value.set(namePlane.position.x, namePlane.position.y, namePlane.scale.x, namePlane.scale.y);
      const k = renderer.getPixelRatio();
      uni.uBox.value.set((x + w / 2) * k, (H - y - h / 2) * k, (w / 2) * k, (h / 2) * k);
    },
    render(t: number) { uni.uTime.value = t; renderer.render(scene, camera); },
  };
}
export type Sky = ReturnType<typeof createSky>;
