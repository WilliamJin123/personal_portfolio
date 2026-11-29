// one offscreen renderer for every project sim; a sim may feed several canvases (float preview, card, detail)
// only canvases on screen animate; reduced motion: one still each
import * as THREE from 'three';
import { blitFrag } from '../exhibits/look';
import type { Sim } from '../exhibits/sim';
import { simFor } from './sims';

export function paint(canvases: HTMLCanvasElement[], still: boolean) {
  const W = 768, H = 480;
  const gl = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: false });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }',
    fragmentShader: blitFrag, uniforms: { tMap: { value: null }, uTime: { value: 0 } }, depthTest: false,
  });
  const scene = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); q.frustumCulled = false; scene.add(q);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const sims = new Map<string, Sim>(), ctx = new Map<HTMLCanvasElement, CanvasRenderingContext2D>();
  for (const c of canvases) {
    const id = c.dataset.sim!;
    if (!sims.has(id)) sims.set(id, simFor(id));
    c.width = W; c.height = H; ctx.set(c, c.getContext('2d')!);
  }
  const draw = (id: string, t: number, to: HTMLCanvasElement[]) => {
    const s = sims.get(id)!; s.render(renderer);
    mat.uniforms.tMap.value = s.rt.texture; mat.uniforms.uTime.value = t;
    renderer.setRenderTarget(null); renderer.render(scene, cam);
    for (const c of to) ctx.get(c)!.drawImage(gl, 0, 0);
  };
  const group = (cs: Iterable<HTMLCanvasElement>) => {
    const m = new Map<string, HTMLCanvasElement[]>();
    for (const c of cs) { const id = c.dataset.sim!; (m.get(id) ?? m.set(id, []).get(id)!).push(c); }
    return m;
  };
  for (const [id, cs] of group(canvases)) draw(id, 0, cs);
  if (still) { renderer.dispose(); return; }

  const vis = new Set<HTMLCanvasElement>();
  // on screen but faded or hidden (deck planes, stacked previews): skip
  const shown = (c: HTMLCanvasElement) => !c.checkVisibility || c.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const io = new IntersectionObserver((es) => { for (const e of es) e.isIntersecting ? vis.add(e.target as HTMLCanvasElement) : vis.delete(e.target as HTMLCanvasElement); kick(); });
  canvases.forEach((c) => io.observe(c));
  let raf = 0, last = 0;
  document.addEventListener('visibilitychange', kick);
  function kick() { if (!raf && vis.size && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now: number) {
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (const [id, cs] of group([...vis].filter(shown))) { sims.get(id)!.step(dt); draw(id, now / 1000, cs); }
    if (vis.size && !document.hidden) raf = requestAnimationFrame(frame);
  }
}
