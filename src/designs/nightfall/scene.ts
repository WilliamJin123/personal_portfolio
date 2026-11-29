// night planet: sky pass, then terrain + landmarks. one renderer, opaque canvas
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, perlin } from './noise';
import { BUILDERS, HEIGHTS, type Landmark, type Mats } from './landmarks';
import { HERO_LAT, HERO_LON, HERO_SKY, LILAC, MINT, PEACH, type Stop } from './picks';
import { createSky } from './sky';

const E = THREE.MathUtils.degToRad(64); // view elevation a landmark sits at
const D = new THREE.Vector3(0, Math.sin(E), Math.cos(E));
const FLOOR = -0.1;
const AMP = 0.075;
const SCALE = 1.18;
const TAN = Math.tan(THREE.MathUtils.degToRad(16)); // half vertical fov
const HERO_H = 0.05; // plateau the observer stands on
const R0 = 1 + HERO_H * AMP;
const rad = THREE.MathUtils.degToRad;
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const qx = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);
const qy = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
const dirLL = (lat: number, lon: number) => new THREE.Vector3(Math.cos(rad(lat)) * Math.sin(rad(lon)), Math.sin(rad(lat)), Math.cos(rad(lat)) * Math.cos(rad(lon)));
const HERO = dirLL(HERO_LAT, HERO_LON);

function terrain(n: THREE.Vector3, sites: THREE.Vector3[], siteH: number[]) {
  let e = fbm(n.x * 1.3 + 3, n.y * 1.3, n.z * 1.3, 5) * 1.05;
  const ridge = 1 - Math.abs(perlin(n.x * 2.6 + 9, n.y * 2.6, n.z * 2.6));
  e += Math.pow(ridge, 4) * 0.22 - 0.08;
  if (e < FLOOR + 0.03) e = FLOOR + ss(FLOOR - 0.03, FLOOR + 0.03, e) * 0.03;
  for (let i = 0; i < sites.length; i++) {
    const a = Math.acos(Math.min(1, n.dot(sites[i])));
    const w = ss(0.27, 0.17, a);
    if (w > 0) e = e + (siteH[i] - e) * w;
  }
  // wide flat cap: a clean horizon arc for the observer
  const ah = Math.acos(Math.min(1, n.dot(HERO)));
  const wh = ss(0.5, 0.26, ah);
  if (wh > 0) e = e + (HERO_H - e) * wh;
  return e;
}

