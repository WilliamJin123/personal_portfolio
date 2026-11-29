// batch 6 shared GLSL + a full-screen shader runner with a frame-time DPR guard
import * as THREE from 'three';

export const NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for(int i = 0; i < 5; i++){ s += a*vn(p); p = m*p; a *= .5; } return s; }
float fbm3(vec2 p){ float a = .5, s = 0.; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for(int i = 0; i < 3; i++){ s += a*vn(p); p = m*p; a *= .5; } return s; }

float fbm6(vec2 p){ float a = .5, s = 0.; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for(int i = 0; i < 6; i++){ s += a*vn(p); p = m*p; a *= .5; } return s; }
`;

// comet: head, blue ion tail, curved gold dust tail, 2 split fragments; needs uHead (css px, y up), uAng, uLen, uSplit, uGlow, uT
export const COMET = /* glsl */ `
uniform vec2 uHead; uniform float uAng, uLen, uSplit, uGlow;
vec3 comet(vec2 p){
  vec2 d = p - uHead;
  vec2 dir = vec2(cos(uAng), sin(uAng)), nrm = vec2(-dir.y, dir.x);
  float u = dot(d, dir), v = dot(d, nrm);
  float r = length(d);
  vec3 c = vec3(0.);
  // head: tight core + small coma
  c += vec3(1.) * exp(-r*r/(2.2*2.2)) * 1.6;
  c += vec3(.75, .86, 1.) * exp(-r/(10.*uGlow)) * .55;
  c += vec3(1., .86, .7) * exp(-r/(38.*uGlow)) * .12;
  if(u > 0.){
    float L = uLen;
    // ion tail: straight, narrow, blue, fine streamers
    float wi = .9 + u*.010;
    float st = .72 + .28*vn(vec2(u*.012 - uT*.5, v*.35));
    c += vec3(.55, .74, 1.) * exp(-v*v/(wi*wi)) * exp(-u/(L*.55)) * st * .9;
    c += vec3(.55, .74, 1.) * exp(-abs(v)/(wi*5.)) * exp(-u/(L*.35)) * .10;
    // dust tail: curved, wider, white-gold
    float vd = v + .55*u*u/L;
    float wd = 1.6 + u*.045;
    c += vec3(1., .87, .68) * exp(-vd*vd/(wd*wd)) * exp(-u/(L*.32)) * .55;
  }
  // split fragments trail the head
  for(int k = 1; k <= 2; k++){
    float fk = float(k);
    vec2 o = uHead + dir*(15.*fk) + nrm*(fk == 1. ? 4. : -3.5);
    vec2 e = p - o; float rr = length(e);
    float ue = dot(e, dir), ve = dot(e, nrm);
    float f = uSplit * (fk == 1. ? 1. : .7);
    c += vec3(.92, .95, 1.) * exp(-rr*rr/(1.3*1.3)) * f;
    if(ue > 0.) c += vec3(.7, .82, 1.) * exp(-ve*ve/(.7 + ue*.01)) * exp(-ue/(uLen*.18)) * .45 * f;
  }
  return c;
}
`;

// perspective dusk sky by elevation e (tan of angle over the horizon), n = night; 2-layer star field; needs NOISE, uT
export const SKY = /* glsl */ `
vec3 skyCol(float e, float n){
  vec3 gold = vec3(1., .74, .46), rose = vec3(.93, .50, .58), vio = vec3(.42, .30, .62),
       ultra = vec3(.11, .14, .38), deep = vec3(.03, .04, .13);
  vec3 c = mix(gold, rose, smoothstep(.0, .06, e));
  c = mix(c, vio, smoothstep(.05, .2, e));
  c = mix(c, ultra, smoothstep(.18, .5, e));
  c = mix(c, deep, smoothstep(.5, 1.2, e));
  vec3 nt = mix(vec3(.07, .07, .18), vec3(.016, .022, .07), smoothstep(-.05, .8, e));
  nt += vec3(.12, .06, .1) * exp(-max(e, 0.)*12.) * .6;
  return mix(c, nt, n);
}
vec3 stars(vec2 px, float vis){
  vec3 col = vec3(0.);
  for(int l = 0; l < 2; l++){
    float cs = l == 0 ? 6. : 21.;
    vec2 g = px / cs, id = floor(g), fr = fract(g) - .5;
    float r0 = h21(id + float(l)*17.);
    vec2 o = vec2(h21(id + 3.7), h21(id + 9.1)) - .5;
    float b = pow(r0, l == 0 ? 24. : 9.);
    float dd = length((fr - o*.8)*cs);
    float tw = .8 + .2*sin(uT*(1. + 2.*r0) + r0*40.);
    vec3 tint = mix(vec3(.8, .86, 1.), vec3(1., .88, .8), h21(id + 5.));
    col += tint * b * exp(-dd*dd/(l == 0 ? .3 : .65)) * vis * tw * (l == 0 ? 1.2 : 1.9);
  }
  return col;
}
`;

export interface Comet { head: [number, number]; ang: number; len: number; split: number; glow: number }

// runs one fragment shader over the viewport; uRes, uDpr, uT, uMob are provided
export function fullscreen(canvas: HTMLCanvasElement, frag: string, extra: Record<string, THREE.IUniform>) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  const cap = Math.min(devicePixelRatio || 1, 2); // 2: retina Macs read 1.5 as soft
  let dpr = cap;
  const uni: Record<string, THREE.IUniform> = {
    uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: dpr }, uT: { value: 0 }, uMob: { value: 0 },
    uHead: { value: new THREE.Vector2(0, 0) }, uAng: { value: 0 }, uLen: { value: 400 }, uSplit: { value: 0 }, uGlow: { value: 1 },
    ...extra,
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: frag,
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let W = 1, H = 1;
  function size(w: number, h: number) {
    W = w; H = h;
    uni.uMob.value = w < 761 ? 1 : 0;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    const b = renderer.getDrawingBufferSize(new THREE.Vector2());
    uni.uRes.value.copy(b); uni.uDpr.value = b.x / w;
  }
  let slow = 0, fast = 0, last = performance.now();
  function render(t: number, c?: Comet) {
    const now = performance.now(), dt = now - last; last = now;
    if (dt > 24 && dt < 200) { if (++slow > 20 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); size(W, H); slow = 0; fast = 0; } } else slow = Math.max(0, slow - 1);
    if (dt < 18) { if (++fast > 240 && dpr < cap) { dpr = Math.min(cap, dpr + 0.25); size(W, H); fast = 0; } } else fast = 0; // climb back after ~4 s of clean frames
    uni.uT.value = t;
    if (c) { // y-down css px -> y-up
      uni.uHead.value.set(c.head[0], H - c.head[1]); uni.uAng.value = -c.ang;
      uni.uLen.value = c.len; uni.uSplit.value = c.split; uni.uGlow.value = c.glow;
    }
    renderer.render(scene, cam);
  }
  return { size, render, uni };
}
