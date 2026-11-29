// usage: node tools/reel.mjs <spec.json>
// shots -> one crossfaded avif sequence for the whole-page scroll film: <out>/NNN.avif (16:9) + <out>/m/NNN.avif (9:16 phone crop)
// spec: { out, poster?, width=1920, q=45, qm=40, xf=10, shots: [{ src, from, to, n, crop?, vf?, fx=0.5 }] }
import sharp from '/Users/williamjin/Documents/personal_portfolio/node_modules/sharp/lib/index.js';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, mkdirSync, rmSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const spec = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const { out, poster, width: W = 1920, q = 45, qm = 40, xf = 10, shots } = spec;
const H = Math.round((W * 9) / 16), HM = 1080, WM = Math.round((HM * 9) / 16);
const tmp = mkdtempSync(join(tmpdir(), 'reel-'));

// cover crop of a raw frame around fx (fy centre)
const cover = (file, w, h, fx) => sharp(file).resize({ height: h }).toBuffer({ resolveWithObject: true }).then(async ({ data, info }) => {
  let img = sharp(data);
  if (info.width < w) return img.resize(w, h, { fit: 'cover' }).removeAlpha().raw().toBuffer();
  const left = Math.round(Math.min(info.width - w, Math.max(0, fx * info.width - w / 2)));
  return img.extract({ left, top: 0, width: w, height: h }).removeAlpha().raw().toBuffer();
});

// per shot: n evenly spaced frames, 1080 tall
const seqs = [];
for (const [i, s] of shots.entries()) {
  const d = join(tmp, String(i)); mkdirSync(d);
  const vf = [s.crop && `crop=${s.crop}`, s.vf, `fps=${s.n}/${s.to - s.from}`, 'scale=-2:1080:flags=lanczos'].filter(Boolean).join(',');
  execFileSync('/opt/homebrew/bin/ffmpeg', ['-v', 'error', '-ss', String(s.from), '-to', String(s.to), '-i', s.src, '-an', '-vf', vf, '-q:v', '1', `${d}/%04d.jpg`]);
  seqs.push(readdirSync(d).sort().slice(0, s.n).map((f) => ({ f: join(d, f), fx: s.fx ?? 0.5 })));
  console.log('shot', i, seqs[i].length);
}

// plan: the last xf frames of a shot overlap the first xf of the next
const plan = [];
seqs.forEach((sq, i) => {
  const head = i ? xf : 0, tail = i < seqs.length - 1 ? xf : 0;
  for (let k = head; k < sq.length - tail; k++) plan.push([sq[k]]);
  if (!tail) return;
  for (let k = 0; k < xf; k++) { const t0 = (k + 1) / (xf + 1); plan.push([sq[sq.length - xf + k], seqs[i + 1][k], t0 * t0 * (3 - 2 * t0)]); }
});
const blend = (a, b, t) => { const o = Buffer.allocUnsafe(a.length); for (let k = 0; k < a.length; k++) o[k] = a[k] + (b[k] - a[k]) * t; return o; };
const raw = async ([a, b, t], w, h) => { const x = await cover(a.f, w, h, a.fx); return b ? blend(x, await cover(b.f, w, h, b.fx), t) : x; };

rmSync(out, { recursive: true, force: true }); mkdirSync(`${out}/m`, { recursive: true });
let tl = 0, tm = 0;
for (let i = 0; i < plan.length; i += 8) {
  await Promise.all(plan.slice(i, i + 8).map(async (p, j) => {
    const f = { L: await raw(p, W, H), M: await raw(p, WM, HM) };
    const n = String(i + j).padStart(3, '0');
    await sharp(f.L, { raw: { width: W, height: H, channels: 3 } }).avif({ quality: q, effort: 5 }).toFile(`${out}/${n}.avif`);
    await sharp(f.M, { raw: { width: WM, height: HM, channels: 3 } }).avif({ quality: qm, effort: 5 }).toFile(`${out}/m/${n}.avif`);
    tl += statSync(`${out}/${n}.avif`).size; tm += statSync(`${out}/m/${n}.avif`).size;
  }));
}
if (poster) await sharp(await raw(plan[0], W, H), { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 86 }).toFile(poster);
rmSync(tmp, { recursive: true, force: true });
console.log(out, plan.length, 'frames', (tl / 1e6).toFixed(1), 'MB desktop', (tm / 1e6).toFixed(1), 'MB phone');
