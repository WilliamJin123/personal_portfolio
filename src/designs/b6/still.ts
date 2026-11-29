// film still backdrop: cover fit, de-pink grade; scroll lift drifts it up and fades it into a starry night; our comet breaks off the film comet's head
// with data-seq: a clip scrubbed by the scroll prelude (film.p) before the lift starts
// with data-reel: the clip spans the whole page; no lift, night or comet, a dim for legibility
// until (reel or still): the backdrop holds to that point in #work, then lifts
// hold: no lift ever; the clip's last frame stays
// sky past the frame: the frame's own top edge colours, deepening to a zenith of the same hue; stars only if the frame is dark
import * as THREE from 'three';
import { NOISE, SKY, COMET, fullscreen, type Comet } from './gl';
import { film, root } from './shell';

// idle push-in (b24): sky/main.ts sets at/back; the zoom joins the cover fit, so each frame is resampled once (stays sharp)
export const idle = { at: -1, back: -1, v0: 0 };
const sine = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * u);
export function idleZ(now: number) {
  if (idle.at >= 0) return idle.v0 + (0.015 - idle.v0) * sine(Math.min(1, (now - idle.at) / 9000));
  if (idle.back >= 0) return idle.v0 * Math.pow(1 - Math.min(1, (now - idle.back) / 700), 3);
  return 0;
}

export interface StillState extends Comet {
  lift: number; // 0 hero .. 1 still gone, night sky
  night: number;
}

const frag = /* glsl */ `
precision highp float;
uniform vec2 uRes; uniform float uMob, uDpr, uT, uNight, uFade, uCk, uFeather;
uniform sampler2D uTex, uTex2, uRow; uniform float uMix, uBlur, uEdge, uDim, uStarW, uK; uniform vec4 uRect; // css px, y up: x0, y0, w, h
uniform vec3 uZen;
varying vec2 vUv;
// b24 soften: 4 diagonal bilinear taps, d = half the radius (css px -> uv)
vec3 tap(sampler2D t, vec2 q, vec2 d){ return d.x < 1e-6 ? texture2D(t, q).rgb : .25*(texture2D(t, q + d).rgb + texture2D(t, q - d).rgb + texture2D(t, q + vec2(d.x, -d.y)).rgb + texture2D(t, q + vec2(-d.x, d.y)).rgb); }
${NOISE}
${SKY}
${COMET}
void main(){
  vec2 px = gl_FragCoord.xy / uDpr;
  float H = uRes.y/uDpr;
  vec2 uv = (px - uRect.xy)/uRect.zw;
  // sky above the frame: its top row (dimmed) at the edge, zenith higher up
  float ey = max(0., px.y - uRect.y - uRect.w)/H;
  vec3 hz = mix(texture2D(uRow, vec2(clamp(uv.x, 0., 1.), .5)).rgb, texture2D(uRow, vec2(.5, .5)).rgb, smoothstep(0., .3, ey));
  vec3 night = mix(hz, uZen, smoothstep(0., .85, ey));
  night += stars(px, .9) * uStarW;
  vec2 mb = vec2(px.x*.8 + px.y*.6, -px.x*.6 + px.y*.8);
  night += (uZen*3. + .12) * exp(-pow((mb.y - H*.6)/(H*.22), 2.)) * fbm3(mb*.004 + 7.) * .1 * uStarW; // galaxy, dark frames only
  night += hz * smoothstep(.45, .8, fbm3(vec2(px.x*.0016 + uT*.004, px.y*.004))) * .35 * (1. - uStarW); // wisps, light frames only

  vec3 col = night;
  if(uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.){
    vec2 q = vec2(uv.x, 1. - uv.y);
    vec2 d = uBlur * .5 / uRect.zw;
    vec3 c = mix(tap(uTex, q, d), tap(uTex2, q, d), uMix); // neighbour frames blended, softened by uBlur
    float m = max(0., min(c.r, c.b) - c.g);                // magenta / pink amount
    c.r -= m*.75; c.g += m*.12;                            // push pink toward violet-blue
    c = mix(c, c*uK, uNight*.85);                          // dim toward the sky past the frame
    float a = smoothstep(1., 1. - uEdge - .4*uFeather, uv.y) * (1. - uFade); // top edge feathers into night as it drifts down
    col = mix(night, c * (1. - uDim), a);
  }
  col += comet(px) * uCk;
  col += (h21(px + fract(uT)) - .5) / 255.;
  gl_FragColor = vec4(col, 1.);
}`;

