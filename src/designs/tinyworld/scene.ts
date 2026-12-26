// the tiny world: terrain, buildings, hero props, sky, camera path. one renderer, alpha canvas over a CSS sky
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, V, fbm, perlin, ss, rng } from './kit';
import { BUILDERS, dashes, type Building } from './buildings';
import { bigTree, cloud, figure, moon, rocket, telescope } from './props';
import type { Stop } from './stops';

const rad = THREE.MathUtils.degToRad;
const E = rad(76); // elevation a building is brought to: near the top, horizon behind it
const D = V(0, Math.sin(E), Math.cos(E));
const BS = 0.0145; // building units -> world
const FLAT = 0.014; // land height under sites
const FOV = 30, TAN = Math.tan(rad(FOV / 2));
const qx = (a: number) => new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), a);
const qy = (a: number) => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a);
const dirOf = (lat: number, lon: number) => V(Math.cos(rad(lat)) * Math.sin(rad(lon)), Math.sin(rad(lat)), Math.cos(rad(lat)) * Math.cos(rad(lon)));
const POLE = V(0, 1, 0);
// hero spots near the pole, toward the viewer
const SPOT = { tree: V(-0.36, 1, 0.08).normalize(), fig: V(-0.07, 1, 0.2).normalize(), scope: V(0.0, 1, 0.215).normalize() };

// sky palette keys over the tour: day -> golden hour
const SKY = [
  ['#b4d5ec', '#f9efdc'],
  ['#c3dceb', '#fbf0de'],
  ['#dcd6e4', '#fde9d2'],
  ['#efcfb6', '#fde6c6'],
].map(([a, b]) => [new THREE.Color(a), new THREE.Color(b)]);

