// film frames: fetch + crop/resize decode off the main thread (WebKit decodes createImageBitmap(blob) on the calling thread: iPhone scroll stalls)
// in: { t: 'get', u } | { t: 'dec', id, u, o: Box } | { t: 'drop', base }   out: { t: 'got', u, ok } | { t: 'dec', id, b: ImageBitmap | null }
const blobs = new Map<string, ArrayBuffer>(); // bytes, not Blob: held Blobs stalled one WebKit decode ~1 s (cause unproven)
const img = (r: Response) => r.ok && /^image\//.test(r.headers.get('content-type') || '');
const post = (m: unknown, tr: Transferable[] = []) => (self as unknown as Worker).postMessage(m, tr);
self.onmessage = async ({ data: d }: MessageEvent) => {
  if (d.t === 'get') {
    try { // an HTML fallback is not a frame: one retry past a bad edge copy
      let r = await fetch(d.u); if (!img(r)) r = await fetch(`${d.u}&n=1`, { cache: 'no-store' }); if (!img(r)) throw r.status;
      blobs.set(d.u, await r.arrayBuffer()); post({ t: 'got', u: d.u, ok: true }); }
    catch { post({ t: 'got', u: d.u, ok: false }); }
  } else if (d.t === 'dec') {
    const b = blobs.get(d.u), o = d.o;
    if (!b) { post({ t: 'dec', id: d.id, b: null }); return; }
    try { const x = await createImageBitmap(new Blob([b], { type: 'image/jpeg' }), o.sx, o.sy, o.sw, o.sh, { resizeWidth: o.w, resizeHeight: o.h, resizeQuality: 'medium' }); post({ t: 'dec', id: d.id, b: x }, [x]); }
    catch { post({ t: 'dec', id: d.id, b: null }); }
  } else if (d.t === 'drop') for (const u of [...blobs.keys()]) if (u.startsWith(d.base)) blobs.delete(u);
};
