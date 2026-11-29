// usage: node tools/dayseq.mjs <slow|fade|even> <out> <pool>
// day clip re-cut from public/seq/open (source 4K no longer served): frames interpolated 4x (mci), retimed so clouds get more scroll, phone crop m/
// pool: work dir; src/ (decoded frames) and i/ (interpolated) are kept between runs
import sharp from '/Users/williamjin/Documents/personal_portfolio/node_modules/sharp/lib/index.js';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

const [mode, out, pool] = process.argv.slice(2);
const SRC = 'public/seq/open', N = 140, W = 1920, H = 1080, WM = 608, OUT = 260, q = 44, qm = 40;
const src = join(pool, 'src'), ip = join(pool, 'i');
if (!existsSync(join(src, '139.png'))) {
  mkdirSync(src, { recursive: true });
  for (let i = 0; i < N; i += 10) await Promise.all(Array.from({ length: Math.min(10, N - i) }, (_, k) => { const n = String(i + k).padStart(3, '0'); return sharp(`${SRC}/${n}.avif`).png().toFile(`${src}/${n}.png`); }));
}
if (!existsSync(ip)) {
  mkdirSync(ip);
  execFileSync('/opt/homebrew/bin/ffmpeg', ['-v', 'error', '-framerate', '12', '-i', `${src}/%03d.png`, '-vf', 'minterpolate=fps=48:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1', `${ip}/%04d.png`]);
}
const P = readdirSync(ip).filter((f) => f.endsWith('.png')).sort();
console.log('pool', P.length);

// u (scroll 0..1) -> s (clip 0..1); clouds end near s .29, tilt to sky by s .55
const lerpK = (k, u) => { for (let j = 1; j < k.length; j++) if (u <= k[j][0]) { const [u0, s0] = k[j - 1], [u1, s1] = k[j]; return s0 + ((s1 - s0) * (u - u0)) / (u1 - u0); } return k[k.length - 1][1]; };
const ss = (t) => t * t * (3 - 2 * t);
// plan entry: [s] or [sA, sB, t] (blend)
const plan = [];
for (let i = 0; i < OUT; i++) {
  const u = i / (OUT - 1);
  if (mode === 'slow') plan.push([lerpK([[0, 0], [0.5, 0.29], [0.7, 0.55], [1, 1]], u)]);
  else if (u < 0.52) plan.push([lerpK([[0, 0], [0.52, 0.27]], u)]);
  else if (u < 0.72) { const t = (u - 0.52) / 0.2; plan.push([0.27 + 0.03 * t, 0.58 + 0.02 * t, ss(t)]); } // clouds fade into the meteor sky; tilt frames skipped
  else plan.push([lerpK([[0.72, 0.6], [1, 1]], u)]);
}
// s -> the two pool frames around it and the blend (rounding stepped 1 or 2 pool frames: a beat every ~9 frames)
// even (b25): whole pool steps, so every frame is a real mci frame (sharp) and each step moves the same; only the dissolve blends
//   clouds pool 0..149 step 1 | dissolve 20: A 150..169 step 1, B 320..331 | tail 334..550 step 3
if (mode === 'even') {
  plan.length = 0; const L = P.length - 1, sp = (i) => i / L;
  for (let i = 0; i < 150; i++) plan.push([sp(i)]);
  for (let j = 1; j <= 20; j++) { const t = j / 21; plan.push([sp(149 + j), sp(320 + 11 * t), ss(t)]); }
  for (let i = 334; i <= L - 2; i += 3) plan.push([sp(i)]);
}
const at = (s) => { let x = Math.min(1, Math.max(0, s)) * (P.length - 1); if (Math.abs(x - Math.round(x)) < 1e-3) x = Math.round(x); const a = Math.floor(x), b = Math.min(P.length - 1, a + 1); return [join(ip, P[a]), join(ip, P[b]), x - a]; };
// phone crop pans with the shot (the old focus .4 -> .78)
const crop = (buf, s) => { const l = Math.round(Math.min(W - WM, Math.max(0, (0.4 + 0.38 * s) * W - WM / 2))); return sharp(buf, { raw: { width: W, height: H, channels: 3 } }).extract({ left: l, top: 0, width: WM, height: H }); };
const raw = async (f) => (await sharp(f).resize(W, H).removeAlpha().raw().toBuffer());
const lerpB = (a, b, t) => { if (t < 1e-3) return a; const o = Buffer.allocUnsafe(a.length); for (let k = 0; k < a.length; k++) o[k] = a[k] + (b[k] - a[k]) * t; return o; };
const sample = async (s) => { const [fa, fb, t] = at(s); return t < 1e-3 ? raw(fa) : lerpB(...(await Promise.all([raw(fa), raw(fb)])), t); };
const frame = async (p) => (p.length === 1 ? sample(p[0]) : lerpB(...(await Promise.all([sample(p[0]), sample(p[1])])), p[2]));

rmSync(out, { recursive: true, force: true }); mkdirSync(`${out}/m`, { recursive: true });
let tl = 0, tm = 0;
for (let i = 0; i < plan.length; i += 8) {
  await Promise.all(plan.slice(i, i + 8).map(async (p, j) => {
    const n = String(i + j).padStart(3, '0'), f = await frame(p), s = p.length === 1 ? p[0] : p[0] + (p[1] - p[0]) * p[2];
    await sharp(f, { raw: { width: W, height: H, channels: 3 } }).avif({ quality: q, effort: 5 }).toFile(`${out}/${n}.avif`);
    await crop(f, s).avif({ quality: qm, effort: 5 }).toFile(`${out}/m/${n}.avif`);
    tl += statSync(`${out}/${n}.avif`).size; tm += statSync(`${out}/m/${n}.avif`).size;
  }));
}
console.log(out, plan.length, 'frames', (tl / 1e6).toFixed(1), 'MB desktop', (tm / 1e6).toFixed(1), 'MB phone');
