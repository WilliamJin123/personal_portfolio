// public/resume.pdf -> public/resume-preview.webp (CV sheet image); run after `npm run resume`. Needs poppler (pdftoppm).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const dir = mkdtempSync(join(tmpdir(), 'cv-'));
try {
  execFileSync('pdftoppm', ['-png', '-r', '220', '-f', '1', '-l', '1', '-singlefile', 'public/resume.pdf', join(dir, 'p')]);
  const info = await sharp(join(dir, 'p.png')).webp({ quality: 88 }).toFile('public/resume-preview.webp');
  console.log(`resume-preview.webp ${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB`);
} finally { rmSync(dir, { recursive: true, force: true }); }
