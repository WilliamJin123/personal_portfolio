// b39 /one: the film backdrop again. Scroll scrubs real clip frames over the still (the still stays as poster and fallback)
//   night = ai-fall (Kling clip off split.jpg), whole page; day = open (sunrise into meteor night), first 60% of the page; last frame holds
//   frames: JPEG (AVIF decode cost ~17% dropped frames at CPU 4x, no GPU); fetched coarse to fine (any scroll point gets a near frame early), decoded on demand, small LRU; same scheme as b6/still.ts, no WebGL
//   fetch + decode in a worker (film-worker.ts): WebKit blocks the main thread per decode; main thread only draws
//   decodes run ahead in the scroll direction; in-betweens: night = top canvas opacity (compositor), day = warp + crossfade on one canvas
type Seq = { base: string; n: number; span: number; v: number; in: number; aff?: true }; // in: entrance frames (rest frame at the top once it plays) // frames 1280x720, m/ 608x1080 phone crop (night: every 2nd frame of ai-fall; day: every frame of open, 12 fps source)
const SEQ: Record<'night' | 'day', Seq> = {
  night: { base: '/seq/fall/', n: 84, span: 1, v: 1, in: 2 }, // a drift of the sparks; the fireball enters at frame 3 (it would freeze at rest)
  day: { base: '/seq/dawn/', n: 140, span: 0.6, v: 3, in: 12, aff: true }, // every frame: half rate jumped too far per scroll step; aff: tilt in-betweens (tools/aff.py)
};
// ?v: new cache key per frame-set change (the edge kept a pre-deploy fallback page for a week; day v3: 22 phone frames were cached as HTML)
const img = (r: Response) => r.ok && /^image\//.test(r.headers.get('content-type') || ''); // an HTML fallback is not a frame
const grab = (u: string) => fetch(u).then((r) => (img(r) ? r : fetch(`${u}&n=1`, { cache: 'no-store' }))).then((r) => (img(r) ? r : Promise.reject(r.status))); // one retry past a bad edge copy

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
    get: (u) => grab(u).then((r) => r.blob()).then((b) => { blobs.set(u, b); return true; }, () => false),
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
const BUDGET = 64 << 20, IDLE = 150; // decoded bytes held (iOS kills tabs over its image memory); ms without a frame change = idle
function player(io: IO, base: string, n: number, v: number, box: () => Box, ready: () => void) {
  const url = (k: number) => `${base}${String(k).padStart(3, '0')}.jpg?v=${v}`;
  const have: boolean[] = [], bad = new Set<number>(), bmp = new Map<number, { b: ImageBitmap; g: number }>(), busy = new Set<number>(), req = new Set<number>();
  const order = [0, n - 1], seen = new Set(order);
  for (let s = 1 << Math.ceil(Math.log2(n)); s >= 1; s >>= 1) for (let i = 0; i < n; i += s) if (!seen.has(i)) { seen.add(i); order.push(i); }
  let next = 0, flight = 0, want = 0, dir = 1, dead = false, gen = 0, moved = 0, nap = 0; // gen: canvas size; older bitmaps still draw (scaled) until re-decoded
  const cap = () => { const o = box(); return Math.max(8, Math.min(n, Math.floor(BUDGET / (o.w * o.h * 4)))); };
  const near = () => (dir > 0 ? [want, want + 1, want + 2, want + 3, want - 1] : [want, want + 1, want - 1, want - 2, want + 2]); // in-between pair, then ahead in scroll direction
  const wide = () => { // near, then out to the budget: 2 ahead per 1 behind
    const w = near(), c = cap();
    let a = want + (dir > 0 ? 4 : -3), b = want + (dir > 0 ? -2 : 3);
    while (w.length < c) { w.push(a); a += dir; if (w.length % 3 === 0 && w.length < c) { w.push(b); b -= dir; } }
    return w;
  };
  const idle = () => performance.now() - moved > IDLE;
  const win = () => (idle() ? wide() : near()); // scrolling: only what the next frames need; idle: fill the budget
  const pick = () => {
    for (const k of win()) if (k >= 0 && k < n && !req.has(k)) return k; // scroll point first
    while (next < order.length && req.has(order[next])) next++;
    return next < order.length ? order[next++] : -1;
  };
  const pump = () => {
    while (!dead && flight < 6) {
      const k = pick(); if (k < 0) return;
      req.add(k); flight++;
      io.get(url(k)).then((ok) => { if (ok) { have[k] = true; if (Math.abs(k - want) < 4) ready(); fill(); } }).finally(() => { flight--; pump(); });
    }
  };
  const fill = () => { // one decode at a time, nearest need first: the frame, its partner, then ahead (a new frame is ready before the scroll reaches it)
    if (dead || busy.size) return;
    const i = win().find((k) => k >= 0 && k < n && have[k] && !bad.has(k) && bmp.get(k)?.g !== gen);
    if (i === undefined) { if (!idle()) { clearTimeout(nap); nap = window.setTimeout(fill, IDLE + 10); } return; } // widen once the scroll rests
    busy.add(i);
    const g = gen;
    io.dec(url(i), box()).then((x) => {
      busy.delete(i);
      if (dead) { x?.close(); return; }
      if (x) { bmp.get(i)?.b.close(); bmp.set(i, { b: x, g }); } else bad.add(i); // undecodable: never retry (a retry loop spun ~2000 decodes/s)
      const c = cap();
      if (bmp.size > c) { // evict outside the idle window, farthest first (never what the window wants back: no decode/evict loop)
        const keep = new Set(wide());
        for (const k of [...bmp.keys()].filter((k) => !keep.has(k)).sort((p, q) => Math.abs(q - want) - Math.abs(p - want))) { bmp.get(k)!.b.close(); bmp.delete(k); if (bmp.size <= c) break; }
      }
      if (x) ready();
      fill();
    });
  };
  return {
    near(i: number) { // frame i (else the nearest on hand) and i+1 when decoded, for the in-between
      if (i !== want) { dir = i > want ? 1 : -1; moved = performance.now(); }
      want = i; pump(); fill();
      let j = -1, d = 1e9;
      for (const k of bmp.keys()) if (Math.abs(k - i) < d) { d = Math.abs(k - i); j = k; }
      return j < 0 ? null : { j, a: bmp.get(j)!.b, b: j === i ? bmp.get(i + 1)?.b : undefined };
    },
    has: (i: number) => bmp.has(i),
    resize() { gen++; bad.clear(); }, // one fresh try per layout
    stop() { dead = true; clearTimeout(nap); for (const v of bmp.values()) v.b.close(); bmp.clear(); io.drop(base); },
  };
}

