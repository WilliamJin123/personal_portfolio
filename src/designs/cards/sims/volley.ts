// VolleyClip: a plain-English query; the match VOD streams past; matching plays are marked by timestamp and lifted out as clips
import { GeoSim, SW, SH, ease, clamp } from '../../exhibits/sim';
import type { Draw2D } from '../../exhibits/draw2d';
import { P, fade } from '../../exhibits/palette';
import { words } from './kit';

const FW = 46, FH = 34, SY = 92, SPEED = 26, HIT = 5; // every 5th frame is a play of that player
const CLIP_W = 40, CLIP_Y = 172, MAXC = 8;

export class Volley extends GeoSim {
  step(dt: number) { this.t += dt; }
  frame(d: Draw2D, x: number, y: number, i: number, k: number) {
    d.box(x, y, FW - 4, FH, 1, fade(P.faint, k));
    // court: net, floor line, ball arc
    d.rect(x + 4, y + FH - 8, FW - 12, 1, fade(P.hair, k * 2));
    d.rect(x + (FW - 4) / 2, y + 12, 1, FH - 20, fade(P.dim, k));
    const u = ((i * 37) % 10) / 10, bx = x + 6 + u * (FW - 16), by = y + 8 + Math.abs(Math.sin(u * 3)) * 10;
    d.disc(bx, by, 1.8, fade(P.mid, k));
  }
  draw(d: Draw2D) {
    // query bar
    d.box(16, 18, SW - 32, 24, 1, P.faint);
    const qt = clamp((this.t % 30) / 1.6);
    words(d, 26, 28, 170, 9, P.ink, ease(qt));
    d.rect(SW - 52, 24, 26, 12, P.red);
    // strip + sprockets
    const off = this.t * SPEED, first = Math.floor(off / FW) - 1, scan = SW * 0.62;
    d.rect(0, SY - 10, SW, 1, P.hair); d.rect(0, SY + FH + 9, SW, 1, P.hair);
    for (let i = first; i < first + SW / FW + 3; i++) {
      const x = i * FW - off;
      for (const sy of [SY - 6, SY + FH + 3]) { d.rect(x + 4, sy, 6, 3, P.hair); d.rect(x + 24, sy, 6, 3, P.hair); }
      const hit = i % HIT === 2, past = x + FW / 2 < scan;
      this.frame(d, x, SY, i, hit && past ? 1 : 0.7);
      if (hit && past) { d.box(x - 1, SY - 1, FW - 2, FH + 2, 1.4, P.red); d.rect(x, SY + FH + 16, 2, 6, P.red); }
    }
    // scan head: where timestamps return
    d.rect(scan, SY - 18, 1, FH + 36, P.mid);
    d.tri(scan - 3, SY - 22, scan + 3, SY - 22, scan, SY - 17, P.mid);
    // ruler
    for (let i = 0; i < SW; i += 12) d.rect(i - (off % 12), SY + FH + 26, 1, i % 48 ? 2 : 4, P.faint);
    // cut clips: each hit lifts from the scan head into the row (lossless stream copy)
    const hits = Math.floor((off + scan) / FW / HIT);
    const n = hits % MAXC;
    for (let c = 0; c < n; c++) {
      const x = 16 + c * (CLIP_W + 4);
      d.box(x, CLIP_Y, CLIP_W, 28, 1, P.mid);
      d.rect(x + 4, CLIP_Y + 22, CLIP_W - 8, 1, P.hair);
      d.disc(x + 6, CLIP_Y + 6, 1.6, P.red);
    }
    // in flight: from the strip down to the next slot
    const f = ((off + scan) / FW / HIT) % 1, g = ease(clamp(f / 0.5));
    if (g < 1) {
      const sx = scan - FW / 2, tx = 16 + n * (CLIP_W + 4);
      const x = sx + (tx - sx) * g, y = SY + (CLIP_Y - SY) * g;
      d.box(x, y, CLIP_W, 28 + (FH - 28) * (1 - g), 1.2, P.red);
    }
    void SH;
  }
}
