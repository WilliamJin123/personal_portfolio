// Backtrack: rolling waveform ring buffer; on clip, the last 5 minutes lift out into a strip
import { GeoSim, rng, ease, clamp } from '../sim';
import type { Draw2D } from '../draw2d';
import { P, fade, mix, a } from '../palette';

const N = 180, CX = 118, CY = 120, R = 74, PERIOD = 14; // one lap = whole buffer
const CLIP = 48; // bars in "last 5 min"
const LOOP = 9; // one clip every LOOP s
const SX = 236, SY = 120, SWD = 132;

export class Backtrack extends GeoSim {
  buf = new Float32Array(N); r = rng(5); head = 0; level = 0; goal = 0; hold = 0; acc = 0;
  clipT = -1; clip = new Float32Array(CLIP); clipHead = 0;
  constructor() { super(); this.write(PERIOD * 1.2); }
  // speech-like envelope: syllable bursts and pauses
  sample(dt: number) {
    this.hold -= dt;
    if (this.hold <= 0) {
      const pause = this.r() < .22;
      this.goal = pause ? .04 + this.r() * .06 : .25 + Math.pow(this.r(), .7) * .75;
      this.hold = pause ? .2 + this.r() * .4 : .05 + this.r() * .12;
    }
    this.level += (this.goal - this.level) * clamp(dt * 22);
    return clamp(this.level * (.75 + this.r() * .5));
  }
  write(dt: number) {
    this.acc += dt; const per = PERIOD / N;
    while (this.acc >= per) { this.acc -= per; this.buf[this.head] = this.sample(per); this.head = (this.head + 1) % N; }
  }
  step(dt: number) {
    this.t += dt; this.write(dt);
    if (this.clipT < 0 || this.t - this.clipT >= LOOP) {
      for (let i = 0; i < CLIP; i++) this.clip[i] = this.buf[(this.head - CLIP + i + N) % N];
      this.clipHead = this.head; this.clipT = this.t;
    }
  }
  draw(d: Draw2D) {
    const headF = this.head + this.acc / (PERIOD / N);
    const ang = (i: number) => -Math.PI / 2 + (i / N) * Math.PI * 2;
    // guides
    for (let m = 0; m < 60; m++) {
      const t = ang(m * N / 60); const L = m % 5 === 0 ? 5 : 2;
      d.line(CX + Math.cos(t) * (R + 30), CY + Math.sin(t) * (R + 30), CX + Math.cos(t) * (R + 30 + L), CY + Math.sin(t) * (R + 30 + L), 1, m % 5 === 0 ? P.faint : P.hair);
    }
    const ct = this.t - this.clipT;
    const lift = ease(clamp((ct - .5) / 1.6)); const k = clamp((LOOP - .5 - ct) / .5);
    const mark = clamp(ct * 3);
    for (let i = 0; i < N; i++) {
      const age = ((headF - i - 1) % N + N) % N / N; // 0 newest .. 1 oldest
      const t = ang(i); const amp = this.buf[i] * 17 + .8;
      const inClip = ((this.clipHead - i - 1 + N) % N) < CLIP && age < (CLIP / N) + ct / PERIOD;
      let c = mix(P.ink, P.faint, Math.pow(age, .7));
      if (inClip) c = mix(c, fade(P.red, .7), mark * (1 - lift * .8) * k);
      d.line(CX + Math.cos(t) * (R - amp), CY + Math.sin(t) * (R - amp), CX + Math.cos(t) * (R + amp), CY + Math.sin(t) * (R + amp), 1, c);
    }
    // write head
    const th = ang(headF);
    { const c = Math.cos(th), s = Math.sin(th), px = -s, py = c;
      d.tri(CX + c * (R + 24), CY + s * (R + 24), CX + c * (R + 32) + px * 4, CY + s * (R + 32) + py * 4, CX + c * (R + 32) - px * 4, CY + s * (R + 32) - py * 4, P.ink); }
    d.disc(CX, CY, 1.5, P.faint);
    // bracket on the clipped arc
    const a0 = ang(this.clipHead - CLIP), a1 = ang(this.clipHead);
    const bk = mark * (1 - lift);
    if (bk > .01) {
      d.arc(CX, CY, R + 30, a0, a1, 1, a(P.red, bk), 64);
      for (const t of [a0, a1]) d.line(CX + Math.cos(t) * (R + 26), CY + Math.sin(t) * (R + 26), CX + Math.cos(t) * (R + 34), CY + Math.sin(t) * (R + 34), 1, a(P.red, bk));
    }
    if (lift <= 0) return;
    // bars travel from the arc to a straight strip
    for (let i = 0; i < CLIP; i++) {
      const t = ang((this.clipHead - CLIP + i + N) % N);
      const amp = this.clip[i] * 17 + .8;
      const ax = CX + Math.cos(t) * R, ay = CY + Math.sin(t) * R;
      const bx = SX + (i / (CLIP - 1)) * SWD, by = SY;
      const li = ease(clamp(lift * 1.5 - (1 - i / CLIP) * .5));
      const x = ax + (bx - ax) * li, y = ay + (by - ay) * li;
      const ux = Math.cos(t) * (1 - li), uy = Math.sin(t) * (1 - li) + li; const ul = Math.hypot(ux, uy) || 1;
      d.line(x - ux / ul * amp * (1 + li * .5), y - uy / ul * amp * (1 + li * .5), x + ux / ul * amp * (1 + li * .5), y + uy / ul * amp * (1 + li * .5), 1 + li * .6, fade(P.red, k));
    }
    const fk = clamp((lift - .75) / .25) * k;
    if (fk > 0) {
      d.rect(SX - 8, SY + 34, SWD + 16, 1, a(P.faint, fk));
      for (let m = 0; m <= 5; m++) d.rect(SX - 8 + m * (SWD + 15) / 5, SY + 34, 1, m % 5 ? 3 : 6, a(P.dim, fk));
      d.rect(SX - 8, SY - 34, 1, 74, a(P.faint, fk));
      d.ring(SX + SWD + 8, SY - 36, 3.2, 1, a(P.red, fk)); d.disc(SX + SWD + 8, SY - 36, 1.4, a(P.red, fk));
    }
  }
}
