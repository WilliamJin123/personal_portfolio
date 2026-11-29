// one palette for page + every sim. rgb 0..1
export type C = [number, number, number, number];
const hex = (h: string, a = 1): C => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a];
};
export const P = {
  bg: hex('#0e0e0f'), // screen ground
  hair: hex('#232326'),
  faint: hex('#38383c'),
  dim: hex('#6d6c6a'),
  mid: hex('#a3a19c'),
  ink: hex('#efede7'),
  red: hex('#ff4a2e'), // the one colour: what matters in each sim
  redDim: hex('#7a2a1d'),
};
export const css = { page: '#080808', ink: '#efede7', dim: '#8a8984', red: '#ff4a2e' };
export const a = (c: C, alpha: number): C => [c[0], c[1], c[2], c[3] * alpha];
// mix toward screen bg; keeps colour opaque so overlaps stay clean
export const fade = (c: C, k: number): C => [
  P.bg[0] + (c[0] - P.bg[0]) * k, P.bg[1] + (c[1] - P.bg[1]) * k, P.bg[2] + (c[2] - P.bg[2]) * k, 1,
];
export const mix = (x: C, y: C, k: number): C => [
  x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k, x[3] + (y[3] - x[3]) * k,
];
