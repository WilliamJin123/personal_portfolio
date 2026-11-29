// code-drawn product scenes (no AI images): one shader, a motif per build; paint = soft film-like fill, line = hairline drawing
// one offscreen renderer feeds every card canvas; only canvases on screen animate (~30 fps)
import * as THREE from 'three';
import { NOISE, SKY } from '../b6/gl';

const KIND: Record<string, number> = { autobrowse: 0, tract: 1, backtrack: 2, 'swarm-rag': 3, 'solana-sdk': 4, csc: 5, 'food-for-good': 6, stitch: 7, hiya: 8, batch: 9, volleyclip: 10, 'kan-cppn': 11 };
// top, horizon, ground per scene (night / dawn / day palettes)
const PAL: Record<number, [string, string, string]> = {
  0: ['#030814', '#0d2a3a', '#02060c'], 1: ['#0a0620', '#3a1d6e', '#07051a'], 2: ['#1b1440', '#ff9a52', '#1a0f14'],
  3: ['#030820', '#1f3f78', '#0c1c34'], 4: ['#120a32', '#2f8f7a', '#0b0a22'], 5: ['#3d8fe0', '#bfe3ff', '#2a6fb8'],
  6: ['#6a8ed0', '#ffc46b', '#5a4a1c'], 7: ['#3a2a6a', '#ff9f8a', '#2a1a3a'], 8: ['#7f6bb8', '#ffc0d6', '#4c6a3a'],
  9: ['#4a6aa8', '#ffb35a', '#5a2e10'], 10: ['#2f86e0', '#d8f1ff', '#e9cf9a'], 11: ['#02040e', '#0d1d40', '#01030a'],
};