// frame top edge -> 32px row (dimmed for legibility), zenith; star weight from the whole frame
const rowCv = document.createElement('canvas'); rowCv.width = 32; rowCv.height = 6;
const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const sat = (c: number[], f: number) => { const l = lum(c[0], c[1], c[2]); return c.map((v) => Math.max(0, l + (v - l) * f)); }; // dimming greys colours out; win chroma back
function skyOf(src: CanvasImageSource, w: number, h: number) {
  const x = rowCv.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(src, 0, 0, w, Math.max(1, h * 0.08), 0, 0, 32, 2);
  x.drawImage(src, 0, 0, w, h, 0, 2, 4, 4); // whole frame: stars only if it is a dark frame
  const fp = x.getImageData(0, 2, 4, 4).data; let F = 0;
  for (let i = 0; i < 64; i += 4) F += lum(fp[i], fp[i + 1], fp[i + 2]) / (16 * 255);
  const px = x.getImageData(0, 0, 32, 1).data, row = new Uint8Array(128);
  let ar = 0, ag = 0, ab = 0;
  for (let i = 0; i < 32; i++) { ar += px[i * 4]; ag += px[i * 4 + 1]; ab += px[i * 4 + 2]; }
  ar /= 32 * 255; ag /= 32 * 255; ab /= 32 * 255;
  const L = lum(ar, ag, ab);
  const k = Math.min(0.55, 0.15 / Math.max(L, 1e-3)); // horizon: hue kept, luminance <= .15
  // low-pass (gaussian, sigma 3 px of 32) and pull toward the mean: no sun or comet streaks
  const avg = [ar * 255, ag * 255, ab * 255];
  for (let i = 0; i < 32; i++) for (let ch = 0; ch < 3; ch++) {
    let v = 0, ws = 0;
    for (let j = -8; j <= 8; j++) { const q = Math.min(31, Math.max(0, i + j)), w = Math.exp(-(j * j) / 18); v += px[q * 4 + ch] * w; ws += w; }
    row[i * 4 + ch] = Math.round(mix(v / ws, avg[ch], 0.5) * k);
  }
  for (let i = 0; i < 32; i++) { const o = i * 4, [r, g, b] = sat([row[o], row[o + 1], row[o + 2]], 1.5); row[o] = r; row[o + 1] = g; row[o + 2] = b; row[o + 3] = 255; }
  // zenith: same hue, a touch bluer, much darker
  const zb = [ar * 0.85, ag * 0.95, ab * 1.25], zk = Math.min(0.4, 0.05 / Math.max(lum(zb[0], zb[1], zb[2]), 1e-3));
  return { row, k, zen: sat(zb.map((v) => v * zk), 1.5) as [number, number, number], star: 1 - ss(0.3, 0.44, F) };
}

function ss(a: number, b: number, x: number) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// clip frames: fetched coarse to fine (any scroll point has a near frame early), decoded off-thread on demand, small LRU
function player(base: string, n: number) {
  const blobs: Blob[] = [], bmp = new Map<number, ImageBitmap>(), busy = new Set<number>(), keep = new Set<number>();
  const order = [0, n - 1], seen = new Set(order);
  for (let s = 1 << Math.ceil(Math.log2(n)); s >= 1; s >>= 1) for (let i = 0; i < n; i += s) if (!seen.has(i)) { seen.add(i); order.push(i); }
  let next = 0, flight = 0, want = 0;
  const req = new Set<number>();
  const pick = () => {
    for (const k of [want, want + 1, want - 1, want + 2]) if (k >= 0 && k < n && !req.has(k)) return k;
    while (next < order.length && req.has(order[next])) next++;
    return next < order.length ? order[next++] : -1;
  };
  const pump = () => {
    for (let i = flight < 6 ? pick() : -1; i >= 0; i = flight < 6 ? pick() : -1) { // pick() consumes; call it only with a free slot
      const k = i; // own binding per fetch (a shared `let` sent the first six frames to one slot)
      req.add(k); flight++;
      fetch(`${base}${String(k).padStart(3, '0')}.avif`).then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
        .then((b) => { blobs[k] = b; }).catch(() => {}).finally(() => { flight--; pump(); });
    }
  };
  pump();
  const decode = (i: number) => {
    if (i < 0 || i >= n || bmp.has(i) || busy.has(i) || !blobs[i]) return;
    busy.add(i);
    createImageBitmap(blobs[i]).then((b) => { bmp.set(i, b); trim(); }).catch(() => {}).finally(() => busy.delete(i));
  };
  const trim = () => {
    for (const k of bmp.keys()) { if (bmp.size <= 10) break; if (!keep.has(k)) { bmp.get(k)!.close(); bmp.delete(k); } }
  };
  return {
    keep,
    // frames a, b around x (0..n-1) and the blend; else the nearest decoded frame; null before any
    pick(x: number): [number, number, number] | null {
      const a = Math.floor(x), b = Math.min(n - 1, a + 1);
      if (a !== want) { want = a; pump(); }
      for (const i of [a, b, a + 2, a - 1, a + 3, a - 2]) decode(i);
      for (const i of [a, b]) { const v = bmp.get(i); if (v) { bmp.delete(i); bmp.set(i, v); } } // recency
      if (bmp.has(a) && bmp.has(b)) return [a, b, x - a];
      let best = -1, d = 1e9;
      for (const k of bmp.keys()) if (Math.abs(k - x) < d) { d = Math.abs(k - x); best = k; }
      return best < 0 ? null : [best, best, 0];
    },
    get: (i: number) => bmp.get(i)!,
    get done() { return next >= order.length && flight === 0; },
  };
}

