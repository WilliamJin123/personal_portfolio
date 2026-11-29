// Solana Swift SDK: X25519 deeplink handshake; public keys cross, the wallet key never leaves; wallets plug in by protocol
import { GeoSim, SW, SH, ease, clamp } from '../../exhibits/sim';
import type { Draw2D } from '../../exhibits/draw2d';
import { P, fade, a } from '../../exhibits/palette';
import { bez, bezAt, key } from './kit';

const CYCLE = 9;
const AX = 22, AW = 96, BX = 262, BW = 100, TOP = 58, BH = 116;

export class Solana extends GeoSim {
  step(dt: number) { this.t += dt; }
  draw(d: Draw2D) {
    const t = this.t % CYCLE, n = Math.floor(this.t / CYCLE);
    const ph = (a0: number, a1: number) => clamp((t - a0) / (a1 - a0));
    // app
    d.box(AX, TOP, AW, BH, 1, P.faint);
    d.rect(AX, TOP + 14, AW, 1, P.hair);
    d.rect(AX + 8, TOP + 6, 30, 3, P.dim);
    for (let i = 0; i < 4; i++) d.rect(AX + 10, TOP + 30 + i * 12, 56 - i * 9, 3, P.hair);
    // wallet slot: three wallets take turns (protocol conformance)
    d.box(BX, TOP, BW, BH, 1, P.faint);
    d.rect(BX, TOP + 14, BW, 1, P.hair);
    for (let i = 0; i < 3; i++) d.rect(BX + 8 + i * 12, TOP + 5, 8, 5, i === n % 3 ? P.mid : P.hair);
    const sw = ease(ph(0, 0.6)) * (1 - ease(ph(8.4, 9)));
    const wy = TOP + 26 + (1 - sw) * 10, wk = sw;
    d.box(BX + 10, wy, BW - 20, 64, 1, fade(P.dim, wk));
    // wallet secret key: stays inside, behind a hairline lock
    key(d, BX + 26, wy + 20, 1, fade(P.red, wk));
    d.box(BX + 18, wy + 10, 44, 20, 1, fade(P.redDim, wk));
    for (let i = 0; i < 3; i++) d.rect(BX + 18, wy + 40 + i * 7, 50 - i * 12, 2, fade(P.hair, wk * 2));
    // handshake arcs
    const p0: [number, number] = [AX + AW, TOP + 36], p3: [number, number] = [BX, TOP + 36];
    const q0: [number, number] = [BX, TOP + 82], q3: [number, number] = [AX + AW, TOP + 82];
    const up = [p0, [AX + AW + 50, TOP - 6], [BX - 50, TOP - 6], p3] as const;
    const dn = [q0, [BX - 50, TOP + 124], [AX + AW + 50, TOP + 124], q3] as const;
    bez(d, ...up, 1, 1, P.hair); bez(d, ...dn, 1, 1, P.hair);
    // 1: app public key out by deeplink; 2: wallet public key back
    const k1 = ease(ph(0.8, 2.2)), k2 = ease(ph(2.6, 4));
    bez(d, ...up, k1, 1.3, P.mid); bez(d, ...dn, k2, 1.3, P.mid);
    if (k1 > 0 && k1 < 1) { const [x, y] = bezAt(...up, k1); d.disc(x, y, 3, P.ink); }
    if (k2 > 0 && k2 < 1) { const [x, y] = bezAt(...dn, k2); d.disc(x, y, 3, P.ink); }
    // ephemeral app key
    key(d, AX + 14, TOP + 98, 0.9, fade(P.mid, ph(0.2, 0.6)));
    // 3: both sides derive the same secret; sealed channel opens
    const s = ease(ph(4.2, 5));
    if (s > 0) {
      d.disc(AX + AW - 12, TOP + 98, 4 * s, P.red);
      d.disc(BX + BW - 14, wy + 54, 3.5 * s, fade(P.red, wk));
      const cy = SH / 2 + 4;
      d.dash(AX + AW, cy, BX, cy, 1, 4, 3, a(P.red, 0.8 * s), this.t * 14);
      // signed requests over the channel
      for (let i = 0; i < 3; i++) {
        const u = (t - 5 - i * 0.7) / 1.6; if (u <= 0 || u >= 1 || t > 8.4) continue;
        const x = i % 2 ? BX - ease(u) * (BX - AX - AW) : AX + AW + ease(u) * (BX - AX - AW);
        d.rect(x - 4, cy - 3, 8, 6, P.red);
      }
    }
    // labels as bars
    d.rect(AX, TOP + BH + 12, 24, 3, P.dim); d.rect(BX, TOP + BH + 12, 34, 3, P.dim);
    d.rect(SW / 2 - 16, 22, 32, 3, fade(P.dim, ph(0.8, 1.2))); d.rect(SW / 2 - 16, SH - 22, 32, 3, fade(P.dim, ph(2.6, 3)));
  }
}