const frag = /* glsl */ `
precision highp float;
uniform vec2 uRes; uniform float uT, uKind, uLine; uniform vec3 uTop, uHor, uGnd, uC, uC2;
varying vec2 vUv;
${NOISE}
${SKY}
float K(float k){ return 1. - step(.5, abs(uKind - k)); }
// ridge height at x; far = 0, near = 2
float ridge(float x, float i){ return .42 - i*.09 + (fbm(vec2(x*(2.2 + i*1.3) + i*7.3, i*3.1)) - .5)*(.16 - i*.02) + .04*sin(x*3. + i*2.); }
float hair(float d, float w){ float e = abs(d)/max(fwidth(d), 1e-4); return smoothstep(w, 0., e) + .18*exp(-e*.35); } // core + soft glow
void main(){
  vec2 uv = vUv, px = uv*uRes; float a = uRes.x/uRes.y, x = uv.x*a, t = uT;
  float night = K(0.) + K(1.) + K(3.) + K(4.) + K(11.);
  float hz = .42;
  // sky
  vec3 sky = mix(uHor, uTop, smoothstep(hz - .02, 1., uv.y));
  sky += uHor * exp(-abs(uv.y - hz)*14.) * .35;
  float st = night + .3*K(2.);
  vec3 col = sky + stars(px*.9, 1.) * st;
  float L = 0.; vec3 lc = uC; // line mode accumulator
  // clouds (day / dawn scenes)
  float cl = smoothstep(.55, .78, fbm(vec2(x*1.4 + t*.01, uv.y*4.)));
  float day = K(5.) + K(6.) + K(8.) + K(9.) + K(10.) + K(2.) + K(7.);
  col = mix(col, mix(vec3(1.), uHor, .35), cl * day * .75 * smoothstep(hz, hz + .2, uv.y));
  L += hair(fbm(vec2(x*1.4 + t*.01, uv.y*4.)) - .62, 1.) * day * step(hz + .1, uv.y) * .35;

  // motifs in the sky
  if(K(0.) > 0.){ // aurora: two soft folding curtains with rays
    for(int k = 0; k < 2; k++){ float f = float(k);
      float c = .66 + .1*f + .06*sin(x*(1.7 + f*.8) + t*.12 + f*2.) + .05*fbm(vec2(x*1.2 + f*5., t*.04));
      float dy = uv.y - c, band = exp(-pow(max(dy, 0.)/(.18 - f*.05), 2.)) * smoothstep(-.03, .0, dy);
      float rays = .55 + .45*fbm(vec2(x*18. + f*9., t*.1));
      col += mix(uC, uC2, f*.7 + .25*smoothstep(0., .15, dy)) * band * rays * (.85 - f*.3);
      L += hair(dy, 1.4) * (.9 - f*.3) + band * rays * .35;
    }
  }
  if(K(2.) > 0. || K(6.) > 0. || K(9.) > 0.){ // low sun; backtrack: rings of light rolling out from it
    vec2 s = vec2(a*.62, hz + .03); float r = length(vec2(x, uv.y) - s);
    col += uHor * (exp(-r*9.) * 1.2 + exp(-r*2.5)*.25);
    float ring = sin(r*55. - t*1.6) * exp(-r*2.6) * K(2.);
    col += uC * max(ring, 0.) * .35 * smoothstep(hz, hz + .05, uv.y);
    L += hair(r - .04, 1.5) + hair(sin(r*55. - t*1.6), 1.) * exp(-r*2.2) * K(2.) * step(hz, uv.y);
  }
  if(K(3.) > 0. || K(11.) > 0.){ // milky way band
    vec2 m = vec2(x*.8 + uv.y*.6, -x*.6 + uv.y*.8);
    col += (uC2*.6 + .05) * exp(-pow((m.y - .35)/.13, 2.)) * fbm(m*6. + 3.) * .7;
  }
  if(K(4.) > 0.){ // light trails arcing between two peaks
    for(int k = 0; k < 3; k++){ float f = float(k);
      float y = hz + .2 + .1*f - 1.6*pow((x - a*.5)/a, 2.)*(1.2 + .3*f);
      float d = uv.y - y; col += mix(uC, uC2, f*.5) * exp(-abs(d)*240.) * .8; L += hair(d, 1.2); }
  }
  if(K(7.) > 0.){ // cloud strips like film frames
    float b = fract(uv.y*9.); float strip = smoothstep(.1, .3, b) * smoothstep(.7, .5, b) * smoothstep(.45, .7, fbm(vec2(x*2. + t*.02, floor(uv.y*9.))));
    col = mix(col, mix(uC, vec3(1.), .4), strip * .55 * step(hz, uv.y)); L += hair(b - .5, 1.) * step(hz + .05, uv.y) * .4;
  }
  if(K(11.) > 0.){ // spline curves of light
    for(int k = 0; k < 5; k++){ float f = float(k);
      float y = .55 + .08*f + .06*sin(x*(1.5 + f*.4) + f + t*.1);
      float d = uv.y - y; col += uC * exp(-abs(d)*300.) * .7; L += hair(d, 1.1); }
  }

  // ground: water (mirror) or three ridges
  float water = K(0.) + K(5.) + K(10.);
  if(water > 0. && uv.y < hz){
    float my = 2.*hz - uv.y + .004*sin(px.y*.9 + t);
    vec3 refl = mix(uHor, uTop, smoothstep(hz - .02, 1., my));
    if(K(0.) > 0.){ float c = .7 + .07*sin(x*2.3 + t*.15); refl += mix(uC, uC2, .3) * exp(-pow((my - c)/.11, 2.)) * .5; }
    vec3 sea = mix(refl, uGnd, smoothstep(hz, 0., uv.y) * .7);
    sea += vec3(1.) * step(.985, vn(vec2(x*90., uv.y*600.))) * (K(5.) + K(10.)) * .5;
    if(K(10.) > 0.){ float sand = .2 + .08*sin(x*2.); sea = mix(sea, uGnd, step(uv.y, sand)); L += hair(uv.y - sand, 1.2); }
    col = sea; L += hair(uv.y - hz, 1.2);
    for(int k = 1; k < 7; k++){ float yy = hz - pow(float(k)/7., 1.6)*hz; L += hair(uv.y - yy, 1.) * .25 * step(.5, fract(x*3. + float(k)*.37)); }
  } else if(water < .5){
    for(int k = 0; k < 3; k++){ float i = float(k);
      float r = ridge(x, i); if(K(4.) > 0. && k == 0) r += .22*max(0., 1. - abs(x - a*.33)*3.) + .2*max(0., 1. - abs(x - a*.68)*3.2);
      vec3 g = mix(mix(uHor, uGnd, .5), uGnd, i*.42);
      g *= .82 + .3*fbm(vec2(x*9. + i*4., uv.y*22.)); // brush grain
      g += uHor * exp(-(r - uv.y)*90.) * (.45 - i*.12); // lit ridge top
      if(uv.y < r){ col = g; if(k == 2) col *= .8; }
      L += hair(uv.y - r, 1.3) * (uv.y > ridge(x, i + 1.) || k == 2 ? 1. : 0.);
    }
    float gnd = smoothstep(ridge(x, 2.), ridge(x, 2.) - .3, uv.y);
    if(K(1.) > 0. && uv.y < ridge(x, 1.)){ // river delta: channels split as they come near
      float z = 1./max(hz - uv.y + .02, .02), gx = (x - a*.5)*z*.35;
      float ch = abs(fract(gx*(1. + .25*floor(z*.5)) + fbm(vec2(z*.35, 1.))*1.4) - .5);
      float riv = smoothstep(.06, .0, ch) * smoothstep(1., 4., z);
      col = mix(col, mix(uC, uC2, .4), riv * .9); L += hair(ch - .03, 1.) * smoothstep(1., 4., z);
    }
    if(K(3.) > 0. || K(8.) > 0. || K(9.) > 0.){ // fireflies / petals / leaves drift
      for(int k = 0; k < 2; k++){ float s = k == 0 ? 46. : 90.;
        vec2 q = px/s + vec2(t*.05*(K(8.) + K(9.)), t*(.03 - .08*(K(8.) + K(9.)))), id = floor(q);
        vec2 o = vec2(h21(id), h21(id + 4.)) - .5; o += .25*vec2(sin(t*.7 + h21(id)*9.), cos(t*.6 + h21(id + 2.)*9.));
        float d = length((fract(q) - .5 - o*.6)*s), on = step(.72, h21(id + 7.));
        float g = (exp(-d*d/(k == 0 ? 5. : 9.)) + .35*exp(-d*d/(k == 0 ? 60. : 120.))) * on * (.6 + .4*sin(t*2. + h21(id)*20.));
        col += mix(uC, vec3(1., .95, .7), .5*K(3.)) * g * (K(3.)*1.6 + (K(8.) + K(9.))*.9) * step(uv.y, hz + .35*(K(8.) + K(9.)));
        L += g * 1.2;
      }
    }
    col = mix(col, col*.6, gnd*.5);
  }
  // line mode: dark ground, hairlines in brand colour, stars kept
  if(uLine > .5){
    vec3 bg = mix(vec3(.012, .016, .045), mix(uTop, vec3(.02, .025, .06), .85), smoothstep(0., 1., uv.y));
    col = bg + col*.07 + stars(px*.9, 1.) * .5 + mix(uC, uC2, uv.y) * min(L, 1.4) * 1.15;
  }
  col += (h21(px + fract(t)) - .5)/255.;
  gl_FragColor = vec4(col, 1.);
}`;

