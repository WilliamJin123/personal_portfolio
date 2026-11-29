// horizon silhouettes as SVG path data. local units: ground y=0, up = -y, ~1 unit = 1 px at 800 px tall
const r1 = (n: number) => Math.round(n * 100) / 100;
const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// bare tree: recursive forks; one path per depth so widths taper
export function tree(seed = 4, depth = 7) {
  const r = rng(seed);
  const levels: string[] = Array.from({ length: depth + 1 }, () => '');
  const grow = (x: number, y: number, ang: number, len: number, d: number) => {
    const bend = (r() - 0.5) * 0.3;
    const mx = x + Math.sin(ang) * len * 0.5, my = y - Math.cos(ang) * len * 0.5;
    const a2 = ang + bend;
    const ex = mx + Math.sin(a2) * len * 0.5, ey = my - Math.cos(a2) * len * 0.5;
    levels[d] += `M${r1(x)} ${r1(y)}Q${r1(mx)} ${r1(my)} ${r1(ex)} ${r1(ey)}`;
    if (d >= depth) return;
    if (d >= 3 && r() < 0.12) return; // some limbs stop short
    const n = d === 0 ? 3 : r() < 0.28 ? 3 : 2;
    const lift = d < 2 ? 0.35 : d < 4 ? 0.15 : -0.05; // pull to vertical, less with depth
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      const spread = (d === 0 ? 0.95 : 0.7 + r() * 0.4) * (d < 2 ? 1 : 1.15);
      let na = a2 + t * spread + (r() - 0.5) * 0.35;
      na -= na * lift;
      const f = d === 0 ? 0.62 + r() * 0.18 : 0.58 + r() * 0.3;
      grow(ex, ey, na, len * f, d + 1);
    }
  };
  grow(0, 0, 0.03, 34, 0);
  return levels;
}
export const TREE_W = [3.2, 2.1, 1.5, 1.05, 0.8, 0.62, 0.5, 0.42];

// small far spruce: jagged tiers
export function spruce(h: number, seed: number) {
  const r = rng(seed); const tiers = Math.max(4, Math.round(h / 3.2));
  let left = '', right = '';
  for (let i = 0; i < tiers; i++) {
    const t0 = i / tiers, t1 = (i + 1) / tiers;
    const y0 = -h * (1 - t0 * 0.92), y1 = -h * (1 - t1 * 0.92);
    const w = (h * 0.34) * (0.25 + t1 * 0.75) * (0.85 + r() * 0.3);
    right += `L${r1(w)} ${r1(y1)}L${r1(w * 0.42)} ${r1(y1 - 0.6)}`;
    left = `L${r1(-w * 0.42)} ${r1(y1 - 0.6)}L${r1(-w)} ${r1(y1)}` + left;
  }
  return `M0 ${r1(-h)}${right}L${r1(h * 0.05)} 0L${r1(-h * 0.05)} 0${left}Z`;
}

// observer in a long coat, leaning to the eyepiece; faces +x
export const FIGURE =
  'M2.6 -46.2C4.4 -46.4 5.6 -45 5.5 -43.2C5.4 -41.8 4.7 -40.9 4.1 -40.5L4.4 -39.2' + // head, jaw
  'L7.9 -37.6L11.6 -37.3L11.8 -36.1L8.2 -35.6L5.6 -35.9' + // forearm to eyepiece
  'L5.2 -30L6.4 -14.2L3.7 -13.8L3.3 -0.4L5.6 0L5.6 0.6L1.6 0.6L1.2 -12.8' + // coat front, near leg
  'L0.2 -12.8L-0.6 -0.4L1.2 0L1.2 0.6L-2.6 0.6L-2.4 -13.4' + // far leg
  'L-4.6 -13.6L-3.6 -24L-3.2 -33.6C-3 -36.4 -1.6 -38 0.2 -38.6L0.9 -40.6C0.2 -41.6 0 -42.8 0.3 -44C0.7 -45.4 1.5 -46.1 2.6 -46.2Z';

// refractor on a tripod. pivot at (0,0) of tube group; tripod hangs below the pivot
export const TUBE = {
  // tube along +x, eyepiece at -x end
  body: 'M-9 -1.5L19 -1.9L19 1.9L-9 1.5Z',
  shield: 'M19 -2.5L27 -2.6L27 2.6L19 2.5Z',
  ep: 'M-13.5 -1L-9 -1.1L-9 1.1L-13.5 1Z',
  diag: 'M-13.5 -1L-15.5 -1L-15.5 -5.4L-13.5 -5.4Z',
  finder: 'M2 -3.4L10 -3.6L10 -2.1L2 -2.1Z',
};
export const TRIPOD = 'M0 3L-10.5 46M0 3L11 46M0 3L2.2 46';
export const TRIPOD_HEAD = 'M-2.2 0L2.2 0L1.4 4.2L-1.4 4.2Z';

// rocket, nose along +x; linework
export const ROCKET = {
  body: 'M14 0C11 -3.1 5 -3.7 -7 -3.4L-7 3.4C5 3.7 11 3.1 14 0Z',
  fin: 'M-2.5 -3.5L-9.5 -8L-7.2 -3.4ZM-2.5 3.5L-9.5 8L-7.2 3.4Z',
  nozzle: 'M-7 -2.2L-9.6 -2.8L-9.6 2.8L-7 2.2Z',
  band: 'M6.4 -3.2L6.4 3.2',
};
