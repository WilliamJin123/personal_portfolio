// scroll story: hero -> into the eyepiece -> one sight per viewport -> back out -> index
import * as THREE from 'three';
import Lenis from 'lenis';
import { createHero, type Hero } from './hero';
import { createSky, type Sky } from './sky';
import { ss } from './kit';

THREE.ColorManagement.enabled = false; // pastel hex in, same hex out

const root = document.documentElement;
const reduce = root.classList.contains('rm');
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll(s)) as T[];
const mobile = matchMedia('(max-width: 760px)').matches;

const LENS_BG = 0x413866;
const APPROACH = 0.34; // hero dolly stops here: scope close, no tube frames
const canvas = $<HTMLCanvasElement>('#gl');

let renderer: THREE.WebGLRenderer | null = null, hero: Hero | null = null, sky: Sky | null = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  hero = createHero(mobile);
  sky = createSky(mobile);
} catch { root.classList.add('no-gl'); renderer = null; }

// overlay in css px: pastel page that fades over the hero, then the lens disc
const ov = new THREE.Scene();
const ovCam = new THREE.OrthographicCamera(0, 1, 0, -1, -1, 1);
const uLens = { value: new THREE.Vector3(0, 0, 100) }; // x, y, r (px)
const fadeMat = new THREE.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false,
  uniforms: { uA: { value: 0 }, uH: { value: 800 }, uLens },
  vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position,1.); vP = vec2(w.x, -w.y); gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: /* glsl */ `uniform float uA; uniform float uH; uniform vec3 uLens; varying vec2 vP;
    void main(){
      float y = clamp(vP.y / uH, 0.0, 1.0);
      vec3 c = mix(vec3(0.80, 0.765, 0.905), vec3(0.965, 0.85, 0.875), smoothstep(0.0, 1.0, y));
      float d = length(vP - uLens.xy) / max(uLens.z, 1.0);
      c += vec3(0.05, 0.04, 0.03) * exp(-max(d - 1.0, 0.0) * 2.2); // warm light round the lens
      gl_FragColor = vec4(c, uA);
    }`,
});
const fade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fadeMat);
fade.renderOrder = 0;
ov.add(fade);
const RT = new THREE.WebGLRenderTarget(16, 16, { samples: 0, type: THREE.UnsignedByteType });
const LS = 1.12; // quad size / lens diameter: room for bezel and shadow
const lensMat = new THREE.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false,
  uniforms: { uTex: { value: RT.texture }, uOp: { value: 0 }, uPx: { value: 300 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: /* glsl */ `uniform sampler2D uTex; uniform float uOp; uniform float uPx; varying vec2 vUv;
    void main(){
      vec2 p = (vUv - 0.5) * 2.0 * ${LS.toFixed(2)}; float r = length(p);
      float aa = 1.2 / uPx;
      vec2 dir = r > 0.0 ? p / r : vec2(0.0);
      float ca = pow(r, 3.0) * 0.005;
      vec2 uv = p * 0.5 + 0.5;
      vec3 c = vec3(texture2D(uTex, uv + dir * ca).r, texture2D(uTex, uv).g, texture2D(uTex, uv - dir * ca).b);
      c *= mix(0.72, 1.0, smoothstep(1.0, 0.72, r)); // eyepiece falloff
      c += vec3(0.98, 0.78, 0.86) * 0.12 * smoothstep(0.78, 1.0, r) * (0.6 + 0.4 * p.y); // dusk light at the rim
      c += vec3(1.0, 0.94, 0.97) * 0.04 * smoothstep(0.7, 0.0, length(p - vec2(-0.45, 0.5))); // glass sheen
      // brass bezel: lit from top-left, rounded profile
      float bw = max(0.03, 3.0 / uPx);
      float u = clamp((r - 1.0) / bw, 0.0, 1.0);
      float lit = 0.5 + 0.5 * dot(dir, normalize(vec2(-0.55, 0.83)));
      vec3 brass = mix(vec3(0.74, 0.6, 0.45), vec3(0.98, 0.92, 0.79), lit);
      brass *= 0.82 + 0.25 * sin(3.14159 * u);
      brass = mix(brass, vec3(0.36, 0.28, 0.34), (1.0 - smoothstep(0.0, 0.22, u)) * 0.6); // inner lip
      float inside = 1.0 - smoothstep(1.0 - aa, 1.0, r);
      float rim = smoothstep(1.0 - aa, 1.0, r) * (1.0 - smoothstep(1.0 + bw - aa, 1.0 + bw, r));
      // soft shadow on the page, dropped a little
      float rs = length(p - vec2(0.0, -0.025));
      float sh = (1.0 - smoothstep(1.0 + bw - 0.01, ${LS.toFixed(2)}, rs)) * 0.28 * max(0.0, 1.0 - inside - rim);
      vec3 rgb = c * inside + brass * rim + vec3(0.3, 0.22, 0.36) * sh;
      float a = inside + rim + sh;
      gl_FragColor = vec4(rgb / max(a, 1e-3), a * uOp);
    }`,
});
const lens = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), lensMat);
lens.renderOrder = 1;
ov.add(lens);

