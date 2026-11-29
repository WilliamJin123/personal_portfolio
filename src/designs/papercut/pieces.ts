// hero cut-outs: tree, figure + tripod, telescope tube, rocket, crescent, stars, cloud
import { C, Piece, blob, circle, roundRect, star, xf, type P } from './paper';

export interface Cut { piece: Piece; ax: number; ay: number } // anchor in logical units

const S = 2.4; // canvas px per unit: crisp at dpr 2, scale ~1.1

export function tree(): Cut {
  const p = new Piece(110, 170, S, 14);
  // trunk + one branch
  p.cut([[50, 170], [62, 170], [58, 96], [70, 74], [66, 72], [55, 90], [53, 70], [49, 70], [52, 100]], C.bark, 0.8, 0.4);
  // canopy, three paper layers
  p.cut(blob(56, 66, 46, 7, 0.16, 3), C.mintD, 1.0);
  p.cut(blob(44, 60, 30, 6, 0.18, 5), C.mint, 0.9);
  p.cut(blob(70, 54, 26, 5, 0.18, 9), C.mint, 0.9);
  p.cut(blob(56, 40, 20, 5, 0.2, 11), C.mintL, 0.8);
  // two butter fruit
  p.cut(circle(38, 72, 3.6), C.butter, 0.5, 0.2);
  p.cut(circle(76, 70, 3.2), C.coral, 0.5, 0.2);
  return { piece: p, ax: 56, ay: 168 };
}

// figure + tripod; the tube is its own piece so it can turn
export const APEX: P = [70, 40]; // tripod head, logical
export function figure(): Cut {
  const p = new Piece(96, 104, S, 14);
  const ink = C.ink2;
  // tripod
  p.strip([[APEX[0], APEX[1] + 2], [58, 104]], ink, 2.6, 0.6, 'butt');
  p.strip([[APEX[0], APEX[1] + 2], [84, 104]], ink, 2.6, 0.6, 'butt');
  p.strip([[APEX[0], APEX[1] + 2], [72, 104]], ink, 2.2, 0.6, 'butt');
  p.cut(circle(APEX[0], APEX[1] + 1, 3.4), C.butter, 0.6, 0);
  // legs
  p.cut([[24, 74], [30, 74], [29, 104], [23, 104]], ink, 0.8, 0.2);
  p.cut([[33, 74], [39, 74], [40, 104], [34, 104]], ink, 0.8, 0.2);
  // coat, leaning toward the eyepiece
  p.cut([[22, 36], [40, 33], [47, 50], [46, 80], [17, 80], [19, 52]], C.lilacD, 1.0, 0.4);
  // arm to the tube
  p.strip([[39, 42], [50, 46], [58, 40]], C.lilacD, 5.5, 0.7);
  // head + cap
  p.cut(circle(40, 22, 9.5), ink, 0.9, 0.3);
  p.cut([[30, 21], [31, 13], [37, 9], [45, 10], [50, 17], [50, 20]], C.coral, 0.7, 0.2);
  p.cut(circle(34, 9, 3.2), C.butter, 0.5, 0.2);
  return { piece: p, ax: 31, ay: 104 };
}

// tube along +x, anchor = pivot on the tripod head
export function tube(): Cut {
  const p = new Piece(70, 22, S, 12);
  p.cut([[2, 8], [56, 3], [56, 19], [2, 14]], C.sky, 0.9, 0.3);
  p.cut([[54, 1], [68, 0], [68, 22], [54, 21]], C.coral, 0.9, 0.2);
  p.cut([[0, 6.5], [7, 6], [7, 16], [0, 15.5]], C.ink2, 0.6, 0);
  p.cut([[24, 5.5], [30, 5], [30, 17], [24, 16.5]], C.butter, 0.5, 0);
  return { piece: p, ax: 22, ay: 11 };
}

// rocket along +x, anchor = centre
export function rocket(): Cut {
  const p = new Piece(84, 44, S, 14);
  // flame
  p.cut([[14, 22], [2, 15], [6, 22], [0, 29]], C.butter, 0.5, 0.3);
  p.cut([[16, 22], [8, 18], [10, 22], [7, 26]], C.coral, 0.4, 0.2);
  // fins
  p.cut([[16, 14], [26, 15], [22, 2], [14, 4]], C.lilac, 0.7, 0.3);
  p.cut([[16, 30], [26, 29], [22, 42], [14, 40]], C.lilac, 0.7, 0.3);
  // body
  const body: P[] = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24, x = 16 + t * 66, w = 10.5 * Math.pow(Math.sin(Math.PI * (0.08 + t * 0.92)), 0.7); body.push([x, 22 - w]); }
  for (let i = 24; i >= 0; i--) { const t = i / 24, x = 16 + t * 66, w = 10.5 * Math.pow(Math.sin(Math.PI * (0.08 + t * 0.92)), 0.7); body.push([x, 22 + w]); }
  p.cut(body, C.coral, 1.0, 0.3);
  p.cut([[64, 14], [70, 16], [70, 28], [64, 30]], C.cream, 0.5, 0.2);
  p.cut(circle(46, 22, 6.2), C.cream, 0.6, 0.2);
  p.cut(circle(46, 22, 3.8), C.skyD, 0.4, 0.1);
  return { piece: p, ax: 44, ay: 22 };
}

export function crescent(): Cut {
  const p = new Piece(120, 120, S * 0.9, 16);
  const m = new Piece(120, 120, S * 0.9, 16);
  m.cut(circle(60, 60, 56), C.butter, 0, 0.7);
  m.hole(circle(84, 40, 50), 0.6);
  p.stamp(m, 0, 0, 1.4);
  return { piece: p, ax: 60, ay: 60 };
}

export function sparkle(kind: number): Cut {
  const p = new Piece(30, 30, S, 10);
  if (kind === 0) p.cut(star(15, 15, 15, 4.2, 4), C.butter, 0.8, 0.25);
  else if (kind === 1) p.cut(star(15, 15, 14, 6.2, 5), C.butterL, 0.8, 0.25);
  else p.cut(star(15, 15, 12, 3.6, 4, -Math.PI / 4 - Math.PI / 2), C.cream, 0.7, 0.2);
  return { piece: p, ax: 15, ay: 15 };
}

export function cloud(seed: number): Cut {
  const p = new Piece(170, 60, S * 0.8, 14);
  p.cut(xf(blob(0, 0, 1, 5, 0.25, seed), 60, 30, 0, 26), C.cream, 0.9, 0.5);
  p.cut(roundRect(14, 34, 148, 24, 12), C.cream, 0.9, 0.5);
  p.cut(blob(108, 30, 24, 5, 0.2, seed + 3), C.cream, 0.9, 0.5);
  return { piece: p, ax: 85, ay: 30 };
}
