// Tier A tuned cuts (2026-12-01): one résumé per posting, built from a spec beside it.
//   npx tsx scripts/build-tuned.ts [slug ...]   # default: every spec without a newer PDF
// applications/_postings/<slug>.json (gitignored) → <slug>.pdf, one page or it fails.
// slug = the careers posting key, lowercased, non-alphanumerics → "-" (careers resumes.mjs).
// Spec: { key, company, role, base: <ROLE_VARIANTS key>, projects?, bullets?, skills?: <skillSets key> | SkillGroup[], why? }
// Only picks from the library: entries, bullets and skill sets that already have evidence. Never new claims.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { library } from '../src/resume/data/index';
import { generateResume } from '../src/resume/generate';
import { variantSelection, ROLE_VARIANTS, type VariantSpec } from '../src/resume/selections';
import { skillSets } from '../src/resume/data/skills';
import { assertValid, formatIssues } from '../src/resume/validate';
import type { SkillGroup } from '../src/resume/types';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = resolve(root, 'applications/_postings');
const shell = readFileSync(resolve(root, 'src/resume/shell-classic.tex'), 'utf8');

interface Spec { key: string; base?: string; projects?: string[]; bullets?: Record<string, string[]>; skills?: string | SkillGroup[] }

const fresh = (s: string) => existsSync(`${dir}/${s}.pdf`) && statSync(`${dir}/${s}.pdf`).mtimeMs > statSync(`${dir}/${s}.json`).mtimeMs;
const args = process.argv.slice(2);
const slugs = args.length ? args : readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((s) => !fresh(s));

const bad: string[] = [];
for (const s of slugs) {
  try {
  const spec: Spec = JSON.parse(readFileSync(`${dir}/${s}.json`, 'utf8'));
  const base = ROLE_VARIANTS[spec.base ?? 'fullstack'];
  if (!base) throw new Error(`${s}: no base variant ${spec.base}`);
  const skills = typeof spec.skills === 'string' ? skillSets[spec.skills] : spec.skills;
  if (typeof spec.skills === 'string' && !skills) throw new Error(`${s}: no skill set ${spec.skills}`);
  const v: VariantSpec = { projects: spec.projects ?? base.projects, bullets: { ...base.bullets, ...spec.bullets }, skills: skills ?? base.skills };
  const sel = variantSelection(library, v);
  const warnings = assertValid(library, sel);
  if (warnings.length) console.warn(`${s}:\n${formatIssues(warnings)}`);
  writeFileSync(`${dir}/${s}.tex`, generateResume(library, sel, shell, 'classic'));
  execFileSync('tectonic', [`${dir}/${s}.tex`, '--outdir', dir], { stdio: ['ignore', 'ignore', 'ignore'] });
  const pages = Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [`${dir}/${s}.pdf`], { encoding: 'utf8' }))?.[1]);
  if (pages !== 1) { bad.push(`${s} (${pages} pages)`); unlinkSync(`${dir}/${s}.pdf`); } // never let a 2-page cut reach copy-files
  console.log(`${s}: ${pages} page${pages === 1 ? '' : 's'}`);
  } catch (e) { bad.push(`${s} (${(e as Error).message.split('\n').slice(0, 2).join(' ')})`); } // one bad spec never stops the rest
}
if (bad.length) { console.error(`Not built:\n${bad.join('\n')}`); process.exit(1); }