const hex = (h: string) => new THREE.Color(h);
export function codeScenes(canvases: HTMLCanvasElement[], still: boolean) {
  if (!canvases.length) return;
  const W = 1280, H = 720;
  const gl = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: false });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  const u = { uRes: { value: new THREE.Vector2(W, H) }, uT: { value: 0 }, uKind: { value: 0 }, uLine: { value: 0 }, uTop: { value: hex('#000') }, uHor: { value: hex('#000') }, uGnd: { value: hex('#000') }, uC: { value: hex('#fff') }, uC2: { value: hex('#fff') } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: frag, depthTest: false });
  const scene = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); q.frustumCulled = false; scene.add(q);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const ctx = new Map<HTMLCanvasElement, CanvasRenderingContext2D>();
  for (const c of canvases) { c.width = W; c.height = H; ctx.set(c, c.getContext('2d')!); }
  const draw = (c: HTMLCanvasElement, t: number) => {
    const d = c.dataset, k = KIND[d.scene!] ?? 0, p = PAL[k], c1 = d.c!, c2 = d.c2!;
    u.uKind.value = k; u.uLine.value = c.dataset.line !== undefined ? 1 : 0; u.uT.value = t + k * 13;
    u.uTop.value.set(p[0]); u.uHor.value.set(p[1]); u.uGnd.value.set(p[2]); u.uC.value.set(c1); u.uC2.value.set(c2);
    renderer.render(scene, cam); ctx.get(c)!.drawImage(gl, 0, 0);
  };
  canvases.forEach((c) => draw(c, 0));
  if (still) { renderer.dispose(); return; }
  const vis = new Set<HTMLCanvasElement>();
  const io = new IntersectionObserver((es) => { for (const e of es) e.isIntersecting ? vis.add(e.target as HTMLCanvasElement) : vis.delete(e.target as HTMLCanvasElement); kick(); });
  canvases.forEach((c) => io.observe(c));
  let raf = 0, last = 0;
  document.addEventListener('visibilitychange', kick);
  function kick() { if (!raf && vis.size && !document.hidden) raf = requestAnimationFrame(frame); }
  function frame(now: number) {
    raf = 0;
    if (now - last > 33) { last = now; for (const c of vis) if (!c.checkVisibility || c.checkVisibility({ visibilityProperty: true })) draw(c, now / 1000); }
    if (vis.size && !document.hidden) raf = requestAnimationFrame(frame);
  }
}