let W = innerWidth, H = innerHeight;
const maxDpr = Math.min(devicePixelRatio || 1, 2);
let dpr = mobile ? Math.min(maxDpr, 1.75) : maxDpr;
let rest = { x: 0, y: 0, r: 100 };
const sightEls = $$('.sight'), panels = $$('.panel');
const N = sightEls.length;
let stopsTop = 0, indexTop = 0;

function lensRest() {
  if (W <= 760) { const d = Math.min(W - 36, H * 0.42); return { x: W / 2, y: 66 + d / 2, r: d / 2 }; }
  const d = Math.min(H * 0.76, W * 0.48, 760);
  return { x: W * 0.335, y: H * 0.53, r: d / 2 };
}
function measure() {
  W = innerWidth; H = innerHeight;
  const sy = scrollY;
  stopsTop = sightEls[0].getBoundingClientRect().top + sy;
  indexTop = $('.index').getBoundingClientRect().top + sy;
  rest = lensRest();
  root.style.setProperty('--lens-b', `${Math.round(rest.y + rest.r + 22)}px`);
  if (!renderer || !hero || !sky) return;
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);
  hero.resize(W, H, dpr);
  const px = Math.min(mobile ? 760 : 1200, Math.round(rest.r * 2 * dpr));
  RT.setSize(px, px);
  sky.resize(px);
  lensMat.uniforms.uPx.value = rest.r;
  ovCam.left = 0; ovCam.right = W; ovCam.top = 0; ovCam.bottom = -H; ovCam.updateProjectionMatrix();
  fade.scale.set(W, H, 1); fade.position.set(W / 2, -H / 2, 0);
  fadeMat.uniforms.uH.value = H;
}

function drawLens(x: number, y: number, r: number, op: number) {
  lens.position.set(x, -y, 0);
  lens.scale.setScalar(r * 2 * LS);
  lensMat.uniforms.uOp.value = op;
  uLens.value.set(x, y, r);
}

// reduced motion: hero still + one still lens per sight
function stills() {
  if (!renderer || !hero || !sky) return;
  const S = mobile ? 520 : 640;
  const imgs = $$<HTMLImageElement>('.still img');
  renderer.setPixelRatio(1); renderer.setSize(S, S, false);
  RT.setSize(S, S); sky.resize(S);
  ovCam.left = 0; ovCam.right = S; ovCam.top = 0; ovCam.bottom = -S; ovCam.updateProjectionMatrix();
  fade.visible = false;
  for (let i = 0; i < N; i++) {
    sky.set(i, 9);
    renderer.setRenderTarget(RT); renderer.setClearColor(LENS_BG, 1); renderer.clear(); renderer.render(sky.scene, sky.camera);
    renderer.setRenderTarget(null); renderer.setClearColor(0, 0); renderer.clear();
    lensMat.uniforms.uPx.value = S / 2.2;
    drawLens(S / 2, S / 2, S / 2.2, 1); renderer.render(ov, ovCam);
    imgs[i].src = canvas.toDataURL('image/png');
  }
  fade.visible = true;
  measure();
  hero.set(0, 4, 0, 0); renderer.render(hero.scene, hero.camera);
}

if (renderer && hero && sky) {
  measure();
  addEventListener('resize', () => { measure(); if (reduce) { hero!.set(0, 4, 0, 0); renderer!.render(hero!.scene, hero!.camera); } });
  if (reduce) { document.fonts?.ready.then(() => {}); stills(); }
}

