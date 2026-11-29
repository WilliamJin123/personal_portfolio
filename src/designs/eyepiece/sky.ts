// the sky seen through the lens: deep star field, faint dusk haze, one object per sight
import * as THREE from 'three';
import { glowPoints, pxScale, fatLines, rng, ss } from './kit';
import { BUILD, type SkyObj } from './objects';
import { SIGHTS } from './data';

export const STEP = 15; // world units between sights
export const DIST = 10.5;

export function createSky(mobile: boolean) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  const N = SIGHTS.length;
  const at = (i: number) => new THREE.Vector3(i * STEP, Math.sin(i * 1.3) * 2.2, 0);

  // twilight backdrop fixed to the camera: dusky lavender to rose-violet
  const backMat = new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: /* glsl */ `varying vec2 vUv;
      void main(){
        vec3 top = vec3(0.255, 0.22, 0.42), mid = vec3(0.33, 0.25, 0.47), bot = vec3(0.47, 0.29, 0.47);
        float y = vUv.y;
        vec3 c = y > 0.5 ? mix(mid, top, (y - 0.5) * 2.0) : mix(bot, mid, y * 2.0);
        c += vec3(0.06, 0.03, 0.05) * smoothstep(0.75, 0.0, length(vUv - vec2(0.5, 0.35)));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), backMat);
  back.position.z = -190; back.renderOrder = -10;
  camera.add(back); scene.add(camera);

  // star field along the whole slew
  const r = rng(42);
  const NS = mobile ? 2200 : 3600;
  const bg = glowPoints(NS, { twinkle: 0.35, core: 0.5 });
  const tints = ['#fff7ec', '#fff7ec', '#e6ecff', '#e6ecff', '#ffd9e6', '#d9fff1', '#fff0c2'];
  for (let i = 0; i < NS; i++) {
    const z = -6 - Math.pow(r(), 0.7) * 90;
    const d = DIST - z, half = d * Math.tan(THREE.MathUtils.degToRad(19));
    const x = -half + r() * ((N - 1) * STEP + 2 * half), y = (r() - 0.5) * 2 * half + Math.sin((x / STEP) * 1.3) * 2.2 * 0.5;
    const big = r() < 0.04;
    bg.set(i, x, y, z, tints[Math.floor(r() * tints.length)], (big ? 0.12 : 0.035 + r() * 0.05) * (1 + (-z / 40)), big ? 0.95 : 0.25 + r() * 0.55);
  }
  bg.dirty();
  scene.add(bg.pts);

  // dusk haze far behind: slow noise, rose and teal, very faint
  const hazeMat = new THREE.ShaderMaterial({
    depthWrite: false, transparent: true,
    uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: /* glsl */ `uniform float uT; varying vec2 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * n(p); p *= 2.03; a *= 0.5; } return s; }
      void main(){
        vec2 p = vP * 0.018;
        float a = fbm(p + vec2(uT * 0.004, 0.0)), b = fbm(p * 1.7 + 4.0);
        vec3 c = mix(vec3(0.95, 0.62, 0.74), vec3(0.55, 0.85, 0.82), b);
        float k = smoothstep(0.4, 0.85, a) * 0.2;
        gl_FragColor = vec4(c * k, 1.0);
      }`,
  });
  hazeMat.blending = THREE.AdditiveBlending;
  const haze = new THREE.Mesh(new THREE.PlaneGeometry((N + 4) * STEP * 4, 420), hazeMat);
  haze.position.set(((N - 1) * STEP) / 2, 0, -110);
  scene.add(haze);

  const objs: (SkyObj & { home: THREE.Vector3 })[] = SIGHTS.map((s, i) => {
    const o = BUILD[s.id]();
    const home = at(i);
    o.group.position.copy(home);
    scene.add(o.group);
    return { ...o, home };
  });

  const look = new THREE.Vector3(), pos = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  // f: sight index (fractional), px/py: pointer -1..1
  function set(f: number, t: number, px = 0, py = 0) {
    const k = Math.max(0, Math.min(N - 1, f));
    const i0 = Math.floor(k), i1 = Math.min(N - 1, i0 + 1), u = k - i0;
    a.copy(at(i0)); b.copy(at(i1));
    look.lerpVectors(a, b, u);
    const swing = Math.sin(Math.PI * u); // slight pull-back mid slew
    pos.set(look.x + px * 0.35, look.y + py * 0.25, DIST + swing * 2.2);
    camera.position.copy(pos);
    camera.lookAt(look.x + px * 0.12, look.y + py * 0.08, 0);
    objs.forEach((o, i) => {
      const near = Math.abs(i - k) < 1.05;
      o.group.visible = near;
      if (near) o.tick(t + i * 7);
    });
    bg.mat.uniforms.uT.value = t;
    hazeMat.uniforms.uT.value = t;
  }

  function resize(px: number) {
    camera.aspect = 1; camera.updateProjectionMatrix();
    pxScale.value = px / (2 * Math.tan(THREE.MathUtils.degToRad(17)));
    fatLines.forEach((m) => m.resolution.set(px, px));
  }
  return { scene, camera, set, resize, N, focus: (f: number) => ss(0, 1, f) };
}
export type Sky = ReturnType<typeof createSky>;
