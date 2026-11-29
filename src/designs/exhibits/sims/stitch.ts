// Stitch: an agent cursor drags, trims and joins clips on a live timeline; preview follows the playhead
import { GeoSim, SW, rng, ease, clamp } from '../sim';
import type { Draw2D } from '../draw2d';
import { P, fade, a } from '../palette';
import type { C } from '../palette';

interface Clip { id: number; w: number; x: number; dw: number }
type Op = { kind: 'move' | 'trim'; clip: number; slot: number; w: number; t0: number };

const TX = 112, TW = SW - TX - 14, V1 = 168, V2 = 142, A1 = 200, CH = 22;
const PX = 112, PY = 14, PW = 156, PH = 96;

function pattern(d: Draw2D, id: number, x: number, y: number, w: number, h: number, k: number) {
  const ink = fade(P.mid, k), dim = fade(P.faint, k);
  d.rect(x, y, w, h, fade([.1, .1, .11, 1], k));
  switch (id % 5) {
    case 0: d.rect(x, y + h * .62, w, h * .38, dim); d.disc(x + w * .68, y + h * .42, h * .16, ink); break;
    case 1: for (let i = 0; i < 6; i++) d.rect(x + (i + .3) * w / 6, y + h * .2, w / 18, h * .8, i % 2 ? dim : ink); break;
    case 2: for (let i = 3; i > 0; i--) d.ring(x + w * .5, y + h * .5, h * .14 * i, 1, i === 1 ? ink : dim); break;
    case 3: for (let i = 0; i < 7; i++) { const hh = h * (.25 + ((i * 37) % 11) / 18); d.rect(x + i * w / 7 + 1, y + h - hh, w / 7 - 2, hh, i % 3 ? dim : ink); } break;
    case 4: d.rect(x, y + h * .5, w, 1, ink); d.tri(x + w * .2, y + h * .5, x + w * .45, y + h * .2, x + w * .7, y + h * .5, dim); break;
  }
}

