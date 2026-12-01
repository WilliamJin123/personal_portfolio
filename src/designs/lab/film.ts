// b39 /one: the film backdrop again. Scroll scrubs real clip frames over the still (the still stays as poster and fallback)
//   night = ai-fall (Kling clip off split.jpg), whole page; day = open (sunrise into meteor night), first 60% of the page; last frame holds
//   frames: JPEG at half rate (AVIF decode cost ~17% dropped frames at CPU 4x, no GPU); fetched coarse to fine (any scroll point gets a near frame early), decoded on demand, small LRU; same scheme as b6/still.ts, no WebGL
type Seq = { base: string; n: number; span: number; v: number; m?: boolean }; // frames 1280x720, m/ 608x1080 (night: every 2nd frame of ai-fall; day: every frame of open, 12 fps source)
const SEQ: Record<'night' | 'day', Seq> = {
  night: { base: '/seq/fall/', n: 84, span: 1, v: 1, m: true }, // m: 608x1080 phone crop
  day: { base: '/seq/dawn/', n: 140, span: 0.6, v: 2 }, // every frame: half rate jumped too far per scroll step
};
// ?v: new cache key per frame-set change (the edge kept a pre-deploy fallback page for a week)

// decode crops to cover and resizes to the canvas off the main thread, so a draw is a 1:1 copy (no-GPU raster stays cheap)
type Box = { sx: number; sy: number; sw: number; sh: number; w: number; h: number };
function player(base: string, n: number, v: number, box: () => Box, ready: () => void) {
  const blobs: (Blob | undefined)[] = [], bmp = new Map<number, { b: ImageBitmap; g: number }>(), busy = new Set<number>(), req = new Set<number>();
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
      fetch(`${base}${String(k).padStart(3, '0')}.jpg?v=${v}`).then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
        .then((b) => { blobs[k] = b; if (Math.abs(k - want) < 4) ready(); }).catch(() => {}).finally(() => { flight--; pump(); });
    }
  };
  const decode = (i: number) => {
    const b = blobs[i];
    if (dead || !b || bmp.get(i)?.g === gen || busy.size) return; // one decode at a time: fast scrolls show the nearest frame on hand
    busy.add(i);
    const g = gen, o = box();
    createImageBitmap(b, o.sx, o.sy, o.sw, o.sh, { resizeWidth: o.w, resizeHeight: o.h, resizeQuality: 'medium' }).then((x) => {
      busy.delete(i);
      if (dead) { x.close(); return; }
      bmp.get(i)?.b.close(); bmp.set(i, { b: x, g });
      if (want !== i) decode(want); // catch up to where the scroll is now
      if (bmp.size > 14) for (const [k, v] of bmp) if (Math.abs(k - want) > 4) { v.b.close(); bmp.delete(k); if (bmp.size <= 12) break; } // evict by distance
      ready();
    }).catch(() => busy.delete(i));
  };
  return {
    near(i: number) { // exact frame if decoded, else the nearest one on hand
      want = i; pump();
      decode(i);
      let best: ImageBitmap | undefined, d = 1e9;
      for (const [k, v] of bmp) if (Math.abs(k - i) < d) { d = Math.abs(k - i); best = v.b; }
      return best;
    },
    resize() { gen++; },
    stop() { dead = true; for (const v of bmp.values()) v.b.close(); bmp.clear(); },
  };
}

export function film(cv: HTMLCanvasElement, root: HTMLElement) {
  const x = cv.getContext('2d')!;
  let tod = '', s = SEQ.night, p: ReturnType<typeof player> | null = null, shown: ImageBitmap | undefined, y = 0, max = 1, W = 0, H = 0;
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2, 1280 / Math.max(1, cv.clientWidth)), w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d); // <=1280 px wide: frames are 1080p, CSS scales the rest
    if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; shown = undefined; p?.resize(); }
  };
  const paint = () => {
    if (!p) return;
    const b = p.near(Math.round(Math.min(1, Math.max(0, y / (max * s.span))) * (s.n - 1)));
    if (!b || b === shown) return;
    shown = b;
    x.drawImage(b, 0, 0, W, H); // 1:1 once decoded at this size
    cv.classList.add('on');
  };
  const load = () => {
    const t = root.dataset.tod === 'day' ? 'day' : 'night';
    if (t === tod) return;
    tod = t; s = SEQ[t]; p?.stop(); shown = undefined; cv.classList.remove('on'); // the still shows until the new clip's frame lands
    const m = !!s.m && innerHeight > innerWidth, iw = m ? 608 : 1280, ih = m ? 1080 : 720;
    p = player(s.base + (m ? 'm/' : ''), s.n, s.v, () => { // cover crop, centred like the still under it
      const k = Math.min(iw / W, ih / H), sw = Math.round(W * k), sh = Math.round(H * k);
      return { sx: Math.round((iw - sw) / 2), sy: Math.round((ih - sh) / 2), sw, sh, w: W, h: H };
    }, paint);
    paint();
  };
  new MutationObserver(load).observe(root, { attributes: true, attributeFilter: ['data-tod'] });
  size(); load();
  return {
    draw(sy: number, m: number) { y = sy; max = Math.max(1, m); paint(); },
    fit() { size(); paint(); },
  };
}
