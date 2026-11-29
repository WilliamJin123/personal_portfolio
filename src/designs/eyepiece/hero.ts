// the hero: top of a small earth, a tree, a figure at a telescope, moon, stars, a rocket on a dashed orbit
import * as THREE from 'three';
import { glowPoints, fatLine, fatLines, rng, ss } from './kit';
import type { LineMaterial } from 'three/addons/lines/LineMaterial.js';

const R = 3; // earth radius; top of earth at y = 0
const CEN = new THREE.Vector3(0, -R, 0);
const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);

// place on the earth at angle th (radians, + = right) in the x-y plane, turned by yaw around local up
function onEarth(o: THREE.Object3D, th: number, z = 0) {
  const n = V(Math.sin(th), Math.cos(th), 0);
  o.position.copy(CEN).addScaledVector(n, R).add(V(0, 0, z));
  o.rotation.z = -th;
}

const NOISE = /* glsl */ `
  float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * n3(p); p *= 2.02; a *= 0.5; } return s; }`;

export function createHero(mobile: boolean) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.004, 80);
  const px = { value: 800 };
  const lines: LineMaterial[] = [];

  // light: dusk sky fill, peach key from the left, rose rim from behind
  scene.add(new THREE.HemisphereLight(0xeee2f6, 0x6f9696, 2.0));
  const key = new THREE.DirectionalLight(0xffd8c4, 1.6); key.position.set(-3, 3, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffc2d6, 1.4); rim.position.set(2, 1.5, -4); scene.add(rim);

  // earth: dusty blue-green, land patches turn with time and scroll
  const uRot = { value: 0 }, uRoll = { value: 0 };
  const earthMat = new THREE.ShaderMaterial({
    uniforms: { uRot, uRoll },
    vertexShader: /* glsl */ `varying vec3 vO; varying vec3 vN; varying vec3 vV;
      void main(){ vO = normalize(position); vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */ `uniform float uRot; uniform float uRoll; varying vec3 vO; varying vec3 vN; varying vec3 vV;
      ${NOISE}
      void main(){
        vec3 o = vO;
        float c = cos(uRoll), s = sin(uRoll); o = vec3(o.x, c*o.y - s*o.z, s*o.y + c*o.z);
        c = cos(uRot); s = sin(uRot); o = vec3(c*o.x + s*o.z, o.y, -s*o.x + c*o.z);
        float n = fbm(o * 2.3 + 1.7);
        float land = n + smoothstep(0.93, 0.995, vO.y) * 0.4;
        float lm = smoothstep(0.52, 0.535, land);
        float hi = smoothstep(0.6, 0.62, land);
        float shore = smoothstep(0.49, 0.515, land) * (1.0 - lm);
        vec3 sea = mix(vec3(0.42, 0.58, 0.63), vec3(0.50, 0.66, 0.68), fbm(o * 6.0));
        vec3 col = mix(sea, vec3(0.58, 0.70, 0.60), lm);
        col = mix(col, vec3(0.66, 0.77, 0.63), hi);
        col += shore * vec3(0.06, 0.08, 0.07);
        vec3 n3 = normalize(vN);
        float d = dot(n3, normalize(vec3(-0.45, 0.75, 0.55)));
        float lit = 0.62 + 0.38 * smoothstep(-0.4, 0.9, d);
        col *= lit;
        float fr = pow(1.0 - max(dot(n3, normalize(vV)), 0.0), 2.4);
        col = mix(col, vec3(0.86, 0.93, 0.92), fr * 0.55);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(R, mobile ? 96 : 128, mobile ? 72 : 96), earthMat);
  earth.position.copy(CEN);
  scene.add(earth);
  // atmosphere: soft pale-teal limb
  const atm = new THREE.Mesh(new THREE.SphereGeometry(R * 1.05, 96, 64), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float k = abs(dot(normalize(vN), normalize(vV))); float a = pow(smoothstep(0.0, 0.42, k), 3.0) * 0.55; gl_FragColor = vec4(vec3(0.88, 0.97, 0.95), a); }',
  }));
  atm.position.copy(CEN);
  scene.add(atm);

  const mat = (c: number, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 });

  // tree: an original rounded cluster on a slim trunk
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.05, 0.42, 10), mat(0x9b7b80));
  trunk.position.y = 0.2; tree.add(trunk);
  const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.2, 8), mat(0x9b7b80));
  branch.position.set(0.06, 0.38, 0); branch.rotation.z = -0.7; tree.add(branch);
  const crown = new THREE.Group(); crown.position.y = 0.5; tree.add(crown);
  const leafA = mat(0x9fcbb2), leafB = mat(0xb8dcc0), leafC = mat(0x86b8a3);
  [[0, 0.1, 0, 0.22, leafA], [-0.15, -0.02, 0.05, 0.16, leafC], [0.16, 0.0, -0.02, 0.17, leafB], [0.05, 0.24, 0.02, 0.15, leafB], [-0.08, 0.2, -0.08, 0.13, leafA], [0.12, -0.1, 0.1, 0.12, leafC]].forEach(([x, y, z, s, m]) => {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), m as THREE.Material);
    b.position.set(x as number, y as number, z as number); b.scale.setScalar(s as number); crown.add(b);
  });
  onEarth(tree, -0.46, -0.25);
  tree.rotation.y = 0.3;
  scene.add(tree);

  // telescope on a tripod; aim group turns toward the sky
  const scope = new THREE.Group();
  const LEG = 0.36;
  const legM = mat(0x5a4c66, 0.8);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const foot = V(Math.cos(a) * 0.13, 0, Math.sin(a) * 0.13), top = V(0, LEG, 0);
    const len = foot.distanceTo(top);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, len, 6), legM);
    l.position.copy(foot).lerp(top, 0.5); l.lookAt(top); l.rotateX(Math.PI / 2); scope.add(l);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), legM); head.position.y = LEG; scope.add(head);
  const aim = new THREE.Group(); aim.position.y = LEG + 0.02; scope.add(aim);
  const tubeM = mat(0xfff1e4, 0.55), bandM = mat(0xf1c48f, 0.5), dark = mat(0x3a3046, 0.7);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.5, 40), tubeM); tube.rotation.x = Math.PI / 2; tube.position.z = 0.06; aim.add(tube);
  const dew = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.047, 0.1, 28, 1, true), bandM); dew.rotation.x = Math.PI / 2; dew.position.z = 0.33; aim.add(dew);
  const dewIn = new THREE.Mesh(new THREE.CircleGeometry(0.046, 28), new THREE.MeshBasicMaterial({ color: 0x2d2638 })); dewIn.position.z = 0.32; aim.add(dewIn);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.03, 28), bandM); band.rotation.x = Math.PI / 2; band.position.z = -0.08; aim.add(band);
  const focuser = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.07, 40), dark); focuser.rotation.x = Math.PI / 2; focuser.position.z = -0.215; aim.add(focuser);
  const eyeCup = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.015, 0.045, 48, 1, true), dark); eyeCup.rotation.x = Math.PI / 2; eyeCup.position.z = -0.27; aim.add(eyeCup);
  const glassM = new THREE.MeshBasicMaterial({ color: 0x241e30 });
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.0155, 48), glassM); glass.position.z = -0.28; glass.rotation.y = Math.PI; aim.add(glass);
  onEarth(scope, -0.06, 0.15);
  scene.add(scope);

  // figure: plain rounded silhouette, leaning in beside the eyepiece
  const fig = new THREE.Group();
  const figM = mat(0x4a3f5c, 0.85), capM = mat(0xf4a99b, 0.9), pomM = mat(0xfbe7a1, 0.9);
  const figMats = [figM, capM, pomM]; figMats.forEach((m) => (m.transparent = true));
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.13, 6, 16), figM); body.position.y = 0.2; fig.add(body);
  const headM = new THREE.Mesh(new THREE.SphereGeometry(0.046, 20, 16), figM); headM.position.set(0, 0.33, 0); fig.add(headM);
  [-0.025, 0.025].forEach((x) => { const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.1, 4, 8), figM); leg.position.set(x, 0.065, 0); fig.add(leg); });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.049, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), capM); cap.position.set(0, 0.338, 0); cap.scale.y = 0.85; fig.add(cap);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 8), pomM); pom.position.set(0, 0.385, 0); fig.add(pom);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.11, 4, 8), figM); arm.position.set(0.05, 0.25, 0.03); arm.rotation.z = -1.0; fig.add(arm);
  scene.add(fig);

  // stars and sparkles in the sky
  const r = rng(4);
  const NS = mobile ? 110 : 180;
  const stars = glowPoints(NS, { twinkle: 0.5, core: 0.8, px });
  for (let i = 0; i < NS; i++) {
    const x = (r() - 0.5) * 22, y = 0.4 + Math.pow(r(), 0.8) * 9, z = -6 - r() * 6;
    stars.set(i, x, y, z, r() < 0.15 ? '#fff1c2' : '#ffffff', 0.05 + r() * 0.07, 0.5 + r() * 0.5);
  }
  stars.dirty(); scene.add(stars.pts);
  const NK = 9;
  const sparks = glowPoints(NK, { twinkle: 0.35, core: 1.0, spark: 1, px });
  const sp = mobile ? [[-1.3, 3.0], [1.6, 3.6], [-0.4, 1.9], [0.9, 2.3], [-1.6, 1.4], [1.9, 1.3], [0.2, 4.2], [-2.5, 4.3], [2.4, 2.6]] : [[-3.6, 3.2], [-1.0, 2.9], [-2.3, 1.6], [0.6, 3.4], [-4.6, 1.2], [3.4, 1.0], [1.3, 1.8], [-0.2, 1.2], [4.6, 2.9]];
  sp.forEach(([x, y], i) => sparks.set(i, x, y, -4, i % 3 ? '#ffffff' : '#fff0b8', 0.3 + (i % 3) * 0.08, 0.9));
  sparks.dirty(); scene.add(sparks.pts);

  // crescent moon: sphere lit from behind-right, unlit side open to the sky
  const moonM = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 vN; void main(){ vec3 n = normalize(vN); float d = dot(n, normalize(vec3(0.92, 0.32, -0.25))); float a = smoothstep(-0.02, 0.1, d); vec3 c = mix(vec3(1.0, 0.93, 0.72), vec3(1.0, 0.98, 0.9), smoothstep(0.1, 0.8, d)); gl_FragColor = vec4(c, a); }',
  });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.62, 48, 32), moonM);
  const moonGlow = glowPoints(1, { twinkle: 0, px }); moonGlow.set(0, 0, 0, 0, '#fff4d6', 3.2, 0.32);
  const moonG = new THREE.Group(); moonG.add(moonGlow.pts, moon); scene.add(moonG);

  // rocket on a dashed orbit around the earth
  const orbitQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.1, -0.3, 0.9));
  const ORB = R + 2.2;
  const orbAt = (a: number, out: THREE.Vector3) => out.set(Math.cos(a) * ORB, 0, Math.sin(a) * ORB).applyQuaternion(orbitQ).add(CEN);
  const op: THREE.Vector3[] = [];
  for (let i = 0; i <= 240; i++) op.push(orbAt((i / 240) * Math.PI * 2, V(0, 0)));
  const orbit = fatLine(op, 0xffffff, 1.3, 0.75, true);
  const om = orbit.material as LineMaterial;
  om.blending = THREE.NormalBlending; om.dashSize = 0.09; om.gapSize = 0.08; lines.push(om); fatLines.splice(fatLines.indexOf(om), 1);
  scene.add(orbit);
  const rocket = new THREE.Group();
  const rb = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.1, 6, 16), mat(0xfff4ea, 0.6)); rocket.add(rb);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.07, 20), mat(0xf6a9c2, 0.6)); nose.position.y = 0.11; rocket.add(nose);
  const win = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), mat(0x9fd3e6, 0.3)); win.position.set(0, 0.03, 0.038); rocket.add(win);
  for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.06, 0.05), mat(0xffc3a0, 0.7)); const a = (i / 3) * Math.PI * 2; f.position.set(Math.sin(a) * 0.045, -0.07, Math.cos(a) * 0.045); f.rotation.y = a; rocket.add(f); }
  const flame = glowPoints(2, { twinkle: 0, px }); flame.set(0, 0, -0.13, 0, '#ffc9a8', 0.22, 1); flame.set(1, 0, -0.17, 0, '#ffe7a8', 0.12, 0.8); flame.dirty(); rocket.add(flame.pts);
  rocket.scale.setScalar(1.25);
  scene.add(rocket);

  // world-space eyepiece pose
  const eye = new THREE.Vector3(), eyeDir = new THREE.Vector3(), tmp = new THREE.Vector3(), up = V(0, 1, 0);
  const homeDir = V(0.5, 0.78, -0.38).normalize();
  const aimDir = homeDir.clone(), want = new THREE.Vector3();

  function updateEye() {
    aim.updateWorldMatrix(true, false);
    eye.set(0, 0, -0.28).applyMatrix4(aim.matrixWorld);
    eyeDir.set(0, 0, 1).transformDirection(aim.matrixWorld);
  }
  function pointScope(dir: THREE.Vector3) {
    scope.updateWorldMatrix(true, false);
    aim.getWorldPosition(tmp);
    // aim is a child of a rotated parent: convert target to parent space via lookAt on world point
    aim.lookAt(tmp.clone().add(dir));
    updateEye();
    // figure: beside the eyepiece, on the side away from the camera path
    const side = tmp.set(-eyeDir.z, 0, eyeDir.x).normalize();
    const base = eye.clone().addScaledVector(side, -0.075).add(V(-eyeDir.x * 0.06, 0, -eyeDir.z * 0.06));
    const th = Math.asin(base.x / R);
    onEarth(fig, th, base.z);
    fig.rotation.set(0.18, Math.atan2(eyeDir.x, eyeDir.z) * 0.6, -th);
  }

  // camera framing
  let aspect = 1;
  const heroPos = new THREE.Vector3(), heroLook = new THREE.Vector3();
  function frame(back = 0) {
    if (aspect < 0.8) { heroPos.set(-0.45, 0.85, 13 + back * 3); heroLook.set(-0.45, 1.0 - back * 0.3, 0); }
    else { heroPos.set(0.1, 0.75, 8.6 + back * 2.5); heroLook.set(0.1, 0.42, 0); }
  }
  function placeSky() {
    if (aspect < 0.8) { moonG.position.set(0.8, 2.0, -3); moonG.scale.setScalar(0.55); }
    else { moonG.position.set(3.4, 2.05, -2.5); moonG.scale.setScalar(0.92); }
  }

  const camP = new THREE.Vector3(), camL = new THREE.Vector3();
  const dirA = new THREE.Vector3(), dirB = new THREE.Vector3();
  // h: 0 hero .. 1 at the eyepiece; px/py pointer; t time; roll: earth roll from scroll
  function set(h: number, t: number, pxp: number, pyp: number, roll = 0, back = 0) {
    frame(back);
    const track = 1 - ss(0.0, 0.35, h);
    want.set(homeDir.x + pxp * 0.75 * track, homeDir.y - pyp * 0.35 * track, homeDir.z).normalize();
    aimDir.lerp(want, 0.06).normalize();
    pointScope(aimDir);
    uRot.value = t * 0.012; uRoll.value = roll;

    // zoom in log distance toward the eyepiece; swing round onto the tube axis
    const k = Math.min(1, Math.max(0, h));
    dirA.copy(heroPos).sub(eye); const d0 = dirA.length(); dirA.divideScalar(d0);
    dirB.copy(eyeDir).negate();
    dirA.lerp(dirB, ss(0.4, 0.95, k)).normalize();
    const dist = Math.exp(Math.log(d0) + (Math.log(0.085) - Math.log(d0)) * k);
    camP.copy(eye).addScaledVector(dirA, dist);
    // stay above ground
    tmp.copy(camP).sub(CEN); const gr = tmp.length();
    if (gr < R * 1.055) camP.copy(CEN).addScaledVector(tmp.divideScalar(gr), R * 1.055);
    camL.copy(heroLook).lerp(eye, ss(0, 0.5, k));
    // pointer sway in hero
    camP.x += pxp * 0.18 * (1 - k); camP.y += -pyp * 0.08 * (1 - k);
    camera.position.copy(camP); camera.up.copy(up); camera.lookAt(camL);
    const fo = 1 - ss(0.5, 0.64, h); figMats.forEach((m) => (m.opacity = fo)); fig.visible = fo > 0.01;

    // rocket drifts on its orbit
    const ra = 3.9 + ((t * 0.04 + 0.35) % 1.75);
    orbAt(ra, rocket.position);
    orbAt(ra + 0.01, tmp);
    tmp.sub(rocket.position).normalize();
    rocket.quaternion.setFromUnitVectors(up, tmp);
    flame.mat.uniforms.uT.value = t;
    stars.mat.uniforms.uT.value = t; sparks.mat.uniforms.uT.value = t;
    crown.rotation.z = Math.sin(t * 0.6) * 0.02; crown.rotation.x = Math.sin(t * 0.45 + 1) * 0.015;
  }

  // eyepiece glass on screen: centre + radius in css px
  const e0 = new THREE.Vector3(), e1 = new THREE.Vector3();
  function eyeScreen(w: number, h: number) {
    camera.updateMatrixWorld();
    e0.copy(eye).project(camera);
    const side = tmp.set(0, 1, 0).cross(eyeDir).normalize();
    e1.copy(eye).addScaledVector(side, 0.0155).project(camera);
    const x = (e0.x * 0.5 + 0.5) * w, y = (-e0.y * 0.5 + 0.5) * h;
    const x1 = (e1.x * 0.5 + 0.5) * w, y1 = (-e1.y * 0.5 + 0.5) * h;
    return { x, y, r: Math.hypot(x1 - x, y1 - y), behind: e0.z > 1 };
  }

  function resize(w: number, h: number, dpr: number) {
    aspect = w / h;
    camera.aspect = aspect; camera.updateProjectionMatrix();
    px.value = (h * dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(15)));
    lines.forEach((m) => m.resolution.set(w * dpr, h * dpr));
    placeSky();
  }
  frame(); pointScope(aimDir);
  return { scene, camera, set, resize, eyeScreen, glassM };
}
export type Hero = ReturnType<typeof createHero>;
