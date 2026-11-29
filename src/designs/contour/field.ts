// loss landscape L(θ), θ = (x, y) in [-1, 1]²: bowl + Gaussian wells + plane-wave noise
// one source of truth: JS (descent) and GLSL (render) both read these constants

export const BOWL = { cx: 0.12, cy: -0.18, ax: 0.62, ay: 0.78 };
// [cx, cy, depth, sigma]
export const WELLS: [number, number, number, number][] = [
  [0.36, -0.5, 1.05, 0.3], // global
  [-0.52, -0.34, 0.5, 0.19],
  [0.56, 0.46, 0.46, 0.2],
  [-0.16, 0.2, 0.3, 0.14],
  [-0.62, 0.52, 0.26, 0.16],
];
// [kx, ky, phase, amp]
export const WAVES: [number, number, number, number][] = [
  [5.1, 2.3, 0.4, 0.034],
  [-3.2, 6.4, 1.9, 0.03],
  [7.3, -4.1, 2.7, 0.022],
  [-8.6, -2.2, 0.9, 0.02],
  [2.4, 9.7, 4.1, 0.016],
  [11.2, 5.3, 5.3, 0.012],
];

export const START: [number, number] = [0.9, 0.45];
export const ETA = 0.006;
export const BETA = 0.93;
export const STEPS = 200;

export function loss(x: number, y: number): number {
  const dx = x - BOWL.cx, dy = y - BOWL.cy;
  let f = BOWL.ax * dx * dx + BOWL.ay * dy * dy;
  for (const [cx, cy, d, s] of WELLS) {
    const qx = x - cx, qy = y - cy;
    f -= d * Math.exp(-(qx * qx + qy * qy) / (s * s));
  }
  for (const [kx, ky, ph, a] of WAVES) f += a * Math.sin(kx * x + ky * y + ph);
  return f;
}

export function grad(x: number, y: number): [number, number] {
  const dx = x - BOWL.cx, dy = y - BOWL.cy;
  let gx = 2 * BOWL.ax * dx, gy = 2 * BOWL.ay * dy;
  for (const [cx, cy, d, s] of WELLS) {
    const qx = x - cx, qy = y - cy, s2 = s * s;
    const e = d * Math.exp(-(qx * qx + qy * qy) / s2) * (2 / s2);
    gx += e * qx; gy += e * qy;
  }
  for (const [kx, ky, ph, a] of WAVES) {
    const c = a * Math.cos(kx * x + ky * y + ph);
    gx += c * kx; gy += c * ky;
  }
  return [gx, gy];
}

export interface Step { x: number; y: number; l: number; g: number }

// heavy-ball GD from START; true gradient steps, no shaping
export function descend(n = STEPS, eta = ETA, beta = BETA): Step[] {
  let [x, y] = START, vx = 0, vy = 0;
  const out: Step[] = [];
  for (let i = 0; i <= n; i++) {
    const [gx, gy] = grad(x, y);
    out.push({ x, y, l: loss(x, y), g: Math.hypot(gx, gy) });
    vx = beta * vx - eta * gx; vy = beta * vy - eta * gy;
    x += vx; y += vy;
  }
  return out;
}

// global minimum by grid search + polish
export function minimum(): { x: number; y: number; l: number } {
  let bx = 0, by = 0, bl = Infinity;
  for (let i = 0; i <= 200; i++) for (let j = 0; j <= 200; j++) {
    const x = -1.4 + 2.8 * i / 200, y = -1.4 + 2.8 * j / 200, l = loss(x, y);
    if (l < bl) { bl = l; bx = x; by = y; }
  }
  for (let k = 0; k < 400; k++) { const [gx, gy] = grad(bx, by); bx -= 0.01 * gx; by -= 0.01 * gy; }
  return { x: bx, y: by, l: loss(bx, by) };
}

const f = (n: number) => n.toFixed(5);
// GLSL of L(θ); wells/waves inlined from the arrays above
export const GLSL_LOSS = `
float L(vec2 p){
  vec2 d = p - vec2(${f(BOWL.cx)}, ${f(BOWL.cy)});
  float v = ${f(BOWL.ax)}*d.x*d.x + ${f(BOWL.ay)}*d.y*d.y;
  vec2 q;
${WELLS.map(([cx, cy, d, s]) => `  q = p - vec2(${f(cx)}, ${f(cy)}); v -= ${f(d)}*exp(-dot(q,q)/${f(s * s)});`).join('\n')}
${WAVES.map(([kx, ky, ph, a]) => `  v += ${f(a)}*sin(${f(kx)}*p.x + ${f(ky)}*p.y + ${f(ph)});`).join('\n')}
  return v;
}`;