export function createScene(canvas: HTMLCanvasElement, stops: Stop[], mobile: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.autoClear = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const sky = createSky(mobile);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.02, 40);

  // light: dim night fill, lilac moon key (shadowed), peach rim from below the horizon
  const hemi = new THREE.HemisphereLight(0x464a70, 0x0a0b16, 1.4);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xd9d0ff, 2.6);
  moon.castShadow = true;
  moon.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(moon.shadow.camera, { left: -1.25, right: 1.25, top: 1.25, bottom: -1.25, near: 0.5, far: 8 });
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.012;
  moon.shadow.radius = 2;
  scene.add(moon, moon.target);
  const rim = new THREE.DirectionalLight(0xffc6aa, 1.4);
  scene.add(rim, rim.target);

  const uRim = { value: new THREE.Color(0xffd2bc) }, uRimP = { value: 10 }, uRimK = { value: 0.7 };
  // landmark kits: lilac or mint body light, peach accents; shared accent mats
  const accent = new THREE.MeshBasicMaterial({ color: PEACH }), lineAccent = new THREE.LineBasicMaterial({ color: PEACH });
  const white = new THREE.Color(0xffffff);
  const kit = (hex: number): Mats => {
    const t = new THREE.Color(hex);
    return {
      clay: new THREE.MeshStandardMaterial({ color: t.clone().lerp(white, 0.2), emissive: t.clone().multiplyScalar(0.26), roughness: 0.5, metalness: 0.05 }),
      clay2: new THREE.MeshStandardMaterial({ color: t.clone().multiplyScalar(0.42), emissive: t.clone().multiplyScalar(0.07), roughness: 0.75 }),
      accent, lineAccent,
      line: new THREE.LineBasicMaterial({ color: t, transparent: true, opacity: 0.7 }),
      dash: new THREE.LineDashedMaterial({ color: t.clone().lerp(white, 0.4), dashSize: 0.006, gapSize: 0.005, transparent: true, opacity: 0.85 }),
      edge: new THREE.LineBasicMaterial({ color: t.clone().lerp(white, 0.55), transparent: true, opacity: 0.85 }),
    };
  };
  const KITS = [kit(LILAC), kit(MINT)];

  // planet
  const sites = stops.map((s) => dirLL(s.lat, s.lon));
  const siteH = sites.map((s) => Math.max(FLOOR + 0.035, fbm(s.x * 1.3 + 3, s.y * 1.3, s.z * 1.3, 3) * 0.9) + 0.01);
  let geo: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, mobile ? 56 : 84);
  geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
  geo = mergeVertices(geo);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const hAttr = new Float32Array(pos.count), col = new Float32Array(pos.count * 3);
  const n = new THREE.Vector3();
  const low = new THREE.Color(0x121427), high = new THREE.Color(0x2b2e4c), c = new THREE.Color();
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
  const ground = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const uLine = { value: new THREE.Color(0xd9ceff) };
  ground.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = uRim; sh.uniforms.uLine = uLine; sh.uniforms.uRimP = uRimP; sh.uniforms.uRimK = uRimK;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aH; varying float vH; varying vec3 vWN; varying vec3 vWP;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvH = aH; vWN = normalize(mat3(modelMatrix) * objectNormal); vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim; uniform vec3 uLine; uniform float uRimP, uRimK; varying float vH; varying vec3 vWN; varying vec3 vWP;')
      .replace('#include <dithering_fragment>', `
        // contour hairlines, brighter than the ground; none on basin floors
        float cl = vH * 26.0; float w = fwidth(cl);
        float dd = min(fract(cl), 1.0 - fract(cl));
        float ln = (1.0 - smoothstep(0.0, w * 1.05, dd)) * smoothstep(${(FLOOR + 0.035).toFixed(3)}, ${(FLOOR + 0.06).toFixed(3)}, vH);
        ln *= 1.0 - smoothstep(0.14, 0.4, w);
        float major = step(0.5, fract(floor(cl + 0.5) * 0.2 + 0.01)) ;
        gl_FragColor.rgb += uLine * ln * (0.07 + 0.05 * (1.0 - major));
        // fine contours, only up close
        float cf = vH * 130.0; float wf = fwidth(cf);
        float df = min(fract(cf), 1.0 - fract(cf));
        gl_FragColor.rgb += uLine * (1.0 - smoothstep(0.0, wf, df)) * (1.0 - smoothstep(0.12, 0.35, wf)) * 0.03;
        // peach rim at the limb
        float ndv = max(dot(normalize(vWN), normalize(cameraPosition - vWP)), 0.0);
        gl_FragColor.rgb += uRim * pow(1.0 - ndv, uRimP) * uRimK; // hero: soft; landmarks: tight
        #include <dithering_fragment>`);
  };
  const planet = new THREE.Group();
  const world = new THREE.Mesh(geo, ground);
  world.receiveShadow = true; // no terrain self-shadow: blotches at grazing light
  planet.add(world);
  scene.add(planet);

  // atmosphere: thin additive shell, peach toward the hidden sun, lilac elsewhere
  const uSunDir = { value: new THREE.Vector2(0, 1) };
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(1.028, 128, 96),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uPeach: { value: new THREE.Vector3(1, 0.76, 0.64) }, uLilac: { value: new THREE.Vector3(0.78, 0.71, 1) }, uSunDir, uK: { value: 1 }, uW: { value: 0.24 }, uP: { value: 4 } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: `uniform vec3 uPeach, uLilac; uniform vec2 uSunDir; uniform float uK, uW, uP; varying vec3 vN; varying vec3 vV;
        void main(){
          float nz = abs(dot(normalize(vN), normalize(vV)));
          float a = pow(clamp(nz / uW, 0., 1.), uP);
          float toward = smoothstep(-0.3, 1.0, dot(normalize(vN.xy), uSunDir));
          vec3 c = mix(uLilac * 0.5, uPeach, toward);
          gl_FragColor = vec4(c * a * (0.35 + 0.65 * toward) * uK, 1.);
        }`,
    }),
  );
  scene.add(shell);

  // landmarks
  const foot: number[] = [];
  const marks: { lm: Landmark; q: THREE.Quaternion }[] = stops.map((s, i) => {
    const lm = BUILDERS[s.id](KITS[i % 2]);
    const bb = new THREE.Box3().setFromObject(lm.group); // footprint radius, pre-transform
    foot.push(Math.max(-bb.min.x, bb.max.x, -bb.min.z, bb.max.z) * SCALE);
    const q = qx(rad(s.lat) - E).multiply(qy(-rad(s.lon)));
    const inv = q.clone().invert();
    const view = qx(Math.PI / 2 - E).multiply(qy(s.side * 0.42));
    lm.group.quaternion.copy(inv).multiply(view);
    lm.group.position.copy(sites[i]).multiplyScalar(1 + siteH[i] * AMP + 0.003); // plinth top clears the ground
    lm.group.scale.setScalar(SCALE);
    planet.add(lm.group);
    return { lm, q };
  });

  // palettes: sky top/low per state
  const pal = [HERO_SKY, ...stops.map((s) => s.sky), HERO_SKY].map(([a, b]) => [sky.v3(a), sky.v3(b)]);
  const moons = [new THREE.Vector3(0.75, 0.55, 0.35), ...stops.map((s) => new THREE.Vector3(...s.moon)), new THREE.Vector3(0.75, 0.55, 0.35)].map((v) => v.normalize());

  let aspect = 1;
  // hero: camera so the planet's top is the horizon at a set screen height
  const heroQ = new THREE.Quaternion(), heroCamP = new THREE.Vector3(), heroLook = new THREE.Vector3();
  const limbC = new THREE.Vector3(), limbU = new THREE.Vector3(), limbX = new THREE.Vector3(1, 0, 0);
  let heroD = 2;
  function fitHero() {
    const phone = aspect < 1;
    const k = phone ? 1.9 : 1.6; // disc radius in half-widths
    const tanH = TAN * aspect;
    // tan(asin(R/d)) = k * tanH
    const tr = k * tanH;
    heroD = R0 * Math.sqrt(1 + 1 / (tr * tr));
    const al = phone ? 0.42 : 0.32; // camera elevation
    heroCamP.set(0, Math.sin(al) * heroD, Math.cos(al) * heroD);
    const be = Math.acos(R0 / heroD);
    const top = new THREE.Vector3(0, Math.sin(al + be), Math.cos(al + be));
    // limb circle (world): centre, radius, up axis
    limbC.copy(heroCamP).normalize().multiplyScalar((R0 * R0) / heroD);
    limbU.copy(top).multiplyScalar(R0).sub(limbC).normalize();
    const P = top.clone().multiplyScalar(R0);
    const yN = phone ? 0.1 : 0.2; // horizon below centre, NDC
    const dir = P.clone().sub(heroCamP).normalize();
    const pitch = Math.asin(dir.y) + Math.atan(yN * TAN);
    heroLook.set(0, Math.sin(pitch), -Math.cos(pitch)).add(heroCamP);
    // twist about the top: pick the one that keeps every landmark furthest from view
    const base = new THREE.Quaternion().setFromUnitVectors(HERO, top), cd = heroCamP.clone().normalize();
    const qt = new THREE.Quaternion(), w = new THREE.Vector3();
    let best = Infinity;
    for (let tw = 0; tw < Math.PI * 2; tw += 0.05) {
      qt.setFromAxisAngle(top, tw).multiply(base);
      let worst = -Infinity;
      for (const st of sites) worst = Math.max(worst, w.copy(st).applyQuaternion(qt).dot(cd));
      if (worst < best) { best = worst; heroQ.copy(qt); }
    }
  }
  // observer points along the horizon, planet-local
  const hzLocal: THREE.Vector3[] = [];
  function fitHorizon() {
    const r = Math.sqrt(R0 * R0 - limbC.lengthSq());
    const inv = heroQ.clone().invert();
    hzLocal.length = 0;
    // param by screen-ish arc: phi in radians on the limb circle
    for (let i = -60; i <= 60; i++) {
      const phi = i / 100;
      const p = limbC.clone().addScaledVector(limbU, Math.cos(phi) * r).addScaledVector(limbX, Math.sin(phi) * r);
      hzLocal.push(p.applyQuaternion(inv));
    }
  }
  const camQ = new THREE.Quaternion();

  function closeCam(i: number, out: THREE.Vector3, lk: THREE.Vector3, pull = 0) {
    const s = stops[i], h = HEIGHTS[s.id] * SCALE;
    const wide = aspect >= 1;
    const hh = Math.max(h * (wide ? 1.9 : 1.55), wide ? foot[i] * 1.3 : 0, (wide ? 0.55 : 0.3) / aspect, 0.3) * fz[i] * (1 + pull);
    const dd = hh / TAN;
    lk.copy(D).add(new THREE.Vector3(0, h / 2 - (bias + fy[i]) * hh, 0));
    dirV.set(s.side * 0.26 * Math.min(1, aspect), Math.min(0.42, Math.max(0.12, 0.42 - h)), 1).normalize();
    out.copy(lk).addScaledVector(dirV, dd);
  }
  const dirV = new THREE.Vector3();
  let bias = 0.4;
  // wide screens: fit each landmark's projected height into the band between stop numbers and title
  const fz = stops.map(() => 1), fy = stops.map(() => 0);
  const pj = new THREE.Vector3(), bx = new THREE.Box3(), im = new THREE.Matrix4(), mw = new THREE.Matrix4();
  function spanY(o: THREE.Object3D) {
    let lo = Infinity, hi = -Infinity;
    const take = (v: THREE.Vector3) => { v.project(camera); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); };
    o.traverse((c) => {
      const g = (c as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!g?.attributes?.position) return;
      if ((c as THREE.InstancedMesh).isInstancedMesh) {
        const m = c as THREE.InstancedMesh;
        if (!g.boundingBox) g.computeBoundingBox();
        for (let k = 0; k < m.count; k++) {
          m.getMatrixAt(k, im); mw.multiplyMatrices(m.matrixWorld, im);
          bx.copy(g.boundingBox!);
          for (let q = 0; q < 8; q++) take(pj.set(q & 1 ? bx.max.x : bx.min.x, q & 2 ? bx.max.y : bx.min.y, q & 4 ? bx.max.z : bx.min.z).applyMatrix4(mw));
        }
        return;
      }
      const p = g.attributes.position, st = Math.max(1, Math.floor(p.count / 4000));
      for (let k = 0; k < p.count; k += st) take(pj.fromBufferAttribute(p, k).applyMatrix4(c.matrixWorld));
    });
    return [lo, hi];
  }
  let fitH = 800;
  function fitStops() {
    fz.fill(1); fy.fill(0);
    if (aspect < 1) return;
    const top = 1 - 2 * 92 / fitH, bot = 0.0, mid = (top + bot) / 2;
    const keepQ = planet.quaternion.clone(), keepP = camera.position.clone(), keepR = camera.quaternion.clone();
    for (let i = 0; i < N; i++) {
      marks[i].lm.tick(12.2, 1 / 60); // grown state
      planet.quaternion.copy(marks[i].q); planet.updateMatrixWorld(true);
      for (let it = 0; it < 3; it++) {
        closeCam(i, a, la);
        camera.position.copy(a); camera.lookAt(la); camera.updateMatrixWorld();
        const [lo, hi] = spanY(marks[i].lm.group);
        const k = Math.max(0.6, Math.min(2.5, (hi - lo) / (top - bot)));
        fz[i] = Math.max(0.7, Math.min(3, fz[i] * k));
        fy[i] += mid - (lo + hi) / 2 / k;
      }
    }
    planet.quaternion.copy(keepQ); camera.position.copy(keepP); camera.quaternion.copy(keepR);
  }

  const tmpQ = new THREE.Quaternion(), camP = new THREE.Vector3(), look = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), la = new THREE.Vector3(), lb = new THREE.Vector3();
  const top0 = new THREE.Vector3(), low0 = new THREE.Vector3(), moonV = new THREE.Vector3(), par = new THREE.Vector2();
  const right = new THREE.Vector3(), upv = new THREE.Vector3(), cpos = new THREE.Vector3(), glowP = new THREE.Vector3();
  const N = stops.length;
  let heroness = 1;

  // e: 0 hero, 1..N landmarks, >= N+0.5 hero again (contact). ptr in -1..1
  function setState(e: number, t: number, ptr: { x: number; y: number }) {
    const k = Math.min(N + 1, Math.max(0, e));
    const i0 = Math.floor(k), u = k - i0;
    if (k >= N + 0.5) {
      tmpQ.copy(heroQ); camP.copy(heroCamP); look.copy(heroLook);
    } else if (k <= 1) {
      tmpQ.slerpQuaternions(heroQ, marks[0].q, ss(0, 1, k));
      closeCam(0, b, lb);
      const ve = 1 - Math.pow(1 - k, 2.2);
      camP.lerpVectors(heroCamP, b, ve); look.lerpVectors(heroLook, lb, ve);
    } else {
      const j = Math.min(N - 1, i0 - 1), nx = Math.min(N - 1, j + 1), uu = k >= N ? 0 : u;
      tmpQ.slerpQuaternions(marks[j].q, marks[nx].q, uu);
      const pull = Math.sin(Math.PI * uu) * 0.45;
      closeCam(j, a, la, pull); closeCam(nx, b, lb, pull);
      camP.lerpVectors(a, b, uu); look.lerpVectors(la, lb, uu);
    }
    heroness = k >= N + 0.5 ? 1 : 1 - ss(0, 0.6, k);
    planet.quaternion.copy(tmpQ);
    // pointer: small orbit around the look point
    camera.position.copy(camP); camera.lookAt(look);
    right.set(1, 0, 0).applyQuaternion(camera.quaternion); upv.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const pk = 0.035 + heroness * 0.03;
    camera.position.addScaledVector(right, ptr.x * pk).addScaledVector(upv, ptr.y * pk * 0.5);
    camera.lookAt(look);

    // palette + light
    const si = k >= N + 0.5 ? N + 1 : i0, pi = k >= N + 0.5 ? N + 1 : Math.min(N + 1, i0 + 1), pu = k >= N + 0.5 ? 0 : ss(0.1, 0.9, u);
    top0.copy(pal[si][0]).lerp(pal[pi][0], pu); low0.copy(pal[si][1]).lerp(pal[pi][1], pu);
    sky.U.uTop.value.copy(top0); sky.U.uLow.value.copy(low0);
    moonV.copy(moons[si]).lerp(moons[pi], pu).normalize();
    camQ.copy(camera.quaternion);
    moon.position.copy(moonV).applyQuaternion(camQ).multiplyScalar(4);
    rim.position.set(0, -0.35, -1).applyQuaternion(camQ).multiplyScalar(4); // from behind, below
    rim.intensity = 1.1 + heroness * 0.5;
    // limb: hero keeps its soft glow, landmark views get a thin crisp one
    uRimP.value = 18 - heroness * 8; uRimK.value = 0.8 - heroness * 0.1;
    shell.scale.setScalar(1 - (1 - heroness) * 0.0097);
    const su = (shell.material as THREE.ShaderMaterial).uniforms; su.uW.value = 0.2 + heroness * 0.04; su.uP.value = 6 - heroness * 2;

    // sky: turns with the planet, back home at the end
    const rot = k >= N + 0.5 ? 0 : -0.4 * Math.sin(Math.PI * Math.min(1, k / N));
    par.set(-ptr.x * 0.03, -ptr.y * 0.02);
    sky.update(rot, par, t);
    // dusk glow sits on the planet's top edge
    camera.updateMatrixWorld();
    cpos.set(0, 0, 0).project(camera);
    const dist = camera.position.length();
    const ang = Math.asin(Math.min(1, 1.02 / dist));
    const rr = Math.tan(ang) / TAN; // NDC y units
    glowP.set(cpos.x * aspect, cpos.y + rr, 0);
    sky.U.uGlow.value.set(glowP.x, glowP.y);
    sky.U.uGlowK.value = 0.6 + heroness * 0.6;

    for (const m of marks) m.lm.tick(t, 1 / 60);
  }

  function resize(w: number, h: number, dpr: number) {
    aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    sky.resize(aspect, dpr, w, h);
    fitHero(); fitHorizon(); fitH = h; fitStops();
  }

  const pv = new THREE.Vector3(), pv2 = new THREE.Vector3(), nv = new THREE.Vector3(), cv = new THREE.Vector3();
  // horizon point at phi (-0.6..0.6), screen px + tangent angle + facing
  function horizon(phi: number, w: number, h: number) {
    const f = (Math.max(-0.6, Math.min(0.6, phi)) + 0.6) * 100;
    const i = Math.min(hzLocal.length - 2, Math.floor(f)), u = f - i;
    pv.lerpVectors(hzLocal[i], hzLocal[i + 1], u).applyQuaternion(planet.quaternion);
    nv.copy(pv).normalize();
    cv.copy(camera.position).sub(pv).normalize();
    const facing = nv.dot(cv);
    pv2.copy(pv).addScaledVector(nv, 0.05).project(camera);
    pv.project(camera);
    const x = (pv.x * 0.5 + 0.5) * w, y = (-pv.y * 0.5 + 0.5) * h;
    const x2 = (pv2.x * 0.5 + 0.5) * w, y2 = (-pv2.y * 0.5 + 0.5) * h;
    return { x, y, ang: Math.atan2(x2 - x, -(y2 - y)), facing, len: Math.hypot(x2 - x, y2 - y) / 0.05 };
  }

  return {
    renderer, setState, resize, horizon, sky,
    render: () => {
      renderer.clear();
      renderer.render(sky.scene, sky.camera);
      renderer.clearDepth();
      renderer.render(scene, camera);
    },
    setBias: (v: number) => { bias = v; },
    hero: () => heroness,
    dispose: () => renderer.dispose(),
  };
}
export type NightScene = ReturnType<typeof createScene>;
