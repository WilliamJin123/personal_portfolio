// sky, stars, aurora curtains, earth. one renderer. sky objects ride a group centred on the camera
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
const dirOf = (az: number, alt: number) => new THREE.Vector3(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));

export function createScene(canvas: HTMLCanvasElement, mobile: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x070a18, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const FOV = 36;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 400);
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
        c += uLow * 0.075 * exp(-max(e, 0.0) * 7.0) * uDim;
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

  // aurora: curtains as tall ribbons, shaded per pixel (rays, sharp lower edge)
  const auroraMat = new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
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
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uLow; uniform vec3 uHigh; uniform float uWarm;
      uniform vec2 uRes; uniform float uCalm; uniform float uCalmX; uniform float uDim;
      varying vec3 vR; varying vec2 vK;
      ${NOISE}
      void main(){
        float u = vR.x, v = vR.y, s = vR.z, t = uTime;
        float sd = vK.x;
        // lower edge: near flat, slow drift, sharp
        float edge = 0.01 + 0.014 * n1(u * 0.12 + t * 0.03 + sd) + 0.006 * n1(u * 0.7 - t * 0.05);
        float fw = max(fwidth(v), 1e-4);
        float above = smoothstep(edge - fw * 0.5, edge + fw * 1.2, v);
        float dv = max(v - edge, 0.0), db = max(edge - v, 0.0);
        // rays: vertical in world, several scales
        float r0 = n1(u * 0.55 + t * 0.035 + sd * 7.0);
        float r1 = n1(u * 3.1 - t * 0.09 + sd * 3.0);
        float r2 = n1(u * 9.0 + t * 0.14 + sd);
        float r3 = n1(u * 27.0 - t * 0.07 + sd * 5.0);
        float rays = smoothstep(0.2, 0.9, r0) * (0.12 + 0.88 * r1 * r1) * (0.3 + 0.7 * r2 * r2) * (0.6 + 0.4 * r3);
        // ragged ray tops
        float top = 0.18 + 0.7 * n1(u * 4.0 + sd * 11.0 - t * 0.04) * (0.5 + 0.5 * r0);
        float tall = 1.0 - smoothstep(top * 0.4, top, dv);
        float lit = 0.2 + 0.8 * smoothstep(0.1, 0.8, r0);
        float line = exp(-dv * 45.0) * lit;
        float px = abs(v - edge) / fw;
        float fringe = exp(-px * px * 0.6) * lit; // 1-2 px bright border at any distance
        float skirt = exp(-db * 26.0) * smoothstep(-0.14, -0.06, v) * (0.3 + 0.7 * lit); // fade down into the sky, no dark shelf
        float body = rays * (exp(-dv * 5.0) * 1.1 + exp(-dv * 1.6) * 0.4 * tall);
        float ends = smoothstep(0.0, 0.12, s) * smoothstep(1.0, 0.8, s);
        float I = (above * (line * 0.6 + body) + fringe * 0.9 + (1.0 - above) * skirt * 0.24) * ends * vK.y;
        // colour: pastel low at the edge, high aloft, peach-rose at the tops
        vec3 c = mix(uLow, uHigh, smoothstep(0.0, 0.12, dv) * 0.85 + (1.0 - above) * 0.45);
        vec3 rose = vec3(1.0, 0.74, 0.72);
        float wn = smoothstep(0.35, 0.8, n1(u * 0.09 + sd * 5.0 + t * 0.01));
        c = mix(c, rose, min(1.0, uWarm * 1.3 * (0.4 + 0.6 * wn)) * smoothstep(top * 0.2, top * 0.75, dv));
        c = mix(c, vec3(0.93, 0.92, 1.0), 0.12); // pastel, not neon
        c = mix(c, vec3(1.0), clamp(fringe * 0.5 + exp(-dv * 60.0) * above * 0.2, 0.0, 0.6)); // crisp edge, near white
        // calm the text side of the screen
        float x = gl_FragCoord.x / uRes.x;
        float calm = mix(1.0, 0.14 + 0.86 * smoothstep(uCalmX - 0.16, uCalmX + 0.14, x), uCalm);
        vec3 o = c * I * 1.5 * calm * uDim;
        gl_FragColor = vec4(1.0 - exp(-o), 1.0); // soft clip: pastel, then white
      }`,
  });

  // ribbons: a path in the horizon plane, lower edge at a fixed height (near parts sit higher in the sky)
  // [x0, z0, x1, z1, base height, curtain height, fold amp, seed, intensity]
  const ribbons: number[][] = [
    [42, -20, -110, -175, 10, 44, 26, 0.3, 1.0], // main sweep: high right, low left
  ];
  const auroraGroup = new THREE.Group();
  sky.add(auroraGroup);
  let hzAlt = 0;
  function buildAurora(hz: number) {
    hzAlt = hz;
    auroraGroup.clear();
    auroraGroup.rotation.x = hz;
    for (const [x0, z0, x1, z1, hb, ht, amp, seed, inten] of ribbons) {
      const N = 480;
      const p = new Float32Array((N + 1) * 2 * 3), r = new Float32Array((N + 1) * 2 * 3), k = new Float32Array((N + 1) * 2 * 4);
      const idx: number[] = [];
      const L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
      let arc = 0, px = 0, pz = 0;
      for (let i = 0; i <= N; i++) {
        const s = i / N;
        const f = (Math.sin(s * 9.0 + seed) * 0.65 + Math.sin(s * 23.0 + seed * 2) * 0.35) * amp * (0.55 + 0.45 * Math.sin(s * 3.1 + seed * 5));
        const x = x0 + (x1 - x0) * s + nx * f, z = z0 + (z1 - z0) * s + nz * f;
        if (i) arc += Math.hypot(x - px, z - pz);
        px = x; pz = z;
        p.set([x, hb - ht * 0.14, z, x, hb + ht, z], i * 6);
        r.set([arc, -0.14, s, arc, 1, s], i * 6);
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
      auroraGroup.add(m);
    }
  }

  // earth: dark, faint land relief and contours, lit rim from the aurora
  const earthMat = new THREE.ShaderMaterial({
    uniforms: { ...uni, uSpin: { value: 0 }, uL: { value: new THREE.Vector3(0, 0.62, -1).normalize() } },
    vertexShader: /* glsl */ `
      uniform float uSpin;
      varying vec3 vObj; varying vec3 vN; varying vec3 vW;
      void main(){
        float c = cos(uSpin), s = sin(uSpin);
        vObj = vec3(c * position.x + s * position.z, position.y, -s * position.x + c * position.z);
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLow; uniform vec3 uHigh; uniform vec3 uL; uniform float uDim;
      varying vec3 vObj; varying vec3 vN; varying vec3 vW;
      ${NOISE}
      float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * snoise(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }
      void main(){
        vec3 n = normalize(vObj);
        float h = fbm(n * 1.7 + vec3(3.1, 0.4, 1.9)) + 0.12 * snoise(n * 9.0);
        float sea = 0.02;
        float fh = max(fwidth(h), 1e-5);
        float land = smoothstep(sea - fh, sea + fh, h);
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        // bump from screen derivatives of h
        vec3 dpx = dFdx(vW), dpy = dFdy(vW);
        float dhx = dFdx(h), dhy = dFdy(h);
        vec3 r1 = cross(dpy, N), r2 = cross(N, dpx);
        float det = dot(dpx, r1);
        vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
        vec3 Nb = normalize(abs(det) * N - grad * 0.06 * land);
        float dif = max(dot(Nb, uL), 0.0);
        float ndv = max(dot(N, V), 0.0);
        vec3 seaC = vec3(0.018, 0.022, 0.058);
        vec3 landC = vec3(0.04, 0.046, 0.098);
        vec3 c = mix(seaC, landC, land);
        c += uLow * dif * dif * 0.14 * (0.4 + 0.6 * land);
        // coastline + contours, hairline, brighter toward the lit rim
        float coast = 1.0 - smoothstep(0.6, 1.6, abs(h - sea) / fh);
        float cv = (h - sea) * 9.0; float fc = max(fwidth(cv), 1e-5);
        float cont = (1.0 - smoothstep(0.5, 1.4, abs(fract(cv + 0.5) - 0.5) / fc)) * land;
        float fade = smoothstep(0.85, 0.15, ndv) * (1.0 - smoothstep(0.25, 0.6, fc));
        float lit = 0.25 + 0.75 * smoothstep(-0.1, 0.7, dot(N, uL));
        c += mix(uLow, vec3(1.0), 0.2) * coast * 0.20 * lit * (0.35 + 0.65 * fade);
        c += uHigh * cont * 0.06 * lit * fade;
        // rim: fresnel glow on the aurora side + a crisp limb line
        float fr = pow(1.0 - ndv, 4.0) * smoothstep(-0.3, 0.6, dot(N, uL));
        c += mix(uLow, uHigh, 0.25) * fr * 0.55;
        float px = ndv / max(fwidth(ndv), 1e-5);
        float limb = 1.0 - smoothstep(0.6, 2.2, px);
        c += mix(uLow, vec3(1.0), 0.35) * limb * 0.85 * smoothstep(-0.5, 0.4, dot(N, uL));
        gl_FragColor = vec4(c * mix(1.0, uDim, 0.4), 1.0);
      }`,
  });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, mobile ? 160 : 256, mobile ? 80 : 128), earthMat);
  scene.add(earth);

  // camera framing: earth limb radius ~ k * width
  const base = new THREE.Vector3();
  let W = 1, H = 1, pitch0 = 0, hzElev = 0;
  const tanH = Math.tan((FOV / 2) * D2R);
  const ELEV = 13 * D2R; // look down onto the top a little
  function frame() {
    const aspect = W / H;
    const k = aspect < 0.8 ? 0.84 : 0.9; // limb radius as a share of width
    // limb radius in px = (1/depth)/tanH * H/2  =>  depth
    const depth = H / 2 / (tanH * k * W);
    const d = depth + 0.3;
    base.set(0, Math.sin(ELEV) * d, Math.cos(ELEV) * d);
    // limb top point and its elevation from the camera
    const top = limbPoint(0);
    const rel = top.clone().sub(base);
    hzElev = Math.atan2(rel.y, Math.hypot(rel.x, rel.z));
    const want = aspect < 0.8 ? 0.62 : 0.57; // summit at this share of height
    pitch0 = hzElev + Math.atan((want - 0.5) * 2 * tanH);
    uni.uHz.value = Math.sin(hzElev);
    sky.position.copy(base);
    buildAurora(hzElev);
  }
  const _c = new THREE.Vector3(), _t = new THREE.Vector3(), _x = new THREE.Vector3(1, 0, 0);
  function limbPoint(a: number, out = new THREE.Vector3()) {
    const d = base.length(); _c.copy(base).normalize();
    const rl = Math.sqrt(Math.max(0, 1 - 1 / (d * d)));
    _t.set(0, 1, 0).addScaledVector(_c, -_c.y).normalize();
    return out.copy(_c).multiplyScalar(1 / d).addScaledVector(_t, Math.cos(a) * rl).addScaledVector(_x, Math.sin(a) * rl);
  }

  const v = new THREE.Vector3();
  const project = (p: THREE.Vector3) => { v.copy(p).project(camera); return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, z: v.z }; };
  const tmp = new THREE.Vector3();
  const hc = new THREE.PerspectiveCamera(FOV, 1, 0.05, 400); hc.rotation.order = 'YXZ';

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
    setView(tilt: number, px: number, py: number, spin: number) {
      const d = base.length();
      camera.position.copy(base).add(tmp.set(px * 0.05 * d * 0.3, -py * 0.02 * d * 0.3, 0));
      camera.rotation.set(pitch0 + tilt - py * 0.012, -px * 0.02, 0);
      camera.updateMatrixWorld();
      earthMat.uniforms.uSpin.value = spin;
    },
    setLook(p: Palette, calm: number, calmX: number, dim: number) {
      uni.uLow.value.copy(p.low); uni.uHigh.value.copy(p.high); uni.uWarm.value = p.warm;
      uni.uCalm.value = calm; uni.uCalmX.value = calmX; uni.uDim.value = dim;
    },
    render(t: number) { uni.uTime.value = t; renderer.render(scene, camera); },
    project,
    // screen point + tangent angle on the earth's visible edge
    limb(a: number) {
      const p = project(limbPoint(a, tmp));
      const q = project(limbPoint(a + 0.002, tmp));
      return { x: p.x, y: p.y, ang: Math.atan2(q.y - p.y, q.x - p.x) };
    },
    // a sky direction (az, alt from the hero horizon, radians) to screen
    sky(az: number, alt: number) {
      const p = project(tmp.copy(dirOf(az, alt + hzAlt)).multiplyScalar(200).add(sky.position));
      return { ...p, on: p.z < 1 };
    },
    // hero screen fraction -> sky screen point under the current camera
    hero(fx: number, fy: number) {
      hc.aspect = W / H; hc.updateProjectionMatrix();
      hc.position.copy(base); hc.rotation.set(pitch0, 0, 0); hc.updateMatrixWorld();
      tmp.set(fx * 2 - 1, 1 - fy * 2, 0.5).unproject(hc).sub(base).normalize().multiplyScalar(200).add(base);
      return project(tmp);
    },
    get pitch0() { return pitch0; },
  };
}
export type AuroraScene = ReturnType<typeof createScene>;
