// Batch: a recipe forks into two variants; the three-way merge folds them back; the clashing line is rewritten, never thrown
import { GeoSim, SW, ease, clamp } from '../../exhibits/sim';
import type { Draw2D } from '../../exhibits/draw2d';
import { P, fade } from '../../exhibits/palette';
import { bez } from './kit';

const CYCLE = 8, Y0 = 62, DY = 30;
// ingredient rows: base width, ours delta, theirs delta (both = clash)
const ROWS: [number, number, number][] = [[52, 0, 0], [38, 14, 0], [60, 0, -18], [44, 10, -12], [30, 0, 0], [48, 0, 8]];

export class Batch extends GeoSim {
  step(dt: number) { this.t += dt; }
  draw(d: Draw2D) {
    const t = this.t % CYCLE, ph = (a0: number, a1: number) => clamp((t - a0) / (a1 - a0));
    const out = 1 - ease(ph(7.4, 8));
    // version graph: base -> ours (up) / theirs (down) -> merged
    const bx = 30, mx = 190;
    d.rect(14, Y0, 10, 1, P.hair);
    d.disc(bx, Y0, 4, P.ink);
    const lane = (dir: number, g: number, c: [number, number, number, number]) => {
      bez(d, [bx, Y0], [bx + 20, Y0], [bx + 20, Y0 + dir * DY], [bx + 44, Y0 + dir * DY], ease(clamp(g * 3)), 1.2, c);
      const x1 = bx + 44 + (mx - 44 - bx - 44) * ease(clamp(g * 3 - 1));
      if (g > 1 / 3) d.rect(bx + 44, Y0 + dir * DY - 0.6, x1 - bx - 44, 1.2, c);
      for (let i = 0; i < 2; i++) if (g > 0.45 + i * 0.25) { const x = bx + 66 + i * 38; d.disc(x, Y0 + dir * DY, 3.2, P.bg); d.ring(x, Y0 + dir * DY, 3.4, 1.2, c); }
    };
    lane(-1, ph(0.3, 1.8) * out, fade(P.mid, out)); lane(1, ph(0.6, 2.1) * out, fade(P.dim, out));
    const m = ease(ph(2.4, 3.2)) * out;
    if (m > 0) {
      bez(d, [mx - 44, Y0 - DY], [mx - 20, Y0 - DY], [mx - 20, Y0], [mx, Y0], m, 1.2, P.mid);
      bez(d, [mx - 44, Y0 + DY], [mx - 20, Y0 + DY], [mx - 20, Y0], [mx, Y0], m, 1.4, P.red);
      if (m > 0.9) { d.ring(mx, Y0, 5.5, 1.2, P.red); d.disc(mx, Y0, 2.2, P.red); }
    }
    // recipe columns: base | ours | theirs | merged
    const cols = [14, 104, 194, 284], top = 122, rh = 17;
    cols.forEach((x, ci) => {
      const show = ci === 3 ? ph(3.2, 4) : ci === 0 ? 1 : ph(0.6 + ci * 0.4, 1.4 + ci * 0.4);
      d.rect(x, top - 12, 22, 3, fade(ci === 3 ? P.red : P.dim, show * out + 0.15));
      ROWS.forEach(([w, o, th], ri) => {
        const y = top + ri * rh;
        let ww = w, c = P.faint;
        if (ci === 1 && o) { ww = w + o; c = P.mid; }
        if (ci === 2 && th) { ww = w + th; c = P.mid; }
        if (ci === 3) {
          const g = ease(clamp((t - 3.4 - ri * 0.35) / 0.4)) * out; if (g <= 0) return;
          const clash = o !== 0 && th !== 0;
          ww = w + o + th; c = clash ? P.red : o || th ? P.mid : P.dim;
          d.rect(x, y, ww * g, 4, c);
          if (clash && g > 0.9) { d.rect(x - 6, y, 2, 4, P.red); d.rect(x + ww + 4, y, 10, 1, P.redDim); }
          return;
        }
        d.rect(x, y, ww * clamp(show * 1.2), 4, fade(c, out * 0.8 + 0.2));
        if ((ci === 1 && o) || (ci === 2 && th)) d.rect(x - 6, y, 2, 4, fade(P.mid, show * out));
      });
    });
    d.rect(cols[3] - 12, top - 14, 1, ROWS.length * rh + 10, P.hair);
    void SW;
  }
}
