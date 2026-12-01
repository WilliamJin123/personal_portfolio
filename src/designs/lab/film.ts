// b39 /one: the film backdrop again. Scroll scrubs real clip frames over the still (the still stays as poster and fallback)
//   night = ai-fall (Kling clip off split.jpg), whole page; day = open (sunrise into meteor night), first 60% of the page; last frame holds
//   frames: JPEG (AVIF decode cost ~17% dropped frames at CPU 4x, no GPU); fetched coarse to fine (any scroll point gets a near frame early), decoded on demand, small LRU; same scheme as b6/still.ts, no WebGL
//   fetch + decode in a worker (film-worker.ts): WebKit blocks the main thread per decode; main thread only draws
type Seq = { base: string; n: number; span: number; v: number; aff?: true }; // frames 1280x720, m/ 608x1080 phone crop (night: every 2nd frame of ai-fall; day: every frame of open, 12 fps source)
const SEQ: Record<'night' | 'day', Seq> = {
  night: { base: '/seq/fall/', n: 84, span: 1, v: 1 },
  day: { base: '/seq/dawn/', n: 140, span: 0.6, v: 2, aff: true }, // every frame: half rate jumped too far per scroll step; aff: tilt in-betweens (tools/aff.py)
};
// ?v: new cache key per frame-set change (the edge kept a pre-deploy fallback page for a week)

type Box = { sx: number; sy: number; sw: number; sh: number; w: number; h: number }; // cover crop in source px -> canvas px

// 2D affine, canvas setTransform order [a, b, c, d, e, f]
type Mat = number[];
const I: Mat = [1, 0, 0, 1, 0, 0];
const mul = (p: Mat, q: Mat): Mat => [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3], p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5]];
const inv = (m: Mat): Mat => { const z = m[0] * m[3] - m[1] * m[2]; return [m[3] / z, -m[1] / z, -m[2] / z, m[0] / z, (m[2] * m[5] - m[3] * m[4]) / z, (m[1] * m[4] - m[0] * m[5]) / z]; };
const part = (m: Mat, t: number): Mat => m.map((v, i) => (i === 0 || i === 3 ? 1 + t * (v - 1) : t * v)); // ~m^t (m near identity)
type IO = { get(u: string): Promise<boolean>; dec(u: string, o: Box): Promise<ImageBitmap | null>; drop(base: string): void };

function mainIO(): IO { // fallback: no worker
  const blobs = new Map<string, Blob>();
  return {
    get: (u) => fetch(u).then((r) => (r.ok ? r.blob() : Promise.reject(r.status))).then((b) => { blobs.set(u, b); return true; }, () => false),
    dec: (u, o) => { const b = blobs.get(u); return b ? createImageBitmap(b, o.sx, o.sy, o.sw, o.sh, { resizeWidth: o.w, resizeHeight: o.h, resizeQuality: 'medium' }).catch(() => null) : Promise.resolve(null); },
    drop: (base) => { for (const u of [...blobs.keys()]) if (u.startsWith(base)) blobs.delete(u); },
  };
}

