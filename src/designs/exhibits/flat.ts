// phones + reduced motion: flat screens in the page flow. the one renderer draws each sim offscreen,
// then copies it into that card's 2D canvas. reduced motion: one still per sim, no loop.
import * as THREE from 'three';
import type { Sim } from './sim';
import { blitFrag } from './look';

export function flat(sims: Sim[], canvases: HTMLCanvasElement[], still: boolean) {
  const W = 768, H = 480;
  const gl = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: false, preserveDrawingBuffer: false });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }',
    fragmentShader: blitFrag, uniforms: { tMap: { value: null }, uTime: { value: 0 } }, depthTest: false,
  });
  const scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); q.frustumCulled = false; scene.add(q);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const ctx = canvases.map(c => { c.width = W; c.height = H; return c.getContext('2d')!; });

  const paint = (i: number, t: number) => {
    sims[i].render(renderer);
    mat.uniforms.tMap.value = sims[i].rt.texture; mat.uniforms.uTime.value = t;
    renderer.setRenderTarget(null); renderer.render(scene, cam);
    ctx[i].drawImage(gl, 0, 0);
  };

  if (still) { sims.forEach((_, i) => paint(i, 0)); renderer.dispose(); return; }

  const vis = new Set<number>();
  const io = new IntersectionObserver(es => { for (const e of es) { const i = canvases.indexOf(e.target as HTMLCanvasElement); e.isIntersecting ? vis.add(i) : vis.delete(i); } kick(); });
  canvases.forEach((c, i) => { io.observe(c); paint(i, 0); });
  let raf = 0, last = 0;
  document.addEventListener('visibilitychange', kick);
  function kick() { if (!raf && vis.size && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now: number) {
    raf = 0; const dt = Math.min(.05, (now - last) / 1000); last = now;
    for (const i of vis) { sims[i].step(dt); paint(i, now / 1000); }
    if (vis.size && !document.hidden) raf = requestAnimationFrame(frame);
  }
}
