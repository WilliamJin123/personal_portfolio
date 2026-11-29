// sim base: each sim owns a small MSAA target; geometry sims share one Draw2D.
import * as THREE from 'three';
import { Draw2D } from './draw2d';
import { P } from './palette';

export const SW = 384, SH = 240;
export const rng = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (x: number) => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };

export const makeRT = () => {
  const rt = new THREE.WebGLRenderTarget(SW, SH, { samples: 4, depthBuffer: false });
  rt.texture.generateMipmaps = false;
  rt.texture.minFilter = THREE.LinearFilter;
  return rt;
};

let shared: Draw2D | null = null;
export const draw2d = () => (shared ??= new Draw2D(SW, SH));

export abstract class Sim {
  rt = makeRT();
  t = 0;
  abstract step(dt: number): void;
  abstract render(r: THREE.WebGLRenderer): void;
  // advance with fixed steps; used for warm start and stills
  warm(sec: number, h = 1 / 30) { for (let s = 0; s < sec; s += h) this.step(h); }
}

export abstract class GeoSim extends Sim {
  abstract draw(d: Draw2D): void;
  render(r: THREE.WebGLRenderer) {
    const d = draw2d(); d.begin(); d.rect(0, 0, SW, SH, P.bg); this.draw(d); d.render(r, this.rt);
  }
}

const quadGeo = new THREE.PlaneGeometry(2, 2);
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
export abstract class ShaderSim extends Sim {
  scene = new THREE.Scene();
  mat: THREE.ShaderMaterial;
  constructor(frag: string, uniforms: Record<string, THREE.IUniform>) {
    super();
    this.mat = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }',
      fragmentShader: frag, uniforms: { uT: { value: 0 }, uRes: { value: new THREE.Vector2(SW, SH) }, ...uniforms },
      depthTest: false, depthWrite: false,
    });
    const m = new THREE.Mesh(quadGeo, this.mat); m.frustumCulled = false; this.scene.add(m);
  }
  render(r: THREE.WebGLRenderer) { this.mat.uniforms.uT.value = this.t; r.setRenderTarget(this.rt); r.render(this.scene, quadCam); }
}
