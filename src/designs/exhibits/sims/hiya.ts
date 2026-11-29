// Hiya: FM synthesis. modulator bends the carrier; index sweeps; sidebands follow Bessel J_n(I)
import { GeoSim, SW, SH, clamp } from '../sim';
import type { Draw2D } from '../draw2d';
import { tmp } from '../draw2d';
import { P, fade, a } from '../palette';

const besselJ = (n: number, x: number) => { // series; fine for x < 8
  let s = 0, f = 1; for (let k = 1; k <= n; k++) f *= k;
  let term = Math.pow(x / 2, n) / f;
  for (let k = 0; k < 30; k++) { s += term; term *= -(x * x / 4) / ((k + 1) * (k + 1 + n)); }
  return s;
};

export class Hiya extends GeoSim {
  step(dt: number) { this.t += dt; }
  index() { return 2.6 - 2.6 * Math.cos(this.t * .55); } // 0 → 5.2 → 0
  draw(d: Draw2D) {
    const I = this.index(); const L = 18, R = 250; const n = 220; const pts = tmp(n * 2);
    const fc = 7, fm = 1.75; const ph = this.t * .8;
    const row = (y: number, amp: number, f: (u: number) => number, w: number, c: [number, number, number, number]) => {
      for (let i = 0; i < n; i++) { const u = i / (n - 1); pts[i * 2] = L + u * (R - L); pts[i * 2 + 1] = y - f(u) * amp; }
      d.poly(pts, n, w, c);
    };
    const tw = Math.PI * 2;
    // modulator
    d.rect(L, 34, R - L, 1, P.hair);
    row(34, 12, u => Math.sin(tw * fm * u + ph * fm), 1.2, P.red);
    // carrier
    d.rect(L, 72, R - L, 1, P.hair);
    row(72, 10, u => Math.sin(tw * fc * u + ph * fc), 1, P.dim);
    // operator glyph: mod → carrier
    d.line(R + 10, 34, R + 18, 34, 1, P.faint); d.line(R + 18, 34, R + 18, 72, 1, P.faint); d.line(R + 10, 72, R + 18, 72, 1, P.faint);
    d.line(R + 18, 53, R + 18, 150, 1, P.faint); d.tri(R + 15, 146, R + 21, 146, R + 18, 151, P.faint);
    // output: sin(wc t + I sin(wm t))
    d.rect(L, 150, R - L, 1, P.hair);
    row(150, 50, u => Math.sin(tw * fc * u + ph * fc + I * Math.sin(tw * fm * u + ph * fm)), 1.6, P.ink);
    // index meter
    const mx = L, my = 220, mw = R - L;
    d.rect(mx, my, mw, 1, P.faint);
    for (let i = 0; i <= 10; i++) d.rect(mx + i * mw / 10, my - (i % 5 ? 2 : 4), 1, i % 5 ? 2 : 4, P.faint);
    const ix = mx + (I / 5.2) * mw;
    d.rect(mx, my - .5, ix - mx, 2, P.red); d.tri(ix - 3, my + 6, ix + 3, my + 6, ix, my + 1, P.red);
    // spectrum: carrier ± n·fm sidebands, |J_n(I)|
    const sx = R + 34, sw = SW - sx - 14, base = 200, top = 26;
    d.rect(sx, base, sw, 1, P.faint);
    for (let k = -5; k <= 5; k++) {
      const amp = Math.abs(besselJ(Math.abs(k), I)); const x = sx + sw / 2 + k * (sw / 11);
      const h = clamp(amp) * (base - top);
      d.rect(x - 1, base - h, 2, h, k === 0 ? P.ink : fade(P.red, .45 + amp * .55));
      d.rect(x - 3, base - h, 6, 1, k === 0 ? P.ink : P.red);
    }
    d.rect(sx + sw / 2 - .5, base + 4, 1, 4, P.dim);
    void SH; void a;
  }
}
