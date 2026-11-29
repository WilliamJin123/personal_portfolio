// usage: node tools/seq.mjs <clip> <outdir> [--every 2] [--from 0] [--width 1920] [--q 50] [--reverse] [--grade]
// clip -> numbered avif frames (000.avif ..) for the scroll-scrubbed backdrop; prints count + size
import sharp from '/Users/williamjin/Documents/personal_portfolio/node_modules/sharp/lib/index.js';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [clip, out, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf(`--${k}`); return i < 0 ? d : rest[i + 1]; };
const every = +opt('every', 2), from = +opt('from', 0), width = +opt('width', 1920), q = +opt('q', 50);
const reverse = rest.includes('--reverse');
// youtube's sdr copy of the hdr trailer runs dark and flat; matched to the toho sdr trailer
const grade = rest.includes('--grade') ? "curves=all='0/0 0.25/0.33 0.6/0.72 1/1',eq=saturation=1.18," : '';

const tmp = mkdtempSync(join(tmpdir(), 'seq-'));
execFileSync('/opt/homebrew/bin/ffmpeg', ['-v', 'error', '-i', clip, '-vf', `${grade}select='not(mod(n\\,${every}))'`, '-fps_mode', 'vfr', '-q:v', '1', `${tmp}/%04d.jpg`]);
let fs = readdirSync(tmp).filter((f) => f.endsWith('.jpg')).sort().slice(from); // from: in output frames, before reverse
if (reverse) fs = fs.reverse();
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
let tot = 0;
await Promise.all(fs.map(async (f, i) => {
  const o = `${out}/${String(i).padStart(3, '0')}.avif`;
  await sharp(`${tmp}/${f}`).resize(width).avif({ quality: q, effort: 5 }).toFile(o);
  tot += statSync(o).size;
}));
rmSync(tmp, { recursive: true, force: true });
console.log(out, fs.length, 'frames', (tot / 1e6).toFixed(1), 'MB');
