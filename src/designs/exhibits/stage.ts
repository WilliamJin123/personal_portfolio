// desktop: one renderer, a row of curved screens on a gridded floor; scroll/drag moves along the row
import * as THREE from 'three';
import Lenis from 'lenis';
import type { Sim } from './sim';
import { screenVert, screenFrag, floorVert, floorFrag } from './look';
import { P } from './palette';
import { clamp } from './sim';

const SWD = 3.6, SHT = 2.25, GAP = 4.05, FLOOR = -1.42;
const HERO_VH = .75, STEP_VH = .8;

export function stage(sims: Sim[], ui: {
  section: HTMLElement; canvas: HTMLCanvasElement; hero: HTMLElement;
  captions: HTMLElement[]; ticks: HTMLButtonElement[]; open: (i: number, from: HTMLElement | null) => void;
  onClose: (fn: () => void) => void; hint: HTMLElement; labels: [string, string, string][];
}) {
  const N = sims.length;
  const renderer = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(new THREE.Color(0x080808), 1);
  let dpr = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(dpr);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 60);

  // section height: hero phase + one step per screen
  ui.section.style.height = `${(1 + HERO_VH + (N - 1) * STEP_VH) * 100}vh`;

  const geo = new THREE.PlaneGeometry(SWD, SHT, 40, 6);
  const shared = { uCamX: { value: 0 }, uRow: { value: .03 }, uCup: { value: .055 }, uVel: { value: 0 }, uFloor: { value: FLOOR }, uTime: { value: 0 } };
  const screens: THREE.Mesh[] = [], mirrors: THREE.Mesh[] = [], labels: THREE.Mesh[] = [];
  const mats: THREE.ShaderMaterial[] = [];
  sims.forEach((s, i) => {
    const mk = (mirror: boolean) => new THREE.ShaderMaterial({
      vertexShader: screenVert, fragmentShader: screenFrag, transparent: true, depthWrite: !mirror, depthTest: !mirror,
      side: mirror ? THREE.DoubleSide : THREE.FrontSide,
      uniforms: { ...shared, tMap: { value: s.rt.texture }, uLit: { value: 1 }, uFade: { value: 1 }, uSize: { value: new THREE.Vector2(SWD, SHT) }, uMirror: { value: mirror ? 1 : 0 } },
    });
    const m = new THREE.Mesh(geo, mk(false)); m.position.set(i * GAP, 0, 0); m.renderOrder = 2; m.frustumCulled = false;
    const r = new THREE.Mesh(geo, mk(true)); r.position.copy(m.position); r.renderOrder = 1; r.frustumCulled = false;
    scene.add(m, r); screens.push(m); mirrors.push(r); mats.push(m.material as THREE.ShaderMaterial, r.material as THREE.ShaderMaterial);
  });
  // placards: one text atlas, a strip above each screen that bends with the row
  const LW = 1440, LH = 56;
  const atlas = document.createElement('canvas'); atlas.width = LW; atlas.height = LH * N;
  const labelTex = new THREE.CanvasTexture(atlas); labelTex.anisotropy = 4;
  const drawLabels = () => {
    const g = atlas.getContext('2d')!; g.clearRect(0, 0, LW, LH * N); g.textBaseline = 'middle';
    ui.labels.forEach(([n, title, meta], i) => {
      const y = i * LH + LH / 2; g.font = '500 25px "Geist Mono", ui-monospace, monospace';
      g.fillStyle = '#efede7'; g.fillText(n, 4, y);
      g.fillStyle = '#b4b2ac'; g.fillText(title.toUpperCase(), 64, y);
      g.textAlign = 'right'; g.fillStyle = '#6d6c6a'; g.fillText(meta.toUpperCase(), LW - 4, y); g.textAlign = 'left';
    });
    labelTex.needsUpdate = true;
  };
  drawLabels(); document.fonts?.ready.then(drawLabels);
  const labelGeo = new THREE.PlaneGeometry(SWD, SWD * LH / LW, 40, 1);
  sims.forEach((_, i) => {
    const m = new THREE.Mesh(labelGeo, new THREE.ShaderMaterial({
      vertexShader: screenVert, transparent: true, depthWrite: false,
      fragmentShader: `uniform sampler2D tMap; uniform float uIdx; uniform float uN; uniform float uLit; varying vec2 vUv;
        void main(){ vec4 t = texture2D(tMap, vec2(vUv.x, 1. - (uIdx + 1. - vUv.y) / uN)); gl_FragColor = vec4(t.rgb, t.a * uLit); }`,
      uniforms: { ...shared, tMap: { value: labelTex }, uIdx: { value: i }, uN: { value: N }, uLit: { value: 1 }, uMirror: { value: 0 } },
    }));
    m.position.set(i * GAP, SHT / 2 + .13, 0); m.renderOrder = 3; m.frustumCulled = false; scene.add(m); labels.push(m);
  });
  const floorMat = new THREE.ShaderMaterial({
    vertexShader: floorVert, fragmentShader: floorFrag, depthWrite: false,
    uniforms: { uCam: { value: new THREE.Vector3() }, uCell: { value: .9 }, uFocusX: { value: 0 }, uTime: shared.uTime, uBg: { value: new THREE.Vector3(.031, .031, .031) } },
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 40), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(N * GAP / 2, FLOOR, 0); floor.renderOrder = 0;
  scene.add(floor);
  void P;

  // first frame for every screen, so off-view screens never show black
  for (const s of sims) s.render(renderer);

  // scroll
  const lenis = new Lenis({ lerp: .11, wheelMultiplier: .9, autoRaf: true });
  const vh = () => innerHeight;
  const top = () => ui.section.offsetTop;
  const heroPx = () => HERO_VH * vh(), stepPx = () => STEP_VH * vh();
  const scrollFor = (i: number) => top() + heroPx() + i * stepPx();
  let open = -1, hover = -1;
  const camPos = new THREE.Vector3(-1.4, .55, 9.6), look = new THREE.Vector3(-1.4, .4, 0);
  let camX = -1.4, rowX = -1.4, vel = 0, lastIdx = -1;

  ui.ticks.forEach((b, i) => b.addEventListener('click', () => lenis.scrollTo(scrollFor(i), { duration: 1.1 })));

  // snap to the nearest screen when input rests
  let idle = 0;
  lenis.on('scroll', () => { idle = performance.now(); });

  // drag along the row
  let drag: { x: number; s: number; moved: boolean } | null = null;
  const overlay = ui.section.querySelector<HTMLElement>('[data-drag]')!;
  overlay.addEventListener('pointerdown', e => { if (open >= 0 || e.button !== 0) return; drag = { x: e.clientX, s: lenis.scroll, moved: false }; overlay.setPointerCapture(e.pointerId); });
  overlay.addEventListener('pointermove', e => {
    const p = pick(e.clientX, e.clientY); hover = p; overlay.style.cursor = drag?.moved ? 'grabbing' : p >= 0 ? 'pointer' : 'grab';
    if (!drag) return; const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 5) drag.moved = true;
    if (drag.moved) lenis.scrollTo(drag.s - dx * stepPx() / (innerWidth * .42), { immediate: true });
  });
  overlay.addEventListener('pointerup', e => {
    const d = drag; drag = null; if (!d || d.moved) return;
    const p = pick(e.clientX, e.clientY); if (p < 0) return;
    if (p === lastIdx && heroK() > .9) ui.open(p, null); else lenis.scrollTo(scrollFor(p), { duration: 1 });
  });
  overlay.addEventListener('pointerleave', () => { hover = -1; });

  const heroK = () => clamp((lenis.scroll - top()) / heroPx());
  // project the deformed corners; pick by bounding box
  const v3 = new THREE.Vector3();
  function pick(cx: number, cy: number) {
    const W = innerWidth, H = innerHeight;
    for (let i = 0; i < N; i++) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const lx = u * SWD / 2, wx = i * GAP + lx, dx = wx - rowX;
        v3.set(wx, w * SHT / 2, shared.uRow.value * dx * dx + shared.uCup.value * lx * lx).project(cam);
        const sx = (v3.x * .5 + .5) * W, sy = (-v3.y * .5 + .5) * H;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      if (cx > x0 && cx < x1 && cy > y0 && cy < y1 && v3.z < 1) return i;
    }
    return -1;
  }

  ui.onClose(() => { open = -1; lenis.start(); });
  // keys: arrows walk the row, Enter opens the screen in focus
  addEventListener('keydown', e => {
    if (open >= 0 || !inView || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target as HTMLElement).tagName; if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const s = lenis.scroll - top(); if (s < -innerHeight * .5 || s > heroPx() + (N - 1) * stepPx() + innerHeight * .2) return;
    const cur = clamp(Math.round((s - heroPx()) / stepPx()), 0, N - 1);
    if (e.key === 'ArrowRight') { lenis.scrollTo(scrollFor(s < heroPx() - 2 ? 0 : Math.min(N - 1, cur + 1)), { duration: .8 }); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { lenis.scrollTo(cur > 0 ? scrollFor(cur - 1) : top(), { duration: .8 }); e.preventDefault(); }
    else if (e.key === 'Enter' && document.activeElement === document.body && s >= heroPx() - 2) { ui.open(cur, null); e.preventDefault(); }
  });
  const setOpen = (i: number) => { open = i; lenis.stop(); };

  // size
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h;
    // keep a screen ~52% of width on wide, more on narrow
    cam.fov = w / h > 1.5 ? 30 : 30 * (1.5 / (w / h)) ** .7;
    cam.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  // run only while the stage is on screen and the tab is visible
  let inView = true, raf = 0, last = performance.now();
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; kick(); }, { rootMargin: '100px' }).observe(ui.section);
  document.addEventListener('visibilitychange', kick);
  function kick() { if (!raf && inView && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  let slow = 0, frames = 0;
  function frame(now: number) {
    raf = 0;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    shared.uTime.value = now / 1000;
    // frame budget: step DPR down when frames run long
    frames++; if (dt > 1 / 45) slow++;
    if (frames >= 90) { if (slow > 30 && dpr > 1) { dpr = Math.max(1, dpr - .25); renderer.setPixelRatio(dpr); resize(); } frames = 0; slow = 0; }

    const s = lenis.scroll - top();
    const hk = clamp(s / heroPx());
    const f = clamp((s - heroPx()) / stepPx(), 0, N - 1);
    const idx = Math.round(f);
    // snap when input rests
    if (open < 0 && !drag && hk >= 1 && s < heroPx() + (N - 1) * stepPx() && now - idle > 160 && idle > 0 && Math.abs(f - idx) > .002 && !lenis.isScrolling) {
      idle = 0; lenis.scrollTo(scrollFor(idx), { duration: .6 });
    }
    const e = 1 - Math.exp(-dt * 7);
    const ex = hk; // hero → gallery
    let target: THREE.Vector3, lookY: number;
    if (open >= 0) {
      // frame the open screen in the space left of the panel
      const W = innerWidth, H = innerHeight, tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
      const panel = Math.min(440, W * .34), avail = W - panel;
      const z = Math.max(SWD * W / (avail * .86 * 2 * tanH * cam.aspect), SHT / (2 * tanH * .7));
      const visW = 2 * z * tanH * cam.aspect;
      target = new THREE.Vector3(open * GAP + (panel / 2 / W) * visW, 0, z); lookY = 0;
    } else {
      target = new THREE.Vector3(f * GAP - 1.75 * (1 - ex), .95 * (1 - ex) + .12, 7.6 + 2.4 * (1 - ex));
      lookY = 1.0 * (1 - ex) - .22;
    }
    const prev = camX;
    camPos.lerp(target, e);
    look.lerp(new THREE.Vector3(target.x, lookY, 0), e);
    camX = camPos.x;
    rowX += ((open >= 0 ? open * GAP : camX) - rowX) * e;
    vel += ((camX - prev) / Math.max(dt, 1e-3) - vel) * .1;
    cam.position.copy(camPos); cam.lookAt(look);
    shared.uCamX.value = rowX; shared.uVel.value = clamp(vel * .12, -1, 1);
    (floorMat.uniforms.uCam.value as THREE.Vector3).copy(camPos);
    floorMat.uniforms.uFocusX.value = (open >= 0 ? open : f) * GAP;

    // hero copy fades as the camera settles on the first screen
    ui.hero.style.opacity = String(1 - clamp(hk * 1.6));
    ui.hint.style.opacity = String(1 - clamp(hk * 3));
    const ci = hk > .55 ? idx : -1;
    if (ci !== lastIdx) {
      ui.captions.forEach((c, i) => c.classList.toggle('on', i === ci));
      ui.ticks.forEach((t, i) => t.toggleAttribute('aria-current', i === Math.max(0, ci)));
      lastIdx = ci;
    }

    // sims: step + render only the ones in view
    for (let i = 0; i < N; i++) {
      const dx = Math.abs(i * GAP - camX);
      const focus = open >= 0 ? (i === open ? 1 : .18) : clamp(1 - Math.abs(i - f) * .55, .42, 1);
      const lit = Math.min(1, focus + (hover === i && open < 0 ? .25 : 0));
      const m = screens[i].material as THREE.ShaderMaterial; m.uniforms.uLit.value += (lit - m.uniforms.uLit.value) * e;
      (mirrors[i].material as THREE.ShaderMaterial).uniforms.uLit.value = m.uniforms.uLit.value;
      (labels[i].material as THREE.ShaderMaterial).uniforms.uLit.value = open >= 0 ? 0 : hk * clamp(Math.abs(i - f) * 1.4) * .85; // focused placard hands off to the caption
      if (dx < 6.5) { sims[i].step(dt); sims[i].render(renderer); }
    }
    renderer.setRenderTarget(null);
    renderer.render(scene, cam);
    if (inView && !document.hidden) raf = requestAnimationFrame(frame);
  }
  kick();
  return { setOpen, lenis, scrollTo: (i: number) => lenis.scrollTo(scrollFor(i), { duration: 1 }) };
}