if (!reduce) {
  const lenis = new Lenis({ anchors: true, lerp: 0.1 });
  let px = 0, py = 0, tpx = 0, tpy = 0;
  addEventListener('pointermove', (e) => { tpx = (e.clientX / W) * 2 - 1; tpy = (e.clientY / H) * 2 - 1; }, { passive: true });
  addEventListener('load', measure);
  document.fonts?.ready.then(measure);

  const heroCopy = $('.hero-copy'), cue = $('.cue');
  let fs = -1, last = performance.now(), t = 0, visible = true, frames = 0, slow = 0, theme = false;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = performance.now(); });

  const loop = (now: number) => {
    requestAnimationFrame(loop);
    lenis.raf(now);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!visible) return;
    const y = lenis.animatedScroll ?? scrollY;
    const fRaw = (y - stopsTop) / H;
    t += dt;
    fs += (fRaw - fs) * (1 - Math.exp(-dt * 8));
    if (Math.abs(fRaw - fs) < 1e-4) fs = fRaw;
    px += (tpx - px) * (1 - Math.exp(-dt * 3)); py += (tpy - py) * (1 - Math.exp(-dt * 3));

    // h: 0 hero .. 1 inside the lens
    const h = fs < N - 1 ? ss(-1, -0.05, fs) : 1 - ss(N - 1 + 0.08, N + 0.02, fs);
    const covered = y > indexTop + 2;
    const paper = covered || y > indexTop - 56;
    if (paper !== theme) { root.classList.toggle('paper', paper); theme = paper; }

    // dom: hero copy out, panels by distance from centre
    heroCopy.style.opacity = String(1 - ss(0.0, 0.16, h));
    heroCopy.style.transform = `translate3d(0, ${(-h * 60).toFixed(1)}px, 0)`;
    cue.style.opacity = String(1 - ss(0.0, 0.12, h));
    const inLens = ss(0.86, 1, h);
    panels.forEach((p, i) => {
      const d = Math.abs(i - fRaw);
      const o = d > 0.6 ? 0 : (1 - ss(mobile ? 0.14 : 0.2, mobile ? 0.3 : 0.42, d)) * inLens;
      p.style.opacity = o.toFixed(3);
      p.style.visibility = o < 0.01 ? 'hidden' : 'visible';
    });

    if (!renderer || !hero || !sky || covered) return;

    // approach the scope, then the lens grows out of the eyepiece; the page fades to pastel
    const back = fs > N - 1 ? ss(N - 1, N + 0.6, fs) : 0;
    const roll = fs > N - 0.2 ? (fs - (N - 0.2)) * 0.9 : 0;
    const camK = APPROACH * ss(0, 0.62, h);
    const fadeA = ss(0.42, 0.82, h);
    const lensOp = ss(0.3, 0.4, h);
    const grow = ss(0.32, 0.9, h);

    renderer.setRenderTarget(null);
    renderer.setClearColor(0, 0);
    renderer.clear();
    if (fadeA < 0.999) {
      hero.set(camK, t, px, py, roll, back);
      renderer.render(hero.scene, hero.camera);
    }
    if (lensOp > 0.001 || fadeA > 0.001) {
      let lx = rest.x, ly = rest.y, lr = rest.r;
      if (grow < 1) {
        const e = hero.eyeScreen(W, H), er = Math.max(1.5, e.r);
        lx = e.x + (rest.x - e.x) * grow; ly = e.y + (rest.y - e.y) * grow;
        lr = Math.exp(Math.log(er) + (Math.log(rest.r) - Math.log(er)) * grow);
      }
      drawLens(lx, ly, lr, lensOp);
      lens.visible = lensOp > 0.001;
      if (lens.visible) {
        // lens: slew between sights with a dwell on each
        const k = Math.min(N - 1, Math.max(0, fs));
        const i0 = Math.floor(k), u = k - i0;
        sky.set(i0 + ss(0.25, 0.75, u), t, px, py);
        renderer.setRenderTarget(RT); renderer.setClearColor(LENS_BG, 1); renderer.clear();
        renderer.render(sky.scene, sky.camera);
        renderer.setRenderTarget(null); renderer.setClearColor(0, 0);
      }
      fadeMat.uniforms.uA.value = fadeA;
      fade.visible = fadeA > 0.001;
      renderer.autoClear = false; renderer.render(ov, ovCam); renderer.autoClear = true;
    }

    // DPR step-down on slow frames
    frames++;
    if (dt > 0.022) slow++;
    if (frames >= 90) {
      if (slow > 30 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); measure(); }
      frames = slow = 0;
    }
  };
  requestAnimationFrame(loop);
}