export function createScene(canvas: HTMLCanvasElement, stops: Stop[], mobile: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, 60);
  scene.add(camera);

  // light: sky/ground fill + one soft shadowed key from the viewer's upper left
  const hemi = new THREE.HemisphereLight(0xeaf3ff, 0xf3cdb0, 1.7);
  const sun = new THREE.DirectionalLight(0xfff3e2, 2.3);
  sun.castShadow = true;
  const sm = mobile ? 1024 : 2048;
  sun.shadow.mapSize.set(sm, sm);
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.004; sun.shadow.radius = 4;
  const fill = new THREE.DirectionalLight(0xfff8ef, 0.7); // from the viewer, no shadow
  scene.add(hemi, sun, sun.target, fill, fill.target);

  // ---------- planet ----------
  // 3D simplex noise, Ashima Arts / Ian McEwan (MIT)
  const SNOISE = `vec3 m289(vec3 x){return x-floor(x*(1./289.))*289.;}vec4 m289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 perm(vec4 x){return m289(((x*34.)+10.)*x);}vec4 tis(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;
vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
i=m289(i);vec4 p=perm(perm(perm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
vec4 nm=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=nm.x;p1*=nm.y;p2*=nm.z;p3*=nm.w;
vec4 m=max(.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
return 105.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}`;
  const sites = stops.map((s) => dirOf(s.lat, s.lon));
  const angle = (a: THREE.Vector3, b: THREE.Vector3) => Math.acos(Math.min(1, a.dot(b)));
  const landOf = (n: THREE.Vector3) => {
    let l = fbm(n.x * 1.6 + 5, n.y * 1.6, n.z * 1.6, 4) * 1.15 + 0.02;
    for (const s of sites) l += 0.5 * ss(0.26, 0.1, angle(n, s));
    l += 0.6 * ss(0.62, 0.3, angle(n, POLE));
    return l;
  };
  const heightOf = (n: THREE.Vector3, l: number) => {
    let e = ss(0.0, 0.05, l) * FLAT + Math.max(0, l - 0.2) * 0.03 + (l > 0 ? perlin(n.x * 9, n.y * 9, n.z * 9) * 0.004 : 0);
    let w = 0;
    for (const s of sites) w = Math.max(w, ss(0.15, 0.09, angle(n, s)));
    w = Math.max(w, ss(0.42, 0.3, angle(n, POLE)));
    return e + (FLAT - e) * w;
  };
  let geo: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, mobile ? 56 : 96);
  geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
  geo = mergeVertices(geo);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  // land + vegetation values per vertex; colour bands are cut per pixel so coasts stay crisp
  const aL = new Float32Array(pos.count), aV = new Float32Array(pos.count), n = V();
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(pos, i).normalize();
    const l = landOf(n), e = heightOf(n, l);
    pos.setXYZ(i, n.x * (1 + e), n.y * (1 + e), n.z * (1 + e));
    aL[i] = l; aV[i] = fbm(n.x * 2.6 + 11, n.y * 2.6, n.z * 2.6, 3);
  }
  geo.setAttribute('aL', new THREE.BufferAttribute(aL, 1));
  geo.setAttribute('aV', new THREE.BufferAttribute(aV, 1));
  geo.computeVertexNormals();
  const uRim = { value: new THREE.Color(SKY[0][0]) };
  const pal = { cDeep: 0x93c2e3, cShal: 0xb9dcef, cFoam: 0xe2f1f2, cSand: 0xf7dfb8, cPeach: 0xf3c4a0, cMint: 0xb5e3c7, cSage: 0xa3c79c };
  const ground = new THREE.MeshStandardMaterial({ roughness: 0.92 });
  ground.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = uRim;
    for (const [k, v] of Object.entries(pal)) sh.uniforms[k] = { value: new THREE.Color(v) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aL; attribute float aV; varying float vL; varying float vV; varying vec3 vWN; varying vec3 vWP; varying vec3 vOP;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvL = aL; vV = aV; vOP = normalize(position); vWN = normalize(mat3(modelMatrix) * objectNormal); vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim, cDeep, cShal, cFoam, cSand, cPeach, cMint, cSage; varying float vL; varying float vV; varying vec3 vWN; varying vec3 vWP; varying vec3 vOP;\n' + SNOISE + '\nfloat cut(float x, float e){ float w = fwidth(x) * 0.75 + 0.0015; return smoothstep(e - w, e + w, x); }')
      .replace('#include <color_fragment>', `
        // per-pixel detail: coasts stay crisp and curved at any zoom
        float L = vL + (snoise(vOP * 8.0) * 0.7 + snoise(vOP * 17.0) * 0.3) * 0.032;
        float G = vV + snoise(vOP * 9.0 + 7.0) * 0.035;
        vec3 sea = mix(cDeep, cShal, smoothstep(-0.32, -0.04, L));
        sea = mix(sea, cFoam, cut(L, -0.035) * 0.8);
        vec3 gr = mix(cSand, cPeach, cut(-G, 0.1));
        gr = mix(gr, cMint, cut(L, 0.07) * cut(G, -0.02));
        gr = mix(gr, cSage, cut(L, 0.2) * cut(G, 0.12));
        diffuseColor.rgb = mix(sea, gr, cut(L, 0.0));`)
      .replace('#include <dithering_fragment>', `
        float fr = pow(1.0 - max(dot(normalize(vWN), normalize(cameraPosition - vWP)), 0.0), 3.0);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uRim, vec3(1.0), 0.45), fr * 0.7);
        #include <dithering_fragment>`);
  };
  const planet = new THREE.Group();
  const world = new THREE.Mesh(geo, ground);
  world.receiveShadow = true; world.castShadow = true;
  planet.add(world);
  scene.add(planet);

  // soft halo
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(1.09, 64, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false,
      uniforms: { uC: uRim },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 uC; varying vec3 vN; varying vec3 vV; void main(){ float nz = abs(dot(normalize(vN), normalize(vV))); float a = pow(clamp(nz/0.42,0.,1.), 3.) * .55; gl_FragColor = vec4(mix(uC, vec3(1.), .7), a); }',
    }),
  );
  scene.add(halo);

  const place = (o: THREE.Object3D, dir: THREE.Vector3, s: number, yaw = 0) => {
    o.quaternion.setFromUnitVectors(POLE, dir).multiply(qy(yaw));
    o.position.copy(dir).multiplyScalar(1 + FLAT - 0.001);
    o.scale.setScalar(s);
    planet.add(o);
    return o;
  };

  // ---------- buildings ----------
  const marks = stops.map((s, i) => {
    const b: Building = BUILDERS[s.id]();
    const q = qx(rad(s.lat) - E).multiply(qy(-rad(s.lon)));
    const side = i % 2 ? -1 : 1;
    const view = qx(Math.PI / 2 - E).multiply(qy(side * 0.5));
    b.group.quaternion.copy(q.clone().invert()).multiply(view);
    b.group.position.copy(sites[i]).multiplyScalar(1 + FLAT - 0.001);
    b.group.scale.setScalar(BS);
    planet.add(b.group);
    return { b, q };
  });

  // ---------- hero vignette ----------
  place(bigTree(), SPOT.tree, 0.0165, 0.4);
  const scope = telescope();
  place(scope.group, SPOT.scope, 0.014, 0);
  place(figure(), SPOT.fig, 0.014, 0.25);

  // little trees on land, away from sites and the vignette
  {
    const R = rng(3), list: THREE.Matrix4[] = [], tint: THREE.Color[] = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), d = V();
    for (let tries = 0; tries < 4000 && list.length < (mobile ? 70 : 110); tries++) {
      d.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); if (d.lengthSq() > 1 || d.lengthSq() < 0.01) continue; d.normalize();
      const l = landOf(d); if (l < 0.1) continue;
      if (sites.some((s) => angle(d, s) < 0.15) || angle(d, POLE) < 0.45) continue;
      const s = 0.012 + R() * 0.012;
      q.setFromUnitVectors(POLE, d);
      list.push(m.clone().compose(d.clone().multiplyScalar(1 + heightOf(d, l) - 0.002), q, V(s, s, s)));
      tint.push(new THREE.Color([C.mint, C.sage, 0x9fd3b5, C.mint][Math.floor(R() * 4)]));
    }
    const trunk = new THREE.CylinderGeometry(0.08, 0.12, 1, 6).translate(0, 0.5, 0);
    const crown = new THREE.SphereGeometry(0.5, 12, 8).scale(1, 1.35, 1).translate(0, 1.45, 0);
    const it = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: C.bark, roughness: 0.9 }), list.length);
    const ic = new THREE.InstancedMesh(crown, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), list.length);
    list.forEach((mm, i) => { it.setMatrixAt(i, mm); ic.setMatrixAt(i, mm); ic.setColorAt(i, tint[i]); });
    it.castShadow = ic.castShadow = true; ic.receiveShadow = true;
    planet.add(it, ic);
  }

  // clouds drift in longitude, below the vignette
  const clouds = Array.from({ length: mobile ? 6 : 8 }, (_, i) => {
    const pivot = new THREE.Group(), cl = cloud(i + 1);
    const lat = -35 + ((i * 37) % 80);
    cl.position.copy(dirOf(lat, i * 47)).multiplyScalar(1.24);
    cl.quaternion.setFromUnitVectors(POLE, cl.position.clone().normalize());
    cl.scale.setScalar(0.011);
    cl.traverse((o) => (o.castShadow = true));
    pivot.add(cl); planet.add(pivot);
    return { pivot, cl, rate: 0.012 + (i % 3) * 0.004 };
  });

  // ---------- rocket on a dashed orbit (world space, not turning with the planet) ----------
  const orbit = new THREE.Group(); scene.add(orbit);
  const oa = V(-0.3, 1.58, 0.62), ob = V(1.2, 1.08, 0.66);
  const ON = oa.clone().cross(ob).normalize(), OU = oa.clone().normalize(), OV = ON.clone().cross(OU).normalize();
  const OR = mobile ? 1.55 : 1.8;
  const orbitAt = (a: number, out = V()) => out.copy(OU).multiplyScalar(Math.cos(a) * OR).addScaledVector(OV, Math.sin(a) * OR);
  const ring = new (class extends THREE.Curve<THREE.Vector3> { constructor() { super(); } getPoint(u: number, o = V()) { return orbitAt(u * Math.PI * 2, o); } })();
  const dash: THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material> = dashes(ring, 160, 0.0032, C.plum, 0.5);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0x8c7a9e, transparent: true, opacity: 0.5, depthWrite: false });
  dash.material = dashMat;
  orbit.add(dash);
  const rk = rocket(); rk.scale.setScalar(0.0125); orbit.add(rk);

  // ---------- sky (camera space): moon, stars ----------
  const sky = new THREE.Group(); camera.add(sky);
  const mn = moon(); sky.add(mn);
  const NS = mobile ? 28 : 46;
  const sg = new THREE.BufferGeometry(), sp = new Float32Array(NS * 3), sa = new Float32Array(NS * 2);
  {
    const R = rng(21);
    for (let i = 0; i < NS; i++) {
      let x = 0, y = 0;
      if (mobile) { x = R() * 2 - 1; y = R() * 0.5 - 0.18; } // phone: below the hero copy
      else do { x = R() * 2 - 1; y = R() * 0.95 + 0.05; } while (x < -0.25 && y > 0.45); // keep the name corner clear
      sp.set([x, y, -12 - R() * 4], i * 3);
      sa.set([R() * 6.28, 0.5 + R() * 0.8], i * 2);
    }
  }
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('aS', new THREE.BufferAttribute(sa, 2));
  const starU = { uT: { value: 0 }, uO: { value: 1 }, uPx: { value: 1 }, uHW: { value: V(1, 1, 0) } };
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: starU,
    vertexShader: `attribute vec2 aS; uniform float uT; uniform float uPx; uniform vec3 uHW; varying float vA;
      void main(){ vec3 p = position; float k = -p.z; p.x *= uHW.x * k; p.y *= uHW.y * k;
        vA = (0.55 + 0.45 * sin(uT * (0.6 + aS.y) + aS.x)) * aS.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); gl_PointSize = (8. + 9. * aS.y) * uPx; }`,
    fragmentShader: `uniform float uO; varying float vA;
      void main(){ vec2 p = gl_PointCoord * 2. - 1.;
        float cr = max(0., 1. - abs(p.x) * 7.) * (1. - abs(p.y)) + max(0., 1. - abs(p.y) * 7.) * (1. - abs(p.x));
        float a = (cr * .9 + smoothstep(.35, 0., length(p))) * vA * uO;
        gl_FragColor = vec4(1., .99, .95, a); }`,
  }));
  stars.frustumCulled = false;
  sky.add(stars);

  // ---------- camera path ----------
  let aspect = 1, W = 1, H = 1;
  const N = stops.length;
  const poseHero = (o: Pose) => {
    const d = mobile ? 3.3 : 2.55 / Math.min(1, aspect / 1.45);
    o.q.identity();
    o.cam.set(0, 1.12 + d * 0.11, d); o.look.set(0, 1.12 + (mobile ? 0.12 : 0.06), 0); o.sx = o.sy = o.close = 0;
  };
  const far = () => Math.max(5.4, 1.3 / (TAN * aspect));
  const poseOver = (o: Pose, t: number, e: number, k = 1, end = false) => {
    o.q.copy(qx(0.42)).multiply(qy(t * 0.05 + e * 0.5 + 0.3));
    o.cam.set(0, 0.5, far() * k); o.look.set(0, mobile ? -0.12 : 0.02, 0);
    o.sx = narrow() ? 0 : 0.1; o.sy = narrow() ? (end ? -0.19 : -0.06) : 0; o.close = 0;
  };
  const tmp = V();
  const poseStop = (o: Pose, i: number) => {
    const b = marks[i].b, h = b.h * BS;
    const fit = Math.max(h * 1.05, 0.17, narrow() ? 0.15 / aspect : 0); // half-height of the framed region; on phones fit the width
    const dist = (narrow() ? 1.1 : 1.0) * fit / TAN;
    o.q.copy(marks[i].q);
    o.look.copy(D).multiplyScalar(1 + FLAT).addScaledVector(D, h * 0.42);
    tmp.set(0, Math.sin(rad(15)), Math.cos(rad(15)));
    o.cam.copy(o.look).addScaledVector(tmp, dist);
    o.sx = narrow() ? 0 : 0.2; o.sy = narrow() ? 0.22 : 0; o.close = 1;
  };
  interface Pose { q: THREE.Quaternion; cam: THREE.Vector3; look: THREE.Vector3; sx: number; sy: number; close: number }
  const mk = (): Pose => ({ q: new THREE.Quaternion(), cam: V(), look: V(), sx: 0, sy: 0, close: 0 });
  const A = mk(), B = mk();
  const pose = (k: number, t: number, e: number, o: Pose) => {
    if (k <= 0) poseHero(o);
    else if (k === 1) poseOver(o, t, e);
    else if (k <= N + 1) poseStop(o, k - 2);
    else poseOver(o, t + 8, e, narrow() ? 0.86 : 1.08, true);
  };

  const camP = V(), look = V(), sunV = V(), skyA = new THREE.Color(), skyB = new THREE.Color();
  const sunDay = V(-0.55, 0.75, 0.5).normalize(), sunGold = V(-0.85, 0.3, 0.35).normalize();
  const sunCDay = new THREE.Color(0xfff4e6), sunCGold = new THREE.Color(0xffd2a1);
  const ndc = V(), aimW = V(), aimL = V(), mnW = V();
  let yawS = 0.35, pitchS = 0.65, shiftNow = 0, sxNow = 0, syNow = 0;
  const narrow = () => mobile || aspect < 0.9;

  // e: 0 hero, 1 overview, 2..N+1 buildings, N+2 overview at golden hour. px,py pointer in [-1,1]
  function setState(e: number, t: number, px: number, py: number, hasPointer: boolean) {
    const k = Math.min(N + 2, Math.max(0, e));
    const i0 = Math.min(N + 1, Math.floor(k)), u = k - i0;
    pose(i0, t, e, A); pose(i0 + 1, t, e, B);
    planet.quaternion.slerpQuaternions(A.q, B.q, u);
    const stopToStop = i0 >= 2 && i0 <= N;
    const ve = stopToStop ? u : u * u * (3 - 2 * u);
    camP.lerpVectors(A.cam, B.cam, ve); look.lerpVectors(A.look, B.look, ve);
    if (stopToStop) camP.sub(look).multiplyScalar(1 + Math.sin(Math.PI * u) * 2.4).add(look);
    const us = ss(0, 1, u);
    shiftNow = A.close + (B.close - A.close) * us;
    sxNow = A.sx + (B.sx - A.sx) * us; syNow = A.sy + (B.sy - A.sy) * us;

    // pointer parallax, smaller close up
    const pk = 1 - shiftNow * 0.7;
    camera.position.copy(camP);
    camera.lookAt(look);
    camera.position.addScaledVector(tmp.set(1, 0, 0).applyQuaternion(camera.quaternion), px * 0.07 * pk * Math.min(1.6, camP.distanceTo(look) / 2.5));
    camera.position.addScaledVector(tmp.set(0, 1, 0).applyQuaternion(camera.quaternion), -py * 0.035 * pk * Math.min(1.6, camP.distanceTo(look) / 2.5));
    camera.lookAt(look);
    applyShift();

    // golden hour over the tour
    const g = Math.min(1, Math.max(0, (k - 0.6) / (N + 1.4))) * (SKY.length - 1);
    const g0 = Math.min(SKY.length - 2, Math.floor(g)), gu = g - g0;
    skyA.copy(SKY[g0][0]).lerp(SKY[g0 + 1][0], gu); skyB.copy(SKY[g0][1]).lerp(SKY[g0 + 1][1], gu);
    uRim.value.copy(skyA);
    const gold = g / (SKY.length - 1);
    sunV.copy(sunDay).lerp(sunGold, gold).normalize().applyQuaternion(camera.quaternion);
    const reach = Math.max(0.3, Math.min(1.5, camera.position.distanceTo(look) * 0.55));
    sun.target.position.copy(look);
    sun.position.copy(look).addScaledVector(sunV, 4);
    const sc = sun.shadow.camera;
    if (Math.abs(sc.right - reach) > 0.01) { sc.left = sc.bottom = -reach; sc.right = sc.top = reach; sc.near = 1; sc.far = 4 + reach * 2; sc.updateProjectionMatrix(); }
    fill.position.copy(camera.position); fill.target.position.copy(look);
    sun.color.copy(sunCDay).lerp(sunCGold, gold);
    sun.intensity = 2.3 - gold * 0.3;
    hemi.color.copy(skyA).lerp(new THREE.Color(0xffffff), 0.55);

    // sky: in hero and overviews, lifted away close up
    const open = 1 - shiftNow;
    const hh = TAN, hw = TAN * aspect;
    sky.position.y = (1 - open) * 6;
    sky.visible = open > 0.02;
    starU.uO.value = (0.85 - gold * 0.35) * open * (1 - Math.min(1, Math.max(0, k - 0.3)) * 0.5);
    starU.uT.value = t;
    starU.uHW.value.set(hw, hh, 0);
    const mz = 14;
    // undo the view offset so the moon keeps its corner
    const mk1 = ss(0, 1, k);
    mn.position.set(hw * mz * ((mobile ? 0.46 + mk1 * 0.08 : 0.68) - 2 * sxNow) - px * 0.15, hh * mz * ((mobile ? -0.02 + mk1 * 0.44 : 0.62) - 2 * syNow) + py * 0.08, -mz);
    const ms = mobile ? 0.5 - mk1 * 0.2 : 0.85;
    mn.scale.setScalar(ms);
    mn.rotation.set(0, 0, -0.5 + Math.sin(t * 0.2) * 0.04);

    // rocket drifts along its orbit; scroll carries it on
    orbit.visible = open > 0.02;
    const ang = 0.12 + t * 0.018 + k * 1.1;
    orbitAt(ang, rk.position);
    const ahead = orbitAt(ang + 0.02, V());
    rk.quaternion.setFromUnitVectors(POLE, ahead.sub(rk.position).normalize());
    rk.rotateY(t * 0.6);
    dashMat.opacity = 0.5 * open;

    // clouds: drift, shrink away from the camera's path
    for (const c of clouds) {
      c.pivot.rotation.y = t * c.rate;
      c.cl.getWorldPosition(tmp);
      c.cl.scale.setScalar(0.011 * ss(0.25, 0.6, tmp.distanceTo(camera.position)));
    }

    // telescope tracks the pointer (or rests on the moon)
    camera.updateMatrixWorld();
    if (hasPointer) { ndc.set(px, -py, 0.5).unproject(camera).sub(camera.position).normalize(); aimW.copy(camera.position).addScaledVector(ndc, 4); }
    else mn.getWorldPosition(aimW);
    mnW.copy(aimW);
    scope.group.updateWorldMatrix(true, false);
    aimL.copy(mnW); scope.group.worldToLocal(aimL); aimL.y -= 6.1;
    const ty = Math.max(-1.2, Math.min(1.2, Math.atan2(-aimL.z, aimL.x)));
    const tp = Math.max(0.12, Math.min(1.25, Math.atan2(aimL.y, Math.hypot(aimL.x, aimL.z))));
    yawS += (ty - yawS) * 0.08; pitchS += (tp - pitchS) * 0.08;
    scope.aim(yawS, pitchS);

    for (const m of marks) m.b.tick(t);
    return { skyA, skyB, open, gold };
  }

  function applyShift() {
    if (Math.abs(sxNow) + Math.abs(syNow) < 1e-4) { camera.clearViewOffset(); return; }
    camera.setViewOffset(W, H, -sxNow * W, syNow * H, W, H);
  }

  function resize(w: number, h: number) {
    W = w; H = h; aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    starU.uPx.value = renderer.getPixelRatio();
  }

  return {
    setState, resize,
    render: () => renderer.render(scene, camera),
    setDpr: (d: number) => { renderer.setPixelRatio(d); starU.uPx.value = d; },
    N,
  };
}
export type World = ReturnType<typeof createScene>;
