// sky dome, stars, aurora curtains spread in azimuth. camera at origin: pitch + yaw only, so the sky pans
import * as THREE from 'three';
import { NOISE } from './noise';
import { createWeave } from './weave';

export interface Palette { low: THREE.Color; high: THREE.Color; warm: number }
export interface Streak { color: string; at: 'base' | 'crown' | 'body'; amt: number }

const D2R = Math.PI / 180;

export function createScene(canvas: HTMLCanvasElement, mobile: boolean, streak: Streak | null = null) {
  // alpha: the near pass clears transparent so the weave canvas gets light + coverage
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x070a18, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const FOV = 36;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 400);
  camera.rotation.order = 'YXZ';

  const uni = {
    uTime: { value: 0 },
    uLow: { value: new THREE.Color('#a6f2d4') },
    uHigh: { value: new THREE.Color('#c7b5ff') },
    uWarm: { value: 0.25 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uCalm: { value: 0 }, // 0 none, 1 calm the left (text) side
    uCalmX: { value: 0.45 },
    uDim: { value: 1 },
    uDpr: { value: 1 },
    uTopCalm: { value: 0 }, // 0..1 dim the top band (strip numerals)
    uNear: { value: 0 }, // weave pass: 0 main (back half), 1 front half, 2 back half alone
    uNearK: { value: 1 }, // weave fade (0 once the hero is gone)
    uPlane: { value: 50 }, // view depth of the name plane
    uName: { value: new THREE.Vector3(0.6, 0.92, 0) }, // name top, bottom (0 = top of screen), calm amount
    uStreak: { value: new THREE.Color(streak?.color ?? '#ffffff') },
    uStreakAt: { value: streak ? ['base', 'crown', 'body'].indexOf(streak.at) : 0 },
    uStreakAmt: { value: streak?.amt ?? 0 },
  };

  // sky dome: ink zenith, faint airglow at the horizon tinted by the aurora; no ground edge
  const skyMat = new THREE.ShaderMaterial({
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
        vec3 hor = vec3(0.05, 0.054, 0.12);
        vec3 c = mix(hor, zen, smoothstep(0.0, 0.7, abs(e)));
        c += uLow * 0.06 * exp(-abs(e) * 6.0) * uDim;
        vec3 bandN = normalize(vec3(0.42, 0.55, 0.72));
        float b = exp(-pow(dot(d, bandN) * 5.0, 2.0));
        c += vec3(0.05, 0.05, 0.08) * b * 0.45;
        c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0 * 2.0; // dither
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), skyMat);
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  // stars: varied size, a band, a few bright with spikes
  {
    const N = mobile ? 3800 : 7000;
    const pos = new Float32Array(N * 3), size = new Float32Array(N), col = new Float32Array(N * 3), ph = new Float32Array(N);
    const bandN = new THREE.Vector3(0.42, 0.55, 0.72).normalize();
    const tints = [[0.88, 0.91, 1], [0.88, 0.91, 1], [0.88, 0.91, 1], [1, 0.9, 0.8], [0.86, 0.82, 1], [0.8, 1, 0.92]];
    const v = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < 20; k++) {
        v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
        if (v.lengthSq() > 1 || v.lengthSq() < 1e-4) continue;
        v.normalize();
        if (v.y < -0.2) continue;
        if (i % 20 < 9 && Math.abs(v.dot(bandN)) > 0.12 * Math.random() + 0.02) continue;
        break;
      }
      v.multiplyScalar(260);
      pos.set([v.x, v.y, v.z], i * 3);
      const r = Math.random();
      const m = Math.pow(r, 5.5);
      const bright = r > 0.9968;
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
    scene.add(pts);
  }

  // aurora: tall ribbons shaded per pixel (rays, sharp lower edge). shader from aurora, earth calm removed
  const auroraMat = new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aR; // arc length, v (0 base, 1 top), s (0..1 along)
      attribute vec4 aK; // seed, intensity, path normal xz
      varying vec3 vR; varying vec2 vK;
      void main(){
        vR = aR; vK = aK.xy;
        vec3 p = position;
        float w = sin(aR.x * 0.06 + uTime * 0.05 + aK.x) * 1.6 + sin(aR.x * 0.19 - uTime * 0.07 + aK.x * 3.0) * 0.5;
        p.xz += aK.zw * w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uLow; uniform vec3 uHigh; uniform float uWarm;
      uniform vec2 uRes; uniform float uCalm; uniform float uCalmX; uniform float uDim; uniform float uTopCalm;
      uniform vec3 uStreak; uniform float uStreakAt; uniform float uStreakAmt; uniform vec3 uName;
      varying vec3 vR; varying vec2 vK;
      ${NOISE}
      void main(){
        float t = uTime, u = vR.x, v = vR.y, s = vR.z;
        float sd = vK.x;
        // per-ray base: each ray ends at its own height (varies along x), fades into open sky; no edge line
        float edge = 0.03 + 0.05 * n1(u * 0.09 + t * 0.03 + sd) + 0.045 * n1(u * 1.3 - t * 0.04 + sd * 2.0) + 0.03 * n1(u * 6.0 + sd * 4.0);
        float above = smoothstep(edge - 0.06, edge + 0.035, v);
        float dv = max(v - edge, 0.0);
        float r0 = n1(u * 0.45 + t * 0.035 + sd * 7.0);
        float r1 = n1(u * 3.1 - t * 0.09 + sd * 3.0);
        float r2 = n1(u * 9.0 + t * 0.14 + sd);
        float r3 = n1(u * 27.0 - t * 0.07 + sd * 5.0);
        float rays = smoothstep(0.12, 0.85, r0) * (0.12 + 0.88 * r1 * r1) * (0.3 + 0.7 * r2 * r2) * (0.6 + 0.4 * r3);
        float top = 0.18 + 0.7 * n1(u * 4.0 + sd * 11.0 - t * 0.04) * (0.5 + 0.5 * r0);
        float tall = 1.0 - smoothstep(top * 0.4, top, dv);
        float foot = exp(-dv * 16.0) * rays; // glow at each ray's own foot, broken like the rays
        float body = rays * (exp(-dv * 4.5) * 1.1 + exp(-dv * 1.6) * 0.4 * tall);
        float ends = smoothstep(0.0, 0.12, s) * smoothstep(1.0, 0.8, s);
        float gap = 0.15 + 0.85 * smoothstep(0.2, 0.6, n1(u * 0.03 + sd * 13.0 + t * 0.008)); // breaks the curtain into segments
        float I = above * (foot * 0.8 + body * 1.4) * ends * gap * vK.y;
        vec3 c = mix(uLow, uHigh, smoothstep(0.0, 0.14, dv) * 0.85);
        vec3 rose = vec3(1.0, 0.74, 0.76);
        float wn = smoothstep(0.35, 0.8, n1(u * 0.09 + sd * 5.0 + t * 0.01));
        c = mix(c, rose, min(1.0, uWarm * 1.3 * (0.4 + 0.6 * wn)) * smoothstep(top * 0.2, top * 0.75, dv));
        c = mix(c, vec3(0.93, 0.92, 1.0), 0.12);
        // tone streaks: a share of single rays, thin and crisp, at base / crown / whole ray
        float sx = u * 1.4 + sd * 17.0;
        float pick = step(1.0 - uStreakAmt, h1(floor(sx) + sd * 31.0));
        float base = uStreakAt < 0.5 ? 1.0 : 0.0, crown = uStreakAt > 0.5 && uStreakAt < 1.5 ? 1.0 : 0.0;
        float thin = mix(1.0 - smoothstep(0.1, 0.24, abs(fract(sx) - 0.5)), 1.0, base); // base: every ray in the cell
        float place = base > 0.5 ? 1.0 - smoothstep(0.03, 0.055, dv) : (crown > 0.5 ? smoothstep(top * 0.2, top * 0.7, dv) : 1.0); // base: crisp band on the tips
        float sk = pick * thin * place * smoothstep(0.03, 0.2, rays);
        c = mix(c, uStreak, sk);
        I *= 1.0 + sk * (0.9 + crown * 1.8 + base * 1.2); // crowns sit where the body is dim
        float x = gl_FragCoord.x / uRes.x;
        float calm = mix(1.0, 0.18 + 0.82 * smoothstep(uCalmX - 0.18, uCalmX + 0.16, x), uCalm);
        float yt = 1.0 - gl_FragCoord.y / uRes.y; // 0 top
        calm *= 1.0 - uTopCalm * 0.85 * (1.0 - smoothstep(0.2, 0.36, yt)); // calm sky behind the strip numerals
        calm *= 1.0 - uName.z * 0.82 * smoothstep(uName.x - 0.16, uName.x, yt) * (1.0 - smoothstep(uName.y, uName.y + 0.06, yt)); // quiet sky around the name: the ribbon owns it
        vec3 o = c * I * 2.0 * calm * uDim;
        gl_FragColor = vec4(1.0 - exp(-o), 1.0);
      }`,
  });

  // ribbons: [az0 deg, dist0, az1 deg, dist1, base height, curtain height, fold amp, seed, intensity]
  // spread from left of the hero view to right of the end of the work pan
  const ribbons: number[][] = [
    [-58, 210, 2, 128, 30, 62, 18, 0.3, 0.8],
    [-6, 118, 42, 84, 26, 48, 14, 1.7, 1.0],
    [30, 190, 92, 120, 32, 58, 18, 2.9, 0.9],
  ];
  const far: THREE.Mesh[] = [];
  function ribbon([a0, d0, a1, d1, hb, ht, amp, seed, inten]: number[]) {
    const x0 = Math.sin(a0 * D2R) * d0, z0 = -Math.cos(a0 * D2R) * d0;
    const x1 = Math.sin(a1 * D2R) * d1, z1 = -Math.cos(a1 * D2R) * d1;
    const N = 480;
    const p = new Float32Array((N + 1) * 2 * 3), r = new Float32Array((N + 1) * 2 * 3), k = new Float32Array((N + 1) * 2 * 4);
    const idx: number[] = [];
    const L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
    let arc = 0, px = 0, pz = 0;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const f = (Math.sin(s * 9.0 + seed) * 0.65 + Math.sin(s * 23.0 + seed * 2) * 0.35) * amp * (0.55 + 0.45 * Math.sin(s * 3.1 + seed * 5));
      const x = x0 + (x1 - x0) * s + nx * f, z = z0 + (z1 - z0) * s + nz * f;
      const hs = hb * (1 + 0.22 * Math.sin(s * 6.3 + seed * 2) + 0.12 * Math.sin(s * 15 + seed)); // base rises and dips along the fold
      if (i) arc += Math.hypot(x - px, z - pz);
      px = x; pz = z;
      p.set([x, hs - ht * 0.1, z, x, hs + ht, z], i * 6);
      r.set([arc, -0.1, s, arc, 1, s], i * 6);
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
    return m;
  }
  for (const r of ribbons) far.push(ribbon(r));
  const behind = [skyDome, ...far, ...scene.children.filter((o) => o instanceof THREE.Points)];

  // weave: silk ribbons in camera space, wound round the name plane (view depth uPlane)
  scene.add(camera);
  const weave = createWeave(uni, mobile);
  weave.meshes.forEach((m) => camera.add(m));

  return {
    resize(w: number, h: number) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      uni.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
    },
    setDpr(d: number) { renderer.setPixelRatio(d); uni.uDpr.value = d; uni.uRes.value.set(renderer.domElement.width, renderer.domElement.height); },
    // pitch, yaw in degrees (yaw + = pan right)
    setView(pitch: number, yaw: number) {
      camera.rotation.set(pitch * D2R, -yaw * D2R, 0);
      camera.updateMatrixWorld();
    },
    setLook(p: Palette, calm: number, calmX: number, dim: number, topCalm = 0) {
      uni.uTopCalm.value = topCalm;
      uni.uLow.value.copy(p.low); uni.uHigh.value.copy(p.high); uni.uWarm.value = p.warm;
      uni.uCalm.value = calm; uni.uCalmX.value = calmX; uni.uDim.value = dim;
    },
    render(t: number) { uni.uTime.value = t; renderer.render(scene, camera); },
    // name box in viewport px + fade; k 0 drops the ribbons and the sky calm
    setWeave(box: { x0: number; x1: number; y0: number; y1: number }, k: number, t: number) {
      const H = uni.uRes.value.y / uni.uDpr.value, W = uni.uRes.value.x / uni.uDpr.value;
      uni.uName.value.set(box.y0 / H, box.y1 / H, k);
      uni.uNearK.value = k;
      weave.update(box, W, H, camera, uni.uPlane.value, t, k > 0.001);
    },
    // one half of the ribbons alone on a clear canvas (1 front, 2 back); caller copies it (drawImage) before render()
    renderNear(t: number, mode: 1 | 2) {
      uni.uTime.value = t; uni.uNear.value = mode;
      behind.forEach((o) => (o.visible = false));
      renderer.setClearColor(0x000000, 0);
      renderer.render(scene, camera);
      renderer.setClearColor(0x070a18, 1);
      behind.forEach((o) => (o.visible = true));
      uni.uNear.value = 0;
      return renderer.domElement;
    },
  };
}
export type DriftScene = ReturnType<typeof createScene>;