// null when the page has no still; reads data-src / data-head / data-focus from the canvas
export function createStill(canvas: HTMLCanvasElement, o: { alt?: boolean } = {}) { // alt: hidden second still (day/night swap); never writes --sky-rgb until active
  const d = canvas.dataset;
  if (!d.src) return null;
  const head = d.head ? (JSON.parse(d.head) as number[]) : null, focus = JSON.parse(d.focus || '[0.5,0.5]') as number[];
  const focus2 = d.focus2 ? (JSON.parse(d.focus2) as number[]) : focus;
  const mk = () => { const t = new THREE.Texture(); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; return t; };
  const tex = mk(), slots = [tex, mk()], slotF = [-1, -1]; // frame k lives in slot k % 2, so a step uploads one frame
  const rowTex = new THREE.DataTexture(new Uint8Array(128).fill(30), 32, 1); rowTex.magFilter = rowTex.minFilter = THREE.LinearFilter; rowTex.needsUpdate = true;
  let rowOf: unknown = null; // source the row was read from
  const setSky = (src: CanvasImageSource, w: number, h: number) => {
    if (rowOf === src) return; rowOf = src;
    const k = skyOf(src, w, h);
    (rowTex.image.data as Uint8Array).set(k.row); rowTex.needsUpdate = true;
    g.uni.uZen.value.set(...k.zen); g.uni.uStarW.value = k.star; g.uni.uK.value = k.k;
    rgb = k.zen.map((v) => Math.round(v * 255));
    if (api.active) root.style.setProperty('--sky-rgb', rgb.join(' '));
  };
  let rgb: number[] | null = null, exact = false, lastF = -1, spd = 0;
  const U = +(d.until || 0), K = d.k ? [[0, 0], ...d.k.split(',').map((q) => q.split(':').map(Number)), [1, 1]] : null; // K: page-to-clip points
  const curve = (u: number) => { if (!K) return u; let j = 1; while (j < K.length - 1 && u > K[j][0]) j++; const [a, b] = K[j - 1], [c, e] = K[j]; return b + ((e - b) * (u - a)) / (c - a); };
  const pOf = () => curve(film.reel ? Math.min(1, Math.max(0, film.y / film.endOf(U))) : film.p); // own clip mapping (each still has its own until)
  const reel = film.reel, hold = d.hold !== undefined, phone = innerHeight > innerWidth;
  const seq = d.seq && !root.classList.contains('rm') ? player(d.seq + (d.m !== undefined && phone ? 'm/' : ''), +d.n!) : null, nF = +(d.n || 1);
  const g = fullscreen(canvas, frag, { uTex: { value: tex }, uTex2: { value: tex }, uMix: { value: 0 }, uBlur: { value: 0 }, uEdge: { value: seq ? 0.002 : 0.02 }, uDim: { value: 0 }, uRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uRow: { value: rowTex }, uZen: { value: new THREE.Vector3(0.012, 0.018, 0.06) }, uStarW: { value: 1 }, uK: { value: 0.4 }, uNight: { value: 0 }, uFade: { value: 0 }, uCk: { value: 0 }, uFeather: { value: 0 } });
  let iw = 16, ih = 9, ready = false, W = 1, H = 1;
  const img = new Image();
  img.decoding = 'async';
  let pend: [number, StillState] | null = null; // last frame asked for before the image arrived (reduced motion draws on scroll only)
  img.onload = () => { iw = img.naturalWidth; ih = img.naturalHeight; tex.image = img; tex.needsUpdate = true; ready = true; if (pend) api.render(...pend); if (!o.alt) canvas.classList.add('on'); };
  img.src = d.src;
  const c: Comet = { head: [0, 0], ang: 0, len: 0, split: 0, glow: 1 };
  const api = {
    active: !o.alt,
    get rgb() { return rgb; },
    get loaded() { return ready && (!seq || seq.done); },
    get ok() { return ready && (!seq || exact); }, // the frame for this scroll point is on screen, not a stand-in
    aim() { if (seq) seq.pick(pOf() * (nF - 1)); }, // hidden: fetch and decode near the scroll point, no draw
    size(w: number, h: number) { W = w; H = h; g.size(w, h); },
    render(t: number, s: StillState) {
      if (!ready) { pend = [t, s]; return; }
      if (seq) {
        const p = seq.pick(pOf() * (nF - 1));
        exact = !!p && (p[0] !== p[1] || p[2] === 0) && Math.abs(p[0] + p[2] - pOf() * (nF - 1)) < 1.01;
        if (p) {
          const [a, b, f] = p;
          for (const i of [a, b]) { const k = i % 2; if (slotF[k] !== i) { const bm = seq.get(i), old = slots[k].image as { width?: number } | null; if (old && old.width !== bm.width) slots[k].dispose(); slots[k].image = bm; slots[k].needsUpdate = true; slotF[k] = i; iw = bm.width; ih = bm.height; } }
          seq.keep.clear(); seq.keep.add(a).add(b);
          g.uni.uTex.value = slots[a % 2]; g.uni.uTex2.value = slots[b % 2]; g.uni.uMix.value = f;
          // soften: faint at rest, up to ~1.2 css px while frames step (scroll), so the plate never reads as a stack of stills
          const fp = pOf() * (nF - 1); spd += ((lastF < 0 ? 0 : Math.min(1, Math.abs(fp - lastF) / 0.5)) - spd) * 0.2; lastF = fp;
          g.uni.uBlur.value = 0.35 + 0.85 * spd;
        }
      }
      // reel: no lift; with until, our own lift starts where the clip ends
      if (reel || U) { const e = film.endOf(U), u = U && !hold ? ss(e, e + H * 1.15, film.y) : 0; s = { ...s, lift: u * u * (3 - 2 * u) }; }
      if (s.lift > 0 || rowOf === null) setSky((g.uni.uTex.value as THREE.Texture).image as CanvasImageSource, iw, ih);
      // cover fit around the focus (it pans with the clip); camera tilts up = still drifts down, night enters from the top
      const P = pOf(), fx0 = mix(focus[0], focus2[0], P), fy0 = mix(focus[1], focus2[1], P);
      const z = (+(d.z || 0) || 1.08) + 0.06 * s.lift + idleZ(performance.now()), k = Math.max(W / iw, H / ih) * z, w = iw * k, h = ih * k;
      const x0 = Math.min(0, Math.max(W - w, W * 0.5 - fx0 * w));
      const top = Math.min(0, Math.max(H - h, H * 0.5 - fy0 * h)) + s.lift * H * 0.75; // y down
      g.uni.uRect.value.set(x0, H - top - h, w, h);
      g.uni.uNight.value = s.night * ss(0, 0.6, s.lift); g.uni.uFade.value = ss(0.5, 1, s.lift); g.uni.uFeather.value = ss(0, 0.3, s.lift);
      // the fragment leaves the film head and joins the page's comet path
      const off = ss(0.03, 0.45, s.lift);
      const fx = head ? x0 + head[0] * w : s.head[0], fy = head ? top + head[1] * h : s.head[1];
      c.head[0] = mix(fx, s.head[0], off); c.head[1] = mix(fy, s.head[1], off);
      c.ang = s.ang; c.len = s.len * mix(0.25, 1, off); c.split = s.split; c.glow = s.glow;
      g.uni.uCk.value = (reel && !U) || hold ? 0 : head ? ss(0.02, 0.2, s.lift) : ss(0, 0.25, s.lift);
      g.uni.uDim.value = reel || U ? (0.12 + 0.33 * ss(H * 0.15, H * 0.9, film.y)) * (1 - s.lift) : 0;
      g.render(t, c);
    },
  };
  return api;
}
