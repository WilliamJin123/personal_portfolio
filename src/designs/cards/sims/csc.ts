// policy chatbot: the answer writes line by line; each cited span threads back to the directive paragraph it came from
import { GeoSim, SW, SH, ease, clamp } from '../../exhibits/sim';
import type { Draw2D } from '../../exhibits/draw2d';
import { P, fade, a } from '../../exhibits/palette';
import { bez, words } from './kit';

const CYCLE = 8.5, LX = 16, LW = 170, RX = 232, RW = 136, DOC = 46;
// answer lines: [cited span start, span length (0..1), source doc]
const LINES: [number, number, number][] = [[0.1, 0.4, 1], [0, 0, -1], [0.45, 0.35, 3], [0, 0, -1], [0.05, 0.3, 4], [0, 0, -1]];

export class Csc extends GeoSim {
  step(dt: number) { this.t += dt; }
  draw(d: Draw2D) {
    const t = this.t % CYCLE, k = Math.floor(this.t / CYCLE);
    const out = 1 - ease(clamp((t - 7.8) / 0.7));
    // question
    d.box(LX, 18, LW, 22, 1, P.faint);
    words(d, LX + 8, 27, LW - 40, 3 + k, P.mid);
    // directives: a column scrolling past (220+ of them)
    const scroll = (this.t * 6) % (DOC + 8);
    for (let i = -1; i < 6; i++) {
      const y = 14 + i * (DOC + 8) - scroll + (DOC + 8);
      if (y > SH || y + DOC < 0) continue;
      d.box(RX, y, RW, DOC, 1, P.hair);
      d.rect(RX + 8, y + 7, 30, 3, P.dim);
      for (let j = 0; j < 3; j++) d.rect(RX + 8, y + 16 + j * 8, RW - 24 - ((i + j) * 17) % 40, 2.5, P.faint);
    }
    // answer
    const docY = (src: number) => 14 + src * (DOC + 8) - scroll + DOC / 2;
    LINES.forEach(([s0, sl, src], i) => {
      const g = clamp((t - 0.6 - i * 0.75) / 0.7);
      if (g <= 0) return;
      const y = 58 + i * 16;
      words(d, LX, y, LW - (i % 3) * 18, i + k * 5, fade(P.mid, out), ease(g));
      if (src < 0 || g < 1) return;
      const x0 = LX + s0 * LW, x1 = x0 + sl * LW;
      const c = ease(clamp((t - 1.3 - i * 0.75) / 0.8)) * out;
      d.rect(x0, y + 5, (x1 - x0) * c, 1, P.red);
      d.rect(x1 + 2, y - 3, 4, 4, fade(P.red, c));
      // thread to the source paragraph, which lights
      const ty = docY(src);
      bez(d, [x1 + 6, y - 1], [x1 + 60, y - 1], [RX - 40, ty], [RX, ty], c, 1, a(P.red, 0.85));
      if (c > 0.95) { d.rect(RX, ty - DOC / 2, 2, DOC, fade(P.red, out)); d.box(RX, ty - DOC / 2, RW, DOC, 1, fade(P.redDim, out)); }
    });
    // citation panel strip
    d.rect(LX, SH - 28, LW, 1, P.hair);
    for (let i = 0; i < 3; i++) d.box(LX + i * 34, SH - 20, 28, 10, 1, fade(P.faint, clamp((t - 2 - i * 1.5) / 0.4) * out + 0.3));
    void SW;
  }
}