function workerIO(): IO {
  let w: Worker | null = null, fb: IO | null = null, id = 0;
  const gets = new Map<string, (ok: boolean) => void>(), decs = new Map<number, { r: (b: ImageBitmap | null) => void; u: string; o: Box }>();
  const fail = () => { // worker died: redo everything pending on the main thread
    w?.terminate(); w = null; fb = mainIO();
    for (const [u, r] of gets) fb.get(u).then(r);
    for (const d of decs.values()) fb.get(d.u).then(() => fb!.dec(d.u, d.o)).then(d.r);
    gets.clear(); decs.clear();
  };
  try {
    w = new Worker(new URL('./film-worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = ({ data: d }) => {
      if (d.t === 'got') { gets.get(d.u)?.(d.ok); gets.delete(d.u); }
      else { decs.get(d.id)?.r(d.b); decs.delete(d.id); }
    };
    w.onerror = fail;
  } catch { fb = mainIO(); }
  return {
    get: (u) => (fb ? fb.get(u) : new Promise((r) => { gets.set(u, r); w!.postMessage({ t: 'get', u }); })),
    dec: (u, o) => (fb ? fb.dec(u, o) : new Promise((r) => { const k = ++id; decs.set(k, { r, u, o }); w!.postMessage({ t: 'dec', id: k, u, o }); })),
    drop: (base) => (fb ? fb.drop(base) : w!.postMessage({ t: 'drop', base })),
  };
}

// decode crops to cover and resizes to the canvas, so a draw is a 1:1 copy
function player(io: IO, base: string, n: number, v: number, pair: boolean, box: () => Box, ready: () => void) {
  const url = (k: number) => `${base}${String(k).padStart(3, '0')}.jpg?v=${v}`;
  const have: boolean[] = [], bmp = new Map<number, { b: ImageBitmap; g: number }>(), busy = new Set<number>(), req = new Set<number>();
  const order = [0, n - 1], seen = new Set(order);
  for (let s = 1 << Math.ceil(Math.log2(n)); s >= 1; s >>= 1) for (let i = 0; i < n; i += s) if (!seen.has(i)) { seen.add(i); order.push(i); }
  let next = 0, flight = 0, want = 0, dead = false, gen = 0; // gen: canvas size; older bitmaps still draw (scaled) until re-decoded
  const pick = () => {
    for (const k of [want, want + 1, want - 1, want + 2]) if (k >= 0 && k < n && !req.has(k)) return k; // scroll point first
    while (next < order.length && req.has(order[next])) next++;
    return next < order.length ? order[next++] : -1;
  };
  const pump = () => {
    while (!dead && flight < 6) {
      const k = pick(); if (k < 0) return;
      req.add(k); flight++;
      io.get(url(k)).then((ok) => { if (ok) { have[k] = true; if (Math.abs(k - want) < 4) ready(); } }).finally(() => { flight--; pump(); });
    }
  };
  const decode = (i: number) => {
    if (dead || !have[i] || bmp.get(i)?.g === gen || busy.size) return; // one decode at a time: fast scrolls show the nearest frame on hand
    busy.add(i);
    const g = gen;
    io.dec(url(i), box()).then((x) => {
      busy.delete(i);
      if (!x) return;
      if (dead) { x.close(); return; }
      bmp.get(i)?.b.close(); bmp.set(i, { b: x, g });
      if (want !== i) decode(want); // catch up to where the scroll is now, then its in-between partner
      if (pair && want + 1 < n && i !== want + 1) decode(want + 1);
      if (bmp.size > 14) for (const [k, v] of bmp) if (k < want - 4 || k > want + 5) { v.b.close(); bmp.delete(k); if (bmp.size <= 12) break; } // evict by distance
      ready();
    });
  };
  return {
    near(i: number) { // frame i (else the nearest on hand) and i+1 when decoded, for the in-between
      want = i; pump();
      decode(i);
      let j = -1, d = 1e9;
      for (const k of bmp.keys()) if (Math.abs(k - i) < d) { d = Math.abs(k - i); j = k; }
      if (pair && j === i && i + 1 < n && bmp.get(i)!.g === gen) decode(i + 1);
      return j < 0 ? null : { j, a: bmp.get(j)!.b, b: j === i ? bmp.get(i + 1)?.b : undefined };
    },
    resize() { gen++; },
    stop() { dead = true; for (const v of bmp.values()) v.b.close(); bmp.clear(); io.drop(base); },
  };
}

export function film(cv: HTMLCanvasElement, root: HTMLElement) {
  const x = cv.getContext('2d')!, io = workerIO();
  const tall = () => innerWidth * 1080 <= innerHeight * 608; // phone frames only while height-limited, else they zoom past the still
  let tod = '', s = SEQ.night, m = false, p: ReturnType<typeof player> | null = null, shown = '', y = 0, max = 1, W = 0, H = 0, aff: Mat[] | null = null;
  const src = () => (m ? [608, 1080] : [1280, 720]);
  const cover = (): Box => { // cover crop, centred like the still under it
    const [iw, ih] = src(), k = Math.min(iw / W, ih / H), sw = Math.round(W * k), sh = Math.round(H * k);
    return { sx: Math.round((iw - sw) / 2), sy: Math.round((ih - sh) / 2), sw, sh, w: W, h: H };
  };
  const size = () => { // canvas no bigger than the source crop: more pixels only cost decode, draw and memory (CSS scales up)
    const [iw, ih] = src(), cw = Math.max(1, cv.clientWidth), ch = Math.max(1, cv.clientHeight);
    const d = Math.min(devicePixelRatio || 1, 2, iw / cw, ih / ch), w = Math.round(cw * d), h = Math.round(ch * d);
    if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; shown = ''; p?.resize(); }
  };
  const paint = () => {
    if (!p) return;
    const f = Math.min(1, Math.max(0, y / (max * s.span))) * (s.n - 1), k = Math.min(Math.floor(f), s.n - 2), t = f - k;
    const r = p.near(aff ? k : Math.round(f));
    if (!r) return;
    if (!aff) { // night: static camera, whole frames
      if (shown === String(r.j)) return;
      shown = String(r.j); x.drawImage(r.a, 0, 0, W, H); cv.classList.add('on'); return; // 1:1 once decoded at this size
    }
    const key = `${r.j}|${!!r.b}|${t.toFixed(3)}|${W}`;
    if (key === shown) return;
    shown = key;
    // in-between: frame j moved along the camera path to f (frame px), mapped into canvas px by the cover crop
    const c = cover(), z = W / c.sw, S: Mat = [z, 0, 0, z, -c.sx * z, -c.sy * z], Si = inv(S);
    const at = (j: number) => { // frame j px -> frame k px at time t
      if (Math.abs(j - k) > 6) return I;
      let g = I;
      for (let q = j; q < k; q++) g = mul(aff![q], g);
      for (let q = j - 1; q >= k; q--) g = mul(inv(aff![q]), g);
      return mul(S, mul(part(aff![k], t), mul(g, Si)));
    };
    const draw = (b: ImageBitmap, m: Mat, o: number) => { x.globalAlpha = o; x.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]); x.drawImage(b, 0, 0, W, H); };
    const ma = at(r.j);
    draw(r.a, ma, 1);
    if (r.b && t > 0.01) draw(r.b, at(k + 1), t); // crossfade; the thin edge j leaves uncovered blends with the last paint
    x.globalAlpha = 1; x.setTransform(1, 0, 0, 1, 0, 0);
    cv.classList.add('on');
  };
  const load = (force = false) => {
    const t = root.dataset.tod === 'day' ? 'day' : 'night';
    if (t === tod && !force) return;
    tod = t; s = SEQ[t]; m = tall(); p?.stop(); shown = ''; aff = null; cv.classList.remove('on'); // the still shows until the new clip's frame lands
    const base = s.base + (m ? 'm/' : '');
    if (s.aff) fetch(`${base}aff.json?v=${s.v}`).then((r) => (r.ok ? r.json() : null)).then((a) => { if (base === s.base + (m ? 'm/' : '')) { aff = a; shown = ''; paint(); } }).catch(() => {});
    size();
    p = player(io, base, s.n, s.v, !!s.aff, cover, paint);
    paint();
  };
  new MutationObserver(() => load()).observe(root, { attributes: true, attributeFilter: ['data-tod'] });
  load();
  return {
    draw(sy: number, mx: number) { y = sy; max = Math.max(1, mx); paint(); },
    fit() { if (tall() !== m) load(true); else { size(); paint(); } }, // rotation: swap phone/wide frames
  };
}
