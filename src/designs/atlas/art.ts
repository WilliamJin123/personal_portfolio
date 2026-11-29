// engraved horizon figures, built at render time (SSR). ground at y = 0, up is -y, units = CSS px
function rng(seed: number) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const f = (n: number) => n.toFixed(1);

// bare tree: tapered outlined limbs, hairline twigs, stippled buds
export function tree(seed = 4) {
  const R = rng(seed);
  const outl: string[] = [], bark: string[] = [];
  const twig: Record<string, string[]> = {};
  const buds: string[] = [];
  function br(x: number, y: number, ang: number, len: number, w: number, d: number) {
    const bend = (R() - 0.5) * 0.25;
    const ex = x + Math.sin(ang) * len, ey = y - Math.cos(ang) * len;
    const mx = x + Math.sin(ang + bend) * len * 0.5, my = y - Math.cos(ang + bend) * len * 0.5;
    const w2 = w * 0.66;
    if (w > 1.5) {
      const nx = Math.cos(ang), ny = Math.sin(ang);
      const p = [[x - nx * w / 2, y - ny * w / 2], [mx - nx * (w + w2) / 4, my - ny * (w + w2) / 4], [ex - nx * w2 / 2, ey - ny * w2 / 2], [ex + nx * w2 / 2, ey + ny * w2 / 2], [mx + nx * (w + w2) / 4, my + ny * (w + w2) / 4], [x + nx * w / 2, y + ny * w / 2]];
      outl.push(`M${f(p[0][0])} ${f(p[0][1])}Q${f(p[1][0])} ${f(p[1][1])} ${f(p[2][0])} ${f(p[2][1])}L${f(p[3][0])} ${f(p[3][1])}Q${f(p[4][0])} ${f(p[4][1])} ${f(p[5][0])} ${f(p[5][1])}Z`);
      // bark: short strokes along the limb, one side (shade)
      const n = Math.floor(len / 2.4);
      for (let i = 1; i < n; i++) {
        const u = i / n, cx = x + (ex - x) * u, cy = y + (ey - y) * u, ww = w + (w2 - w) * u;
        const o = (R() * 0.5 + 0.1) * ww;
        bark.push(`M${f(cx + nx * (ww / 2 - 0.4))} ${f(cy + ny * (ww / 2 - 0.4))}L${f(cx + nx * (ww / 2 - o))} ${f(cy + ny * (ww / 2 - o))}`);
      }
    } else {
      const k = w > 1.0 ? '0.9' : w > 0.7 ? '0.7' : '0.5';
      (twig[k] ??= []).push(`M${f(x)} ${f(y)}Q${f(mx)} ${f(my)} ${f(ex)} ${f(ey)}`);
    }
    if (d === 0) { for (let i = 0; i < 2; i++) buds.push(`M${f(ex + (R() - 0.5) * 3)} ${f(ey + (R() - 0.5) * 3)}h0`); return; }
    // leader + 1-2 laterals: apical dominance, oval crown
    const lean = ang * 0.78 + (R() - 0.5) * 0.22;
    br(ex, ey, lean, len * (0.76 + R() * 0.1), Math.max(0.5, w * 0.74), d - 1);
    const side = R() < 0.5 ? -1 : 1, nL = d > 1 && R() < 0.45 ? 2 : 1;
    for (let j = 0; j < nL; j++) {
      const s = j === 0 ? side : -side;
      br(ex, ey, ang * 0.6 + s * (0.62 + R() * 0.34), len * (0.6 + R() * 0.14), Math.max(0.5, w * 0.56), d - 1);
    }
  }
  br(0, 0, -0.03, 30, 6.4, 7);
  return { outl: outl.join(''), bark: bark.join(''), twig, buds: buds.join('') };
}

// grass tufts and ground stipple along the horizon
export function tufts(seed = 9, from = -60, to = 80) {
  const R = rng(seed); const p: string[] = [];
  for (let x = from; x < to; x += 2 + R() * 4) {
    const h = 1.5 + R() * 3.5, l = (R() - 0.5) * 2.4;
    p.push(`M${f(x)} 0.5q${f(l * 0.4)} ${f(-h * 0.6)} ${f(l)} ${f(-h)}`);
  }
  return p.join('');
}