export class Stitch extends GeoSim {
  r = rng(9); clips: Clip[] = []; op: Op | null = null; opT = 0; cur = { x: 300, y: 228 };
  log: number[] = []; tr = new Set<number>(); // transition after clip id
  constructor() {
    super();
    const ws = [52, 38, 60, 44, 36];
    this.clips = ws.map((w, id) => ({ id, w, x: 0, dw: w }));
    this.layout(true);
    this.tr.add(1);
  }
  layout(snap = false, drag?: { id: number; slot: number }) {
    let order = this.clips.filter(c => !drag || c.id !== drag.id);
    if (drag) { const c = this.clips.find(c => c.id === drag.id)!; order = [...order.slice(0, drag.slot), c, ...order.slice(drag.slot)]; }
    let x = 0; const out: Record<number, number> = {};
    for (const c of order) { out[c.id] = x; x += c.w + 2; }
    if (snap) for (const c of this.clips) { c.x = out[c.id]; c.dw = c.w; }
    return out;
  }
  next() {
    const kind = this.r() < .55 ? 'move' : 'trim';
    const i = Math.floor(this.r() * this.clips.length);
    let slot = Math.floor(this.r() * this.clips.length); if (slot === i) slot = (slot + 1) % this.clips.length;
    const c = this.clips[i];
    const total = this.clips.reduce((q, k) => q + k.w + 2, 0);
    const w = c.w > 46 || total > TW - 34 ? Math.max(28, c.w - 14 - this.r() * 6) : c.w + 12 + this.r() * 8;
    this.op = { kind, clip: c.id, slot, w, t0: this.t };
    this.log.push(kind === 'move' ? 0 : 1); if (this.log.length > 6) this.log.shift();
  }
  step(dt: number) {
    this.t += dt;
    if (!this.op) this.next();
    const op = this.op!; const e = this.t - op.t0;
    const c = this.clips.find(c => c.id === op.clip)!;
    let target = this.layout();
    // phases: approach 0-.9, act .9-2.1, rest 2.1-2.8
    const grab = op.kind === 'move' ? { x: TX + c.x + c.dw * .5, y: V1 + CH / 2 } : { x: TX + c.x + c.dw - 1, y: V1 + CH / 2 };
    if (e < .9) { const k = ease(e / .9); this.cur.x += (grab.x - this.cur.x) * clamp(k * .25 + dt * 6); this.cur.y += (grab.y - this.cur.y) * clamp(k * .25 + dt * 6); }
    else if (e < 2.1) {
      const k = ease((e - .9) / 1.2);
      if (op.kind === 'move') {
        const pre = this.layout(false, { id: op.clip, slot: op.slot });
        const dest = TX + pre[op.clip] + c.w * .5;
        this.cur.x = grab.x + (dest - grab.x) * k; this.cur.y = V1 + CH / 2 - Math.sin(k * Math.PI) * 8;
        target = pre;
      } else {
        c.w = c.w + (op.w - c.w) * clamp(dt * 5);
        target = this.layout();
        this.cur.x = TX + target[op.clip] + c.dw - 1; this.cur.y = V1 + CH / 2;
      }
    } else if (e < 2.8) {
      if (op.kind === 'move' && e - dt < 2.1) {
        const order = this.clips.filter(q => q.id !== op.clip); order.splice(op.slot, 0, c); this.clips = order;
        target = this.layout();
      }
      if (op.kind === 'trim') c.w = op.w;
    } else this.op = null;
    for (const q of this.clips) {
      const dragging = this.op?.kind === 'move' && q.id === op.clip && e > .9 && e < 2.1;
      const tx = dragging ? this.cur.x - TX - q.w * .5 : target[q.id];
      q.x += (tx - q.x) * clamp(dt * (dragging ? 30 : 9)); q.dw += (q.w - q.dw) * clamp(dt * 10);
    }
  }
  draw(d: Draw2D) {
    const op = this.op; const e = op ? this.t - op.t0 : 0;
    const span = this.clips.reduce((s, c) => s + c.w + 2, 0);
    const ph = (this.t * 22) % Math.max(60, span);
    // preview monitor
    const under = this.clips.find(c => ph >= c.x && ph < c.x + c.dw) ?? this.clips[0];
    pattern(d, under.id, PX, PY, PW, PH, 1);
    d.box(PX - 1, PY - 1, PW + 2, PH + 2, 1, P.faint);
    if (ph < 70) { d.rect(PX + 10, PY + PH - 20, 54, 4, P.ink); d.rect(PX + 10, PY + PH - 12, 36, 3, P.mid); }
    d.rect(PX, PY + PH + 6, PW, 1, P.hair); d.rect(PX, PY + PH + 5.5, PW * (ph / Math.max(60, span)), 2, P.ink);
    // agent log: one row per tool call, newest at the bottom
    d.rect(96, 14, 1, 212, P.hair);
    this.log.forEach((k, i) => {
      const y = 22 + i * 18, live = i === this.log.length - 1 && op && e < 2.1;
      d.rect(14, y, 6, 6, live ? P.red : fade(P.red, .4));
      d.rect(26, y + 1, k ? 30 : 40, 4, live ? P.ink : P.dim);
      d.rect(26, y + 9, 52 - (i * 11) % 18, 3, P.faint);
    });
    // ruler
    d.rect(TX, 128, TW, 1, P.hair);
    for (let i = 0; i <= 16; i++) d.rect(TX + i * TW / 16, 128, 1, i % 4 ? 3 : 6, P.faint);
    for (const y of [V2, V1]) d.rect(TX, y + CH / 2, TW, 1, P.hair);
    // V2: a title overlay strip
    d.rect(TX, V2 + 4, 66, CH - 8, fade(P.faint, .8)); d.box(TX, V2 + 4, 66, CH - 8, 1, P.faint);
    // V1 clips
    for (const c of this.clips) {
      const lifted = op?.kind === 'move' && c.id === op.clip && e > .9 && e < 2.1;
      const trimming = op?.kind === 'trim' && c.id === op.clip && e > .9 && e < 2.1;
      const x = TX + c.x, y = V1 - (lifted ? 4 : 0), w = c.dw;
      d.rect(x, y, w, CH, lifted ? fade(P.faint, 1.2) : [.13, .13, .14, 1]);
      pattern(d, c.id, x + 1, y + 1, Math.min(CH - 2, w - 2) * 1.3, CH - 2, .9);
      d.box(x, y, w, CH, 1, lifted || trimming ? P.red : P.faint);
      if (trimming) d.rect(x + w - 2, y - 2, 2, CH + 4, P.red);
      if (this.tr.has(c.id) && !lifted) { const jx = x + w + 1; d.tri(jx - 4, V1 + CH / 2, jx, V1 + CH / 2 - 4, jx + 4, V1 + CH / 2, P.red); d.tri(jx - 4, V1 + CH / 2, jx + 4, V1 + CH / 2, jx, V1 + CH / 2 + 4, P.red); }
    }
    // A1 waveform under the clips
    for (let i = 0; i < TW; i += 2) {
      const h = (Math.abs(Math.sin(i * .31) * Math.sin(i * .047 + 1)) * 7 + 1);
      d.rect(TX + i, A1 + 9 - h, 1, h * 2, P.faint);
    }
    // playhead
    const px = TX + ph; d.rect(px, 124, 1, 100, P.ink); d.tri(px - 3.5, 122, px + 4.5, 122, px + .5, 127, P.ink);
    // agent cursor: red arrow with a tag
    const { x, y } = this.cur; const s = 1.1; const col: C = P.red;
    d.tri(x, y, x, y + 14 * s, x + 4 * s, y + 10 * s, col);
    d.tri(x, y, x + 4 * s, y + 10 * s, x + 10 * s, y + 10 * s, col);
    d.rect(x + 10, y + 13, 18, 7, col); d.rect(x + 13, y + 15.5, 12, 2, P.bg);
    void a;
  }
}
