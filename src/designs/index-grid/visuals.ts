// one WebGLRenderer, one canvas: motif pass -> RT -> floating plane; blits for inline figs
import {
  WebGLRenderer, Scene, Camera, Mesh, PlaneGeometry, ShaderMaterial, WebGLRenderTarget,
  LinearFilter, Vector2, Vector4,
} from 'three';
import { motifVert, motifFrag, planeVert, planeFrag } from './shaders';

export interface Blit { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; id: number; visible: boolean }

export class Visuals {
  readonly canvas: HTMLCanvasElement;
  private r: WebGLRenderer;
  private cam = new Camera();
  private motifScene = new Scene();
  private planeScene = new Scene();
  private motif: ShaderMaterial;
  private plane: ShaderMaterial;
  private rt: WebGLRenderTarget;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  private w = 1; private h = 1;

  constructor(private overlay: boolean) {
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('aria-hidden', 'true');
    this.r = new WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
    this.r.setPixelRatio(1); // sizes handled in device px
    this.r.setClearColor(0x000000, 0);
    this.motif = new ShaderMaterial({
      vertexShader: motifVert, fragmentShader: motifFrag, depthTest: false, depthWrite: false,
      uniforms: {
        uTime: { value: 0 }, uA: { value: 0 }, uB: { value: 0 }, uMix: { value: 1 },
        uRes: { value: new Vector2(1, 1) }, uDpr: { value: 1 },
      },
    });
    const quad = new Mesh(new PlaneGeometry(2, 2), this.motif);
    quad.frustumCulled = false;
    this.motifScene.add(quad);
    this.rt = new WebGLRenderTarget(4, 4, { minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
    this.plane = new ShaderMaterial({
      vertexShader: planeVert, fragmentShader: planeFrag, transparent: true, depthTest: false, depthWrite: false,
      uniforms: {
        uTex: { value: this.rt.texture }, uView: { value: new Vector2(1, 1) }, uRect: { value: new Vector4() },
        uVel: { value: new Vector2() }, uScale: { value: 1 }, uAlpha: { value: 0 }, uReveal: { value: 1 }, uTime: { value: 0 },
      },
    });
    const pm = new Mesh(new PlaneGeometry(1, 1, 24, 18), this.plane);
    pm.frustumCulled = false;
    this.planeScene.add(pm);
    if (overlay) { this.canvas.className = 'ig-gl'; document.body.appendChild(this.canvas); }
  }

  // overlay: full viewport; else: big enough for the largest blit
  resize(cssW: number, cssH: number) {
    this.w = Math.max(1, Math.round(cssW * this.dpr));
    this.h = Math.max(1, Math.round(cssH * this.dpr));
    this.r.setSize(this.w, this.h, false);
    this.plane.uniforms.uView.value.set(cssW, cssH);
  }

  private setMotif(id: number, prev: number, mix: number, t: number, pw: number, ph: number) {
    const u = this.motif.uniforms;
    u.uA.value = id; u.uB.value = prev; u.uMix.value = mix; u.uTime.value = t;
    u.uRes.value.set(pw, ph); u.uDpr.value = this.dpr;
  }

  // draw each visible fig into its 2d canvas via the shared gl canvas
  blit(targets: Blit[], t: number) {
    for (const b of targets) {
      const cw = Math.round(b.canvas.clientWidth * this.dpr), ch = Math.round(b.canvas.clientHeight * this.dpr);
      if (!cw || !ch) continue;
      if (b.canvas.width !== cw || b.canvas.height !== ch) { b.canvas.width = cw; b.canvas.height = ch; }
      if (cw > this.w || ch > this.h) this.resize(Math.max(cw, this.w) / this.dpr, Math.max(ch, this.h) / this.dpr);
      this.r.setRenderTarget(null);
      this.r.setScissorTest(true);
      this.r.setViewport(0, this.h - ch, cw, ch);
      this.r.setScissor(0, this.h - ch, cw, ch);
      this.setMotif(b.id, b.id, 1, t, cw, ch);
      this.r.render(this.motifScene, this.cam);
      b.ctx.drawImage(this.canvas, 0, 0, cw, ch, 0, 0, cw, ch);
    }
    this.r.setScissorTest(false);
    this.r.setViewport(0, 0, this.w, this.h);
  }

  // floating plane; rect in css px (cx, cy, w, h)
  drawPlane(s: { a: number; b: number; mix: number; t: number; x: number; y: number; w: number; h: number; vx: number; vy: number; alpha: number; reveal: number }) {
    this.r.setRenderTarget(null);
    this.r.clear();
    if (s.alpha <= 0) return;
    const pw = Math.round(s.w * this.dpr), ph = Math.round(s.h * this.dpr);
    if (this.rt.width !== pw || this.rt.height !== ph) this.rt.setSize(pw, ph);
    this.setMotif(s.a, s.b, s.mix, s.t, pw, ph);
    this.r.setRenderTarget(this.rt);
    this.r.render(this.motifScene, this.cam);
    this.r.setRenderTarget(null);
    const u = this.plane.uniforms;
    u.uRect.value.set(s.x, s.y, s.w, s.h);
    u.uVel.value.set(s.vx, s.vy);
    u.uScale.value = 0.94 + 0.06 * s.alpha;
    u.uAlpha.value = s.alpha;
    u.uReveal.value = s.reveal;
    u.uTime.value = s.t;
    this.r.autoClear = false;
    this.r.render(this.planeScene, this.cam);
    this.r.autoClear = true;
  }

  clear() { this.r.setRenderTarget(null); this.r.clear(); }
}
