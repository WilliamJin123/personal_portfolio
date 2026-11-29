// the planet: terrain, landmarks, light, camera path. one renderer, alpha canvas over a CSS fog
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, perlin } from './noise';
import { BUILDERS, HEIGHTS, type Landmark, type Mats } from './landmarks';
import { ACCENT, HERO_BG, type Stop } from './picks';

const E = THREE.MathUtils.degToRad(64); // view elevation a landmark sits at
const D = new THREE.Vector3(0, Math.sin(E), Math.cos(E));
const FLOOR = -0.1;
const AMP = 0.075;
const SCALE = 1.18; // landmark scale
const TAN = Math.tan(THREE.MathUtils.degToRad(16)); // half vertical fov
const rad = THREE.MathUtils.degToRad;
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const qx = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);
const qy = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
const dirOf = (s: Stop) => new THREE.Vector3(Math.cos(rad(s.lat)) * Math.sin(rad(s.lon)), Math.sin(rad(s.lat)), Math.cos(rad(s.lat)) * Math.cos(rad(s.lon)));

function terrain(n: THREE.Vector3, sites: THREE.Vector3[], siteH: number[]) {
  let e = fbm(n.x * 1.3 + 3, n.y * 1.3, n.z * 1.3, 5) * 1.05;
  const ridge = 1 - Math.abs(perlin(n.x * 2.6 + 9, n.y * 2.6, n.z * 2.6));
  e += Math.pow(ridge, 4) * 0.22 - 0.08;
  // flat basins, soft shore
  if (e < FLOOR + 0.03) e = FLOOR + ss(FLOOR - 0.03, FLOOR + 0.03, e) * 0.03;
  // plateaus under landmarks
  for (let i = 0; i < sites.length; i++) {
    const a = Math.acos(Math.min(1, n.dot(sites[i])));
    const w = ss(0.27, 0.17, a);
    if (w > 0) e = e + (siteH[i] - e) * w;
  }
  return e;
}

