// autobrowse: cursor replays recorded clicks across page wireframes; steps compile to a workflow
import { GeoSim, SW, SH, ease, clamp } from '../sim';
import type { Draw2D } from '../draw2d';
import { P, fade, a } from '../palette';

type Act = { page: number; x: number; y: number; kind: 'click' | 'type' | 'nav' };
// browser frame
const BX = 14, BY = 16, BW = 236, BH = 208, TOP = 16;
const cx = (u: number) => BX + 12 + u * (BW - 24), cy = (v: number) => BY + TOP + 10 + v * (BH - TOP - 20);
// three pages: sign-in, results, record
const ACTS: Act[] = [
  { page: 0, x: .5, y: .38, kind: 'type' }, { page: 0, x: .5, y: .55, kind: 'type' }, { page: 0, x: .5, y: .74, kind: 'nav' },
  { page: 1, x: .3, y: .1, kind: 'type' }, { page: 1, x: .45, y: .46, kind: 'nav' },
  { page: 2, x: .78, y: .14, kind: 'click' }, { page: 2, x: .28, y: .82, kind: 'click' },
];
const STEP = 1.55, CYCLE = ACTS.length * STEP + 2.2;

export class Autobrowse extends GeoSim {
  step(dt: number) { this.t += dt; }
  page(d: Draw2D, p: number, k: number, typed: number[]) {
    const ink = fade(P.mid, k), dim = fade(P.faint, k), hair = fade(P.hair, k);
    if (p === 0) {
      d.rect(cx(.36), cy(.06), cx(.64) - cx(.36), 10, dim); // logo
      d.rect(cx(.3), cy(.2), cx(.7) - cx(.3), 5, ink);
      for (const [v, i] of [[.38, 0], [.55, 1]] as const) {
        d.box(cx(.18), cy(v) - 9, cx(.82) - cx(.18), 18, 1, fade(P.faint, k));
        const w = (cx(.62) - cx(.18) - 8) * typed[i];
        if (w > 0) d.rect(cx(.18) + 6, cy(v) - 2, w, 4, fade(P.ink, k));
      }
      d.rect(cx(.18), cy(.74) - 9, cx(.82) - cx(.18), 18, fade(P.ink, k * .9));
      d.rect(cx(.32), cy(.9), cx(.68) - cx(.32), 3, hair);
    } else if (p === 1) {
      d.box(cx(0), cy(.1) - 8, cx(.75) - cx(0), 16, 1, dim);
      if (typed[2] > 0) d.rect(cx(0) + 6, cy(.1) - 2, (cx(.4) - cx(0)) * typed[2], 4, fade(P.ink, k));
      d.rect(cx(.79), cy(.1) - 8, cx(1) - cx(.79), 16, fade(P.mid, k));
      for (let i = 0; i < 4; i++) {
        const y = cy(.27 + i * .19);
        d.rect(cx(0), y, 22, 22, dim);
        d.rect(cx(0) + 30, y + 3, 90 - i * 9, 4, i === 1 ? fade(P.ink, k) : ink);
        d.rect(cx(0) + 30, y + 12, 140, 3, hair); d.rect(cx(0) + 30, y + 18, 110, 3, hair);
      }
    } else {
      d.rect(cx(0), cy(.06), 120, 7, fade(P.ink, k));
      d.rect(cx(.66), cy(.14) - 8, cx(.9) - cx(.66), 16, fade(P.mid, k));
      d.rect(cx(0), cy(.14) + 2, 80, 3, hair);
      for (let i = 0; i < 6; i++) {
        d.rect(cx(0), cy(.3 + i * .08), 54, 3, dim); d.rect(cx(.4), cy(.3 + i * .08), 70 + ((i * 37) % 50), 3, ink);
      }
      d.box(cx(0), cy(.82) - 9, 92, 18, 1, fade(P.mid, k));
    }
  }
  draw(d: Draw2D) {
    const tc = this.t % CYCLE, cur = Math.min(ACTS.length - 1, Math.floor(tc / STEP)), f = (tc % STEP) / STEP;
    const done = tc >= ACTS.length * STEP; const out = done ? clamp((tc - ACTS.length * STEP) / 1.4) : 0;
    const act = ACTS[cur]; const prev = ACTS[Math.max(0, cur - 1)];
    // page index and nav slide
    let pg = act.page; let slide = 0;
    if (cur > 0 && prev.page !== act.page) slide = 1 - ease(f / .3);
    // browser chrome
    d.box(BX, BY, BW, BH, 1, P.faint);
    d.rect(BX, BY + TOP, BW, 1, P.hair);
    for (let i = 0; i < 3; i++) d.ring(BX + 9 + i * 8, BY + 8, 2.2, 1, P.faint);
    d.box(BX + 40, BY + 4, 120, 8, 1, P.hair);
    const typed = [0, 0, 0];
    const tp = (i: number, need: number) => (cur > i ? 1 : cur === i ? clamp((f - .45) / .4) : 0) * (cur >= need ? 1 : 0);
    typed[0] = tp(0, 0); typed[1] = tp(1, 1); typed[2] = tp(3, 3);
    if (done) { typed[0] = typed[1] = typed[2] = 1; }
    const k = done ? 1 - out * .6 : 1;
    if (slide > 0) { this.page(d, prev.page, slide * k, typed); this.page(d, pg, (1 - slide) * k, typed); }
    else this.page(d, pg, k, typed);
    // recorded path on this page: dashed hairline through done clicks
    const pts = ACTS.map((q, i) => ({ q, i })).filter(o => o.q.page === pg && o.i <= cur);
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1].q, p1 = pts[i].q;
      d.dash(cx(p0.x), cy(p0.y), cx(p1.x), cy(p1.y), 1, 3, 3, a(P.red, .7 * k), this.t * 8);
    }
    for (const o of pts) if (o.i < cur || f > .4) { d.ring(cx(o.q.x), cy(o.q.y), 4, 1, fade(P.red, k)); d.disc(cx(o.q.x), cy(o.q.y), 1.4, fade(P.red, k)); }
    // cursor: glide from previous act to current
    const g = ease(clamp(f / .42));
    const from = cur === 0 ? { x: .9, y: .95 } : prev.page === act.page ? prev : { x: prev.x, y: prev.y };
    const x = cx(from.x + (act.x - from.x) * g) + 2, y = cy(from.y + (act.y - from.y) * g) + 2;
    if (f > .42 && f < .7 && !done) { const r = (f - .42) / .28; d.ring(cx(act.x), cy(act.y), 4 + r * 10, 1, a(P.red, 1 - r)); }
    if (!done) this.cursor(d, x, y);
    // compiled workflow: one row per recorded step
    const lx = 268, ly = 28;
    d.rect(lx, 16, 1, 208, P.hair);
    for (let i = 0; i < ACTS.length; i++) {
      const vis = i < cur || (i === cur && f > .5) || done;
      const yy = ly + i * 26;
      const kk = vis ? 1 : .0;
      if (!vis) { d.rect(lx + 14, yy + 2, 6, 6, P.hair); continue; }
      const live = done ? clamp((out * ACTS.length * 1.3 - i)) : 0;
      d.rect(lx + 14, yy + 2, 6, 6, live > 0 ? P.red : fade(P.red, .55 * kk));
      const kind = ACTS[i].kind; const w1 = kind === 'nav' ? 34 : kind === 'type' ? 26 : 30;
      d.rect(lx + 26, yy + 3, w1, 4, P.mid);
      d.rect(lx + 30 + w1, yy + 3, 38 - (i * 13) % 20, 4, P.faint);
      if (kind === 'type') d.rect(lx + 26, yy + 12, 54, 3, P.faint);
      if (i < ACTS.length - 1) d.rect(lx + 16.5, yy + 10, 1, 16, P.hair);
    }
  }
  cursor(d: Draw2D, x: number, y: number) {
    const s = 1.15;
    d.tri(x, y, x, y + 15 * s, x + 4 * s, y + 11 * s, P.ink);
    d.tri(x, y, x + 4 * s, y + 11 * s, x + 10.5 * s, y + 10.5 * s, P.ink);
    d.line(x + 4.5 * s, y + 11 * s, x + 7.5 * s, y + 17 * s, 2.4, P.ink);
  }
}