export function film(el: HTMLElement, root: HTMLElement) { // el: wrapper (fade in) over two canvases
  const io = workerIO(), [cv, c2] = [...el.querySelectorAll('canvas')];
  // L[0] base (frame k), L[1] on top (k+1, opacity t): night blends in the compositor, one draw per frame step; day warps on L[0] only
  let L = [cv, c2].map((c) => ({ c, x: c.getContext('2d')!, b: null as ImageBitmap | null, o: '' }));
  const op = (l: (typeof L)[0], o: string) => { if (l.o !== o) { l.o = o; l.c.style.opacity = o; } };
  const tall = () => el.clientWidth * 1080 <= el.clientHeight * 608; // phone frames only while height-limited, else they zoom past the still
  let tod = '', s = SEQ.night, m = false, p: ReturnType<typeof player> | null = null, shown = '', y = 0, max = 1, W = 0, H = 0, aff: Mat[] | null = null;
  const src = () => (m ? [608, 1080] : [1280, 720]);
  const cover = (): Box => { // cover crop, centred like the still under it
    const [iw, ih] = src(), k = Math.min(iw / W, ih / H), sw = Math.round(W * k), sh = Math.round(H * k);
    return { sx: Math.round((iw - sw) / 2), sy: Math.round((ih - sh) / 2), sw, sh, w: W, h: H };
  };
  const size = () => { // canvas no bigger than the source crop: more pixels only cost decode, draw and memory (CSS scales up)
    const [iw, ih] = src(), cw = Math.max(1, cv.clientWidth), ch = Math.max(1, cv.clientHeight);
    const d = Math.min(devicePixelRatio || 1, 2, iw / cw, ih / ch), w = Math.round(cw * d), h = Math.round(ch * d);
    if (w !== W || h !== H) { W = w; H = h; for (const l of L) { l.c.width = w; l.c.height = h; l.b = null; } shown = ''; p?.resize(); }
  };
  // entrance: a load at the top plays frames 0..s.in (frame 0 = the still) and rests there; scroll maps the rest of the clip
  //   frames late or a scroll first: no entrance, e stays 0 (no jump off the still)
  const T0 = performance.now(), D = 1600, WAIT = 900; // ms
  let ph = scrollY < 4 ? 0 : 2, e = 0, cued: () => void = () => {}; // ph 0 wait, 1 run, 2 done
  const cue = new Promise<void>((r) => { cued = r; if (ph) r(); }); // hero text goes once the sky has settled (or at once: no entrance)
  const skip = () => { if (!ph) { ph = 2; cued(); } };
  setTimeout(() => { skip(); }, WAIT);
  const go = () => {
    if (ph || !p) return;
    if (y > 4 || performance.now() - T0 > WAIT) { skip(); return; }
    for (let i = 0; i <= s.in; i++) if (!p.has(i)) return;
    ph = 1; setTimeout(cued, D * 0.85); // in-out ease: 99% of the move done
    const t0 = performance.now(), tick = (now: number) => {
      const u = Math.max(0, Math.min(1, (now - t0) / D)); // rAF time can precede t0 (frame start): u < 0 gave frame -1
      e = u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2; // in-out: the still starts to move, then settles
      paint();
      if (u < 1) requestAnimationFrame(tick); else ph = 2;
    };
    requestAnimationFrame(tick);
  };
  const paint = () => {
    if (!p) return;
    go();
    const k0 = e * s.in, f = k0 + Math.min(1, Math.max(0, y / (max * s.span))) * (s.n - 1 - k0), k = Math.max(0, Math.min(Math.floor(f), s.n - 2)), t = Math.max(0, f - k);
    const r = p.near(k);
    if (!r) return;
    if (!s.aff) { // night: static camera, whole frames 1:1; the top layer's opacity is the in-between
      if (L[0].b !== r.a && (L[1].b === r.a || (r.b && L[0].b === r.b))) { L = [L[1], L[0]]; L[0].c.style.zIndex = '0'; L[1].c.style.zIndex = '1'; op(L[0], '1'); } // stepped: the layer that already holds a needed frame keeps it
      for (const [l, b] of [[L[0], r.a], [L[1], r.b]] as const) if (b && l.b !== b) { l.x.drawImage(b, 0, 0, W, H); l.b = b; }
      op(L[1], r.b ? t.toFixed(3) : '0');
      el.classList.add('on'); return;
    }
    const key = `${r.j}|${!!r.b}|${t.toFixed(2)}|${W}|${!!aff}`;
    if (key === shown) return;
    shown = key;
    const x = L[0].x; L[0].b = null; op(L[0], '1'); op(L[1], '0');
    // in-between of k and k+1 at t: crossfade; day also moves frame j along the camera path to f (frame px), mapped into canvas px by the cover crop
    const c = cover(), z = W / c.sw, S: Mat = [z, 0, 0, z, -c.sx * z, -c.sy * z], Si = inv(S);
    const at = (j: number) => { // frame j px -> frame k px at time t; night (no table): static camera, 1:1
      if (!aff || Math.abs(j - k) > 6) return I;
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
    el.classList.add('on');
  };
  const load = (force = false) => {
    const t = root.dataset.tod === 'day' ? 'day' : 'night';
    if (t === tod && !force) return;
    tod = t; s = SEQ[t]; m = tall(); p?.stop(); shown = ''; aff = null; for (const l of L) l.b = null; el.classList.remove('on'); // the still shows until the new clip's frame lands
    const base = s.base + (m ? 'm/' : '');
    if (s.aff) fetch(`${base}aff.json?v=${s.v}`).then((r) => (r.ok ? r.json() : null)).then((a) => { if (base === s.base + (m ? 'm/' : '')) { aff = a; shown = ''; paint(); } }).catch(() => {});
    size();
    p = player(io, base, s.n, s.v, cover, paint);
    paint();
  };
  new MutationObserver(() => load()).observe(root, { attributes: true, attributeFilter: ['data-tod'] });
  load();
  return {
    cue,
    draw(sy: number, mx: number) { y = sy; max = Math.max(1, mx); paint(); },
    fit() { if (tall() !== m) load(true); else { size(); paint(); } }, // rotation: swap phone/wide frames
  };
}