export function createScene(canvas: HTMLCanvasElement, stops: Stop[], mobile: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 40);

  // light: hemisphere fill + one shadowed key
  const hemi = new THREE.HemisphereLight(0xffffff, 0x9a9084, 2.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -1.25, right: 1.25, top: 1.25, bottom: -1.25, near: 0.5, far: 8 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xffffff, 0.55); // from the viewer, no shadow
  scene.add(fill, fill.target);

  // materials: one clay family, one accent
  const uHaze = { value: new THREE.Color(HERO_BG[0]) };
  const clay = new THREE.MeshStandardMaterial({ color: 0xf3f0ea, roughness: 0.85 });
  const clay2 = new THREE.MeshStandardMaterial({ color: 0xdcd6cc, roughness: 0.9 });
  const M: Mats = {
    clay, clay2,
    accent: new THREE.MeshBasicMaterial({ color: ACCENT }),
    line: new THREE.LineBasicMaterial({ color: 0x2a2826, transparent: true, opacity: 0.5 }),
    dash: new THREE.LineDashedMaterial({ color: 0x2a2826, dashSize: 0.006, gapSize: 0.005, transparent: true, opacity: 0.6 }),
    lineAccent: new THREE.LineBasicMaterial({ color: ACCENT }),
  };

  // planet
  const sites = stops.map(dirOf);
  const siteH = sites.map((s) => Math.max(FLOOR + 0.035, fbm(s.x * 1.3 + 3, s.y * 1.3, s.z * 1.3, 3) * 0.9) + 0.01);
  let geo: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, mobile ? 48 : 72);
  geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
  geo = mergeVertices(geo);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const hAttr = new Float32Array(pos.count), col = new Float32Array(pos.count * 3);
  const n = new THREE.Vector3();
  const low = new THREE.Color(0xd6cfc3), high = new THREE.Color(0xf6f3ee), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(pos, i).normalize();
    const e = terrain(n, sites, siteH);
    hAttr[i] = e;
    pos.setXYZ(i, n.x * (1 + e * AMP), n.y * (1 + e * AMP), n.z * (1 + e * AMP));
    c.copy(low).lerp(high, ss(FLOOR, 0.25, e));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('aH', new THREE.BufferAttribute(hAttr, 1));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const ground = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  ground.onBeforeCompile = (sh) => {
    sh.uniforms.uHaze = uHaze;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aH; varying float vH; varying vec3 vWN; varying vec3 vWP;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvH = aH; vWN = normalize(mat3(modelMatrix) * objectNormal); vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uHaze; varying float vH; varying vec3 vWN; varying vec3 vWP;')
      .replace('#include <dithering_fragment>', `
        // contour lines, skipped on basin floors
        float cl = vH * 24.0; float w = fwidth(cl);
        float dd = min(fract(cl), 1.0 - fract(cl));
        float ln = (1.0 - smoothstep(0.0, w * 1.1, dd)) * smoothstep(${(FLOOR + 0.035).toFixed(3)}, ${(FLOOR + 0.06).toFixed(3)}, vH);
        ln *= 1.0 - smoothstep(0.12, 0.35, w); // dense far contours fade
        gl_FragColor.rgb *= 1.0 - ln * 0.12;
        // haze at the limb
        float fr = pow(1.0 - max(dot(normalize(vWN), normalize(cameraPosition - vWP)), 0.0), 2.6);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, fr * 0.8);
        #include <dithering_fragment>`);
  };
  const planet = new THREE.Group();
  const world = new THREE.Mesh(geo, ground);
  world.receiveShadow = world.castShadow = true;
  planet.add(world);
  scene.add(planet);

  // atmosphere: back-face shell, soft rim
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(1.16, 64, 48),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false,
      uniforms: { uColor: uHaze, uK: { value: 1.0 } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 uColor; uniform float uK; varying vec3 vN; varying vec3 vV; void main(){ float nz = abs(dot(normalize(vN), normalize(vV))); float a = pow(clamp(nz/0.5,0.,1.), 2.4) * uK; gl_FragColor = vec4(mix(uColor, vec3(1.), .55), a); }',
    }),
  );
  scene.add(shell);

  // landmarks
  const marks: { lm: Landmark; q: THREE.Quaternion; top: THREE.Object3D }[] = stops.map((s, i) => {
    const lm = BUILDERS[s.id](M);
    const q = qx(rad(s.lat) - E).multiply(qy(-rad(s.lon)));
    const inv = q.clone().invert();
    const view = qx(Math.PI / 2 - E).multiply(qy(s.side * 0.42));
    lm.group.quaternion.copy(inv).multiply(view);
    lm.group.position.copy(sites[i]).multiplyScalar(1 + siteH[i] * AMP - 0.002);
    lm.group.scale.setScalar(SCALE);
    planet.add(lm.group);
    const top = new THREE.Object3D(); top.position.set(0, 0.16, 0); lm.group.add(top);
    return { lm, q, top };
  });

  // palette per stop, CSS fog is the backdrop
  const bgs = [HERO_BG, ...stops.map((s) => s.bg), HERO_BG].map(([a, b]) => [new THREE.Color(a), new THREE.Color(b)]);
  const suns = [new THREE.Vector3(-0.6, 0.7, 0.5), ...stops.map((s) => new THREE.Vector3(...s.sun)), new THREE.Vector3(-0.6, 0.7, 0.5)].map((v) => v.normalize());
  const warms = [0.4, ...stops.map((s) => s.warm), 0.4];
  const cool = new THREE.Color(0xf2f5ff), warm = new THREE.Color(0xfff0dc);

  // camera fit
  let aspect = 1;
  const far = () => Math.max(6.6, 1.32 / (Math.tan(rad(16)) * aspect));

  const qHero = (t: number) => qx(0.38).multiply(qy(t * 0.05 + 0.6));
  const tmpQ = new THREE.Quaternion(), camP = new THREE.Vector3(), look = new THREE.Vector3();
  const bg0 = new THREE.Color(), bg1 = new THREE.Color(), sunV = new THREE.Vector3();

  // frame each landmark by its height: centre at ~1/3 from top, whole form in view
  const dirV = new THREE.Vector3();
  let bias = 0.34; // landmark above centre, room for the title
  function closeCam(i: number, out: THREE.Vector3, lk: THREE.Vector3, pull = 0) {
    const s = stops[i], h = HEIGHTS[s.id] * SCALE;
    const hh = Math.max(h * 1.55, (aspect < 1 ? 0.3 : 0.55) / aspect, 0.3) * (1 + pull);
    const dd = hh / TAN;
    lk.copy(D).add(new THREE.Vector3(0, h / 2 - bias * hh, 0));
    dirV.set(s.side * 0.26 * Math.min(1, aspect), Math.min(0.42, Math.max(0.12, 0.42 - h)), 1).normalize();
    out.copy(lk).addScaledVector(dirV, dd);
  }
  function farCam(out: THREE.Vector3, lk: THREE.Vector3, k = 1, lift = 0) {
    out.set(0, 0.2, far() * k);
    lk.set(0, -0.4 * k + lift, 0);
  }

  const a = new THREE.Vector3(), b = new THREE.Vector3(), la = new THREE.Vector3(), lb = new THREE.Vector3();
  const N = stops.length;

  // e: 0 hero, 1..N landmarks, N+1 pulled back. eased with holds by caller
  function setState(e: number, t: number) {
    const k = Math.min(N + 1, Math.max(0, e));
    const i0 = Math.floor(k), u = k - i0;
    if (k <= 1) {
      tmpQ.slerpQuaternions(qHero(t), marks[0].q, ss(0, 1, k));
      farCam(a, la); closeCam(0, b, lb);
      const ve = 1 - Math.pow(1 - k, 2.2);
      camP.lerpVectors(a, b, ve); look.lerpVectors(la, lb, ve);
    } else if (k < N || (k === N && u === 0)) {
      const j = i0 - 1;
      const nx = Math.min(N - 1, j + 1);
      tmpQ.slerpQuaternions(marks[j].q, marks[nx].q, u);
      const pull = Math.sin(Math.PI * u) * 0.9;
      closeCam(j, a, la, pull); closeCam(nx, b, lb, pull);
      camP.lerpVectors(a, b, u); look.lerpVectors(la, lb, u);
    } else {
      const u = k - N;
      tmpQ.slerpQuaternions(marks[N - 1].q, qHero(t + 2), u);
      closeCam(N - 1, a, la); farCam(b, lb, 1.3, 0.02);
      const ve = u * u * (3 - 2 * u);
      camP.lerpVectors(a, b, ve); look.lerpVectors(la, lb, ve);
    }
    planet.quaternion.copy(tmpQ);
    camera.position.copy(camP);
    camera.lookAt(look);

    // palette + light
    const pi = Math.min(N + 1, i0 + 1), pu = ss(0.1, 0.9, u);
    bg0.copy(bgs[i0][0]).lerp(bgs[pi][0], pu);
    bg1.copy(bgs[i0][1]).lerp(bgs[pi][1], pu);
    uHaze.value.copy(bg0);
    sunV.copy(suns[i0]).lerp(suns[pi], pu).normalize();
    const wv = warms[i0] + (warms[pi] - warms[i0]) * pu;
    sun.color.copy(cool).lerp(warm, wv);
    // sun is camera-relative: keep key light from the viewer's side
    const camQ = camera.quaternion;
    sun.position.copy(sunV).applyQuaternion(camQ).multiplyScalar(4);
    fill.position.copy(camera.position);
    hemi.color.copy(bg0).lerp(cool, 0.4);
    hemi.groundColor.copy(bg1).multiplyScalar(0.62);

    const dt = 1 / 60;
    for (const m of marks) m.lm.tick(t, dt);
    return { bg0, bg1 };
  }

  function resize(w: number, h: number) {
    aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  const pv = new THREE.Vector3(), nv = new THREE.Vector3(), cv = new THREE.Vector3();
  // screen position of each landmark + whether it faces the camera
  function project(i: number, w: number, h: number) {
    const m = marks[i];
    m.top.getWorldPosition(pv);
    nv.copy(sites[i]).applyQuaternion(planet.quaternion);
    cv.copy(camera.position).sub(pv).normalize();
    const facing = nv.dot(cv);
    pv.project(camera);
    return { x: (pv.x * 0.5 + 0.5) * w, y: (-pv.y * 0.5 + 0.5) * h, facing };
  }

  return {
    renderer, setState, resize, project,
    render: () => renderer.render(scene, camera),
    setDpr: (d: number) => renderer.setPixelRatio(d),
    setBias: (b: number) => { bias = b; },
    dispose: () => renderer.dispose(),
  };
}
export type PlanetScene = ReturnType<typeof createScene>;
