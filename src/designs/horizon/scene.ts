// dusk scene: one earth that rolls on scroll, sky objects, hero props, one structure per item
import * as THREE from 'three';
import { P, V, blobMat, ss } from './kit';
import { tree, station, rocket } from './props';
import { BUILDERS, type Structure } from './structures';

const SNOISE = `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 tis(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 nm=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3))); p0*=nm.x;p1*=nm.y;p2*=nm.z;p3*=nm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

export interface Frame { e: number; t: number; px: number; py: number; act: number; wind: number; rocketU: number; tw: number }
interface Placed { outer: THREE.Group; inner: THREE.Group; blob: THREE.Mesh; h: number; theta: number; psi: number; tick(t: number): void }

const qx = (a: number) => new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), a);
const qy = (a: number) => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a);
const qz = (a: number) => new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a);
const TAU = Math.PI * 2;
const wrap = (a: number) => a - TAU * Math.round(a / TAU);

export function createScene(canvas: HTMLCanvasElement, ids: string[]) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.02, 60);
  const N = ids.length;
  const DELTA = TAU / (N + 2); // hero, N items, one slot under the index
  const PSI = 0.07; // items stand a little toward the viewer

  // light: dusk. lilac-peach sky fill, soft key from the front, warm rim from the set sun behind
  const hemi = new THREE.HemisphereLight(0xffe7e4, 0x9cc3aa, 2.3);
  const key = new THREE.DirectionalLight(0xfff2e2, 1.5); key.position.set(-1.4, 1.8, 1.6);
  const rim = new THREE.DirectionalLight(0xffb98f, 2.2); rim.position.set(0.8, 0.9, -2.0);
  scene.add(hemi, key, rim);

  // earth: Lambert with land patches from object-space noise and a warm limb
  const uRim = { value: new THREE.Color(0xffd8b4) };
  const earthMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  earthMat.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = uRim;
    sh.uniforms.uSea = { value: new THREE.Color(0xcde9d6) };
    sh.uniforms.uLand = { value: new THREE.Color(0x9fc49d) };
    sh.uniforms.uShore = { value: new THREE.Color(0xe1f1e2) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vObj; uniform vec3 uRim, uSea, uLand, uShore;\n${SNOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float nz = snoise(vObj*1.35)*.62 + snoise(vObj*3.2+7.)*.26 + snoise(vObj*8.+3.)*.08;
        float fw = fwidth(nz)*1.2 + .004;
        float land = smoothstep(.16-fw, .16+fw, nz);
        float shore = smoothstep(.1-fw, .1+fw, nz) - land;
        diffuseColor.rgb = mix(mix(uSea, uShore, shore*.8), uLand, land);
        float sp = snoise(vObj*38.);
        diffuseColor.rgb *= 1. - land * smoothstep(.55,.7,sp) * .07;`)
      .replace('#include <opaque_fragment>', `
        float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
        outgoingLight = mix(outgoingLight, uRim, fr*.7);
        #include <opaque_fragment>`);
  };
  const globe = new THREE.Group();
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 120), earthMat);
  globe.add(earth);
  scene.add(globe);

  // limb glow: back-face shell
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(1.09, 96, 64),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false,
      uniforms: { uC: { value: new THREE.Color(0xfff0d6) } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 uC; varying vec3 vN; varying vec3 vV; void main(){ float nz = abs(dot(normalize(vN), normalize(vV))); float a = pow(clamp(nz/0.34,0.,1.), 4.) * .4; gl_FragColor = vec4(uC, a); \n#include <colorspace_fragment>\n}',
    }),
  );
  halo.renderOrder = -1;
  scene.add(halo);

  // stars: points on a far plane; a few four-point sparkles
  const uStar = { uT: { value: 0 }, uDpr: { value: 1 }, uTw: { value: 1 } };
  const SN = 260;
  const sp = new Float32Array(SN * 3), sa = new Float32Array(SN * 3);
  for (let i = 0; i < SN; i++) {
    const big = Math.random() < 0.09;
    sp.set([(Math.random() - 0.5) * 16, 0.9 + Math.pow(Math.random(), 0.8) * 5.2, -9], i * 3);
    sa.set([big ? 13 + Math.random() * 8 : 2.2 + Math.random() * 2.6, Math.random(), big ? 1 : 0], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('aS', new THREE.BufferAttribute(sa, 3));
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: uStar,
    vertexShader: `attribute vec3 aS; uniform float uT, uDpr, uTw; varying float vA; varying float vK;
      void main(){ vec4 c = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = c;
        float tw = .55 + .45*sin(uT*(.5+aS.y*1.3) + aS.y*40.);
        vA = mix(.8, tw, uTw) * smoothstep(-.05, .5, c.y/c.w); vK = aS.z;
        gl_PointSize = aS.x * uDpr; }`,
    fragmentShader: `varying float vA; varying float vK;
      void main(){ vec2 p = gl_PointCoord*2.-1.; float a;
        if (vK > .5) { vec2 q = abs(p); float s = sqrt(q.x)+sqrt(q.y); a = smoothstep(1., .55, s) + smoothstep(.35, 0., length(p))*.6; }
        else { a = smoothstep(1., .1, length(p)); }
        gl_FragColor = vec4(vK > .5 ? vec3(1., .96, .82) : vec3(1., .99, .95), a*vA); }`,
  }));
  stars.renderOrder = -3;
  scene.add(stars);

  // moon: butter crescent with a soft halo
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uC: { value: new THREE.Color(0xf8e29a) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 uC; varying vec2 vUv;
      void main(){ vec2 p = (vUv-.5)*2.; float r = .42; float d = length(p);
        float disc = smoothstep(r+.008, r-.008, d);
        float cut = smoothstep(r-.03+.008, r-.03-.008, length(p - vec2(.2,.12)));
        float m = disc*(1.-cut);
        float halo = exp(-max(d-r,0.)*7.)*.3*(1.-disc);
        vec3 col = mix(vec3(1.,.97,.86), uC, m);
        gl_FragColor = vec4(col, max(m, halo));
        #include <colorspace_fragment>
      }`,
  }));
  moon.renderOrder = -2;
  scene.add(moon);

  // rocket + its dashed path
  const R = rocket();
  scene.add(R.group);
  const trailMat = new THREE.LineDashedMaterial({ color: P.plum, dashSize: 0.035, gapSize: 0.028, transparent: true, opacity: 0.5 });
  const trail = new THREE.Line(new THREE.BufferGeometry(), trailMat);
  scene.add(trail);
  let path: THREE.CatmullRomCurve3 | null = null;
  const TRAIL_N = 160;

  // hero props + structures, all on the globe
  const blob = blobMat();
  const blobGeo = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
  const placed: Placed[] = [];
  function place(obj: THREE.Group, h: number, theta: number, psi: number, tick: (t: number) => void, foot: number) {
    const outer = new THREE.Group(), inner = new THREE.Group();
    inner.add(obj); outer.add(inner);
    const b = new THREE.Mesh(blobGeo, blob); b.scale.setScalar(foot); b.position.y = 0.0015; outer.add(b);
    globe.add(outer);
    const p: Placed = { outer, inner, blob: b, h, theta, psi, tick };
    placed.push(p);
    return p;
  }
  const T = tree(), S = station();
  const pTree = place(T.group, T.h, 0, 0, () => {}, 0.09);
  const pSta = place(S.group, S.h, 0, 0, () => {}, 0.075);
  const structs: Structure[] = ids.map((id) => BUILDERS[id]());
  const pItems = structs.map((s, i) => place(s.group, s.h, (i + 1) * DELTA - PSI, PSI, s.tick, 0.15));

  let mobile = false, aspect = 1, W = 1, H = 1;
  // camera states: hero (dome) and work (near the horizon)
  const camH = { p: V(0, 1.03, 2.05), l: V(0, 1.08, 0) };
  const camW = { p: V(0, 1.12, 1.55), l: V(0, 1.14, 0) };

  function orient(p: Placed, beta: number, yaw: number, scale: number) {
    const q = qx(-p.theta).multiply(qz(-beta)).multiply(qy(yaw));
    p.outer.quaternion.copy(q);
    p.outer.position.copy(V(0, 1, 0).applyQuaternion(q));
    p.inner.scale.setScalar(scale);
    p.blob.userData.s = scale;
  }

  const tmp = V(0, 0, 0), tmp2 = V(0, 0, 0);
  // world point on plane z = zp under a screen point, for a camera state
  function atScreen(st: { p: THREE.Vector3; l: THREE.Vector3 }, nx: number, ny: number, zp: number) {
    cam.position.copy(st.p); cam.lookAt(st.l); cam.updateMatrixWorld();
    tmp.set(nx, ny, 0.5).unproject(cam).sub(cam.position).normalize();
    const k = (zp - cam.position.z) / tmp.z;
    return cam.position.clone().addScaledVector(tmp, k);
  }

  function layout(w: number, h: number, isMobile: boolean) {
    W = w; H = h; aspect = w / h; mobile = isMobile;
    cam.aspect = aspect; cam.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (mobile) {
      camH.p.set(0, 1.45, 4.8); camH.l.set(0, 1.2, 0);
      camW.p.set(0, 1.18, 2.0); camW.l.set(0, 0.86, 0);
    } else {
      const k = Math.max(1, 1.55 / aspect); // narrow desktop: back off
      camH.p.set(0, 1.03, 2.05 * k); camH.l.set(0, 1.08, 0);
      camW.p.set(0, 1.12, 1.55 * k); camW.l.set(0, 1.14, 0);
    }
    const ps = mobile ? 1.55 : 1;
    orient(pTree, mobile ? -0.5 : -0.6, 0.3, ps);
    orient(pSta, mobile ? 0.5 : 0.55, 0, ps);
    pItems.forEach((p) => orient(p, mobile ? 0 : 0.21, -0.55, mobile ? 1.05 : 1.22));

    // moon + rocket path from the hero view
    const mp = mobile ? atScreen(camH, 0.5, 0.2, -6) : atScreen(camH, 0.74, 0.66, -6);
    moon.position.copy(mp);
    moon.scale.setScalar(mobile ? 0.95 : 1.25);
    globe.quaternion.identity(); globe.updateMatrixWorld();
    S.yaw.getWorldPosition(tmp2);
    const start = tmp2.clone().add(V(0.02, 0.06, 0));
    const hover = mobile ? atScreen(camH, -0.35, 0.05, -0.6) : atScreen(camH, 0.14, 0.56, -0.6);
    // one smooth arc: up from the telescope, then over to the hover point
    const c1 = start.clone().add(V(0, hover.y - start.y, (hover.z - start.z) * 0.3).multiplyScalar(0.75));
    const curve = new THREE.QuadraticBezierCurve3(start, c1, hover);
    path = new THREE.CatmullRomCurve3(curve.getPoints(24));
    trail.geometry.dispose();
    trail.geometry = new THREE.BufferGeometry().setFromPoints(path.getSpacedPoints(TRAIL_N));
    trail.computeLineDistances();
    R.group.scale.setScalar(mobile ? 1.6 : 1.35);
  }

  const look = V(0, 0, 0), aim = V(0, 0, 0), ray = V(0, 0, 0);
  let yawS = -2.3, pitchS = 0.7;
  const qTmp = new THREE.Quaternion();

  function update(f: Frame) {
    const e = Math.max(0, Math.min(N + 2, f.e));
    globe.rotation.set(e * DELTA, 0, 0);
    const m = ss(0, 1, e) * (1 - ss(N + 1, N + 2, e));
    cam.position.lerpVectors(camH.p, camW.p, m);
    look.lerpVectors(camH.l, camW.l, m);
    cam.position.x += f.px * 0.05; cam.position.y -= f.py * 0.025;
    look.x += f.px * 0.015;
    cam.lookAt(look);
    cam.updateMatrixWorld();

    // rise over the horizon, stand, sink after
    const phi = e * DELTA;
    for (const p of placed) {
      const a = wrap(phi - p.theta) - p.psi;
      const s = ss(-0.8 * DELTA, -0.2 * DELTA, a) * (1 - ss(0.3 * DELTA, 0.85 * DELTA, a));
      const vis = s > 0.002;
      p.outer.visible = vis;
      if (!vis) continue;
      p.inner.position.y = -(1 - s) * (p.h + 0.03) * p.inner.scale.y;
      p.blob.scale.setScalar(Math.max(0.001, (p.blob.userData.s ?? 1) * (p === pTree ? 0.09 : p === pSta ? 0.075 : 0.15) * s));
      p.tick(f.t);
    }

    // rocket: drift in on its path, then idle
    if (path) {
      const u = f.rocketU;
      const pu = 1 - Math.pow(1 - u, 3);
      path.getPointAt(Math.min(0.9999, pu), R.group.position);
      path.getTangentAt(Math.min(0.9999, Math.max(0.02, pu)), tmp);
      const settle = ss(0.85, 1, u);
      tmp.lerp(V(0.25, 1, 0).normalize(), settle).normalize();
      R.group.quaternion.setFromUnitVectors(V(0, 1, 0), tmp);
      R.group.position.y += Math.sin(f.t * 0.7) * 0.012 * settle;
      R.group.position.x += Math.sin(f.t * 0.45) * 0.008 * settle;
      // scroll sends it off; it is back by contact
      const exit = ss(0.05, 0.75, e) * (1 - ss(N + 1.2, N + 2, e));
      if (exit > 0) {
        R.group.position.addScaledVector(V(-0.5, 2.4, -0.6), exit * exit);
        tmp.lerp(V(-0.2, 1, -0.2).normalize(), Math.min(1, exit * 3)).normalize();
        R.group.quaternion.setFromUnitVectors(V(0, 1, 0), tmp);
      }
      R.group.visible = exit < 0.98;
      R.flame.scale.set(1, 0.75 + 0.25 * Math.sin(f.t * 13) * f.tw + 0.4 * (1 - settle), 1);
      trail.geometry.setDrawRange(0, Math.floor(pu * TRAIL_N) + 1);
      trailMat.opacity = 0.5 * (1 - ss(0.1, 0.6, m));
      trail.visible = trailMat.opacity > 0.01;
    }

    // telescope: aim at the pointer, else at the rocket
    if (pSta.outer.visible) {
      scene.updateMatrixWorld();
      ray.set(f.px, -f.py, 0.5).unproject(cam).sub(cam.position).normalize();
      const k = (-1.2 - cam.position.z) / ray.z;
      aim.copy(cam.position).addScaledVector(ray, k).lerp(R.group.position, 1 - f.act);
      S.yaw.parent!.worldToLocal(aim);
      aim.sub(S.yaw.position);
      let yaw = Math.atan2(aim.x, aim.z);
      const ref = -2.3; // keep the eyepiece by the figure
      yaw = ref + Math.max(-1.1, Math.min(1.1, wrap(yaw - ref)));
      const pitch = Math.max(0.2, Math.min(1.25, Math.atan2(aim.y, Math.hypot(aim.x, aim.z))));
      yawS += wrap(yaw - yawS) * 0.08; pitchS += (pitch - pitchS) * 0.08;
      S.yaw.rotation.y = yawS; S.pitch.rotation.x = -pitchS;
      T.crown.quaternion.copy(qTmp.setFromAxisAngle(V(0, 0, 1), Math.sin(f.t * 0.7) * 0.012 + f.wind * 0.05));
    }

    uStar.uT.value = f.t; uStar.uTw.value = f.tw;
  }

  // silhouette circle on screen (CSS px): centre + radius, for the name arc
  const vh = V(0, 0, 0), up = V(0, 0, 0), top = V(0, 0, 0), ctr = V(0, 0, 0);
  function horizon() {
    vh.copy(cam.position); const d = vh.length(); vh.divideScalar(d);
    up.set(0, 1, 0).addScaledVector(vh, -vh.y).normalize();
    const ca = 1 / d, sa = Math.sqrt(1 - ca * ca);
    top.copy(vh).multiplyScalar(ca).addScaledVector(up, sa);
    ctr.copy(vh).multiplyScalar(ca);
    top.project(cam); ctr.project(cam);
    const cx = (ctr.x * 0.5 + 0.5) * W, cy = (-ctr.y * 0.5 + 0.5) * H, ty = (-top.y * 0.5 + 0.5) * H, tx = (top.x * 0.5 + 0.5) * W;
    return { cx: tx, cy, r: cy - ty, top: ty, ccx: cx };
  }

  return {
    layout, update, horizon,
    render: () => renderer.render(scene, cam),
    setDpr: (d: number) => { renderer.setPixelRatio(d); uStar.uDpr.value = d; renderer.setSize(W, H, false); },
    N, DELTA,
  };
}
export type HorizonScene = ReturnType<typeof createScene>;
