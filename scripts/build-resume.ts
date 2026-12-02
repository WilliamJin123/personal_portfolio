import { readFileSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { library } from '../src/resume/data/index';
import { defaultSelection, generateResume, type ResumeVariant } from '../src/resume/generate';
import { classicSelection, variantSelection, ROLE_VARIANTS, COMPANY_VARIANTS } from '../src/resume/selections';
import { skillSets } from '../src/resume/data/skills';
import { assertValid, formatIssues } from '../src/resume/validate';
import type { ResumeLibrary, Selection } from '../src/resume/types';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Web library (William, 2026-07-20): the site's CV link serves a résumé built
// from the same content but WITHOUT the phone number — the repo and the live
// site are public, and the phone stays out of both. Everything else (email,
// links, entries, skills) is identical to the applied-with PDFs.
const { phone: _phone, ...webProfile } = library.profile;
const webLibrary: ResumeLibrary = { ...library, profile: webProfile };

const variants: { variant: ResumeVariant; lib: ResumeLibrary; shell: string; out: string; selection: Selection }[] = [
  { variant: 'modern', lib: library, shell: 'src/resume/shell.tex', out: 'out/resume.tex', selection: { ...defaultSelection(library), skills: skillSets.general } },
  { variant: 'classic', lib: library, shell: 'src/resume/shell-classic.tex', out: 'out/resume-classic.tex', selection: classicSelection(library) },
  // Same modern layout, phone-free header; compiled + published below.
  { variant: 'modern', lib: webLibrary, shell: 'src/resume/shell.tex', out: 'out/resume-web.tex', selection: { ...defaultSelection(webLibrary), skills: skillSets.general } },
  // Role and company variants for the apply pipeline: classic page, Projects swapped (selections.ts).
  ...Object.entries(ROLE_VARIANTS).map(([r, spec]) => ({
    variant: 'classic' as const, lib: library, shell: 'src/resume/shell-classic.tex', out: `out/variants/${r}.tex`, selection: variantSelection(library, spec),
  })),
  ...Object.entries(COMPANY_VARIANTS).map(([c, spec]) => ({
    variant: 'classic' as const, lib: library, shell: 'src/resume/shell-classic.tex', out: `out/companies/${c}.tex`, selection: variantSelection(library, spec),
  })),
];

// Layout (2026-10-19): `out/` holds ONLY the generated base variants below
// (three layouts, plus the role variants in out/variants/). Anything tied to one application (a tailored cut, a letter, an
// email, a JD, prep notes) lives in `applications/<company>/` — gitignored,
// one folder per company. Never write per-application files into `out/`.
mkdirSync(resolve(root, 'out/variants'), { recursive: true });
mkdirSync(resolve(root, 'out/companies'), { recursive: true });

for (const v of variants) {
  const shell = readFileSync(resolve(root, v.shell), 'utf8');

  // Validate before generating: fail loud on integrity errors (rather than
  // silently emitting a broken or incomplete .tex), and surface soft warnings.
  let warnings;
  try {
    warnings = assertValid(v.lib, v.selection);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
  if (warnings.length > 0) {
    console.warn(
      `Résumé validation (${v.variant}, ${v.out}) passed with ${warnings.length} warning(s):\n${formatIssues(warnings)}`,
    );
  }

  writeFileSync(resolve(root, v.out), generateResume(v.lib, v.selection, shell, v.variant));
  console.log(`Wrote ${v.out}`);
}

// Publish the web variant: compile it and drop the PDF into public/, where
// Astro serves it at /resume.pdf (both CV links on the landing page point
// there). This runs on every `npm run resume`, so the hosted CV can never go
// stale relative to the library. Needs tectonic locally (Homebrew); the
// Cloudflare Pages deploy only runs `astro build` and never enters here —
// public/resume.pdf is a committed artifact, built on this machine.
try {
  execFileSync('tectonic', [resolve(root, 'out/resume-web.tex'), '--outdir', resolve(root, 'out')], {
    stdio: 'inherit',
  });
} catch {
  console.error(
    'tectonic failed or is not installed — public/resume.pdf was NOT refreshed (out/*.tex were still written).',
  );
  process.exit(1);
}
copyFileSync(resolve(root, 'out/resume-web.pdf'), resolve(root, 'public/resume.pdf'));
console.log('Published public/resume.pdf (web variant — no phone in the header)');

// The applied-with PDFs: classic plus the role and company variants. The apply
// pipeline uploads these, so they are compiled on every build and can never go
// stale. Each must stay one page.
const applied = ['out/resume.tex', 'out/resume-classic.tex', ...Object.keys(ROLE_VARIANTS).map((r) => `out/variants/${r}.tex`), ...Object.keys(COMPANY_VARIANTS).map((c) => `out/companies/${c}.tex`)];
const overflow: string[] = [];
for (const tex of applied) {
  execFileSync('tectonic', [resolve(root, tex), '--outdir', resolve(root, dirname(tex))], { stdio: ['ignore', 'ignore', 'inherit'] });
  const pages = Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [resolve(root, tex.replace(/\.tex$/, '.pdf'))], { encoding: 'utf8' }))?.[1]);
  if (pages !== 1) overflow.push(`${tex} (${pages} pages)`);
}
console.log(`Compiled ${applied.length} applied-with PDFs`);
if (overflow.length) { console.error(`Over one page: ${overflow.join(', ')}`); process.exit(1); }
