// shared bits for the card sims: bezier polyline, key glyph, text bars
import type { Draw2D } from '../../exhibits/draw2d';
import { tmp } from '../../exhibits/draw2d';
import type { C } from '../../exhibits/palette';

type V = readonly [number, number];
// cubic bezier p0..p3, drawn to fraction g
export function bez(d: Draw2D, p0: V, p1: V, p2: V, p3: V, g: number, w: number, c: C, n = 28) {
  if (g <= 0) return;
  const m = Math.max(2, Math.round(n * g)), pts = tmp(m * 2);
  for (let i = 0; i < m; i++) {
    const t = (i / (m - 1)) * g, u = 1 - t;
    pts[i * 2] = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
    pts[i * 2 + 1] = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
  }
  d.poly(pts, m, w, c);
}
// point on the same curve
export function bezAt(p0: V, p1: V, p2: V, p3: V, t: number): V {
  const u = 1 - t;
  return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
}
// key: bow ring, shaft, two teeth
export function key(d: Draw2D, x: number, y: number, s: number, c: C) {
  d.ring(x, y, 4.2 * s, 1.2, c);
  d.rect(x + 4 * s, y - 0.6, 11 * s, 1.2, c);
  d.rect(x + 11 * s, y, 1.2, 3.5 * s, c); d.rect(x + 14 * s, y, 1.2, 2.5 * s, c);
}
// a line of text as bars; seed varies word widths; g reveals left to right
export function words(d: Draw2D, x: number, y: number, w: number, seed: number, c: C, g = 1, h = 3) {
  let cx = x; const end = x + w * g;
  for (let i = 0; cx < x + w; i++) {
    const ww = 8 + ((seed * 7 + i * 13) % 19);
    const e = Math.min(cx + ww, x + w, end);
    if (e > cx) d.rect(cx, y, e - cx, h, c);
    cx += ww + 4;
  }
}
