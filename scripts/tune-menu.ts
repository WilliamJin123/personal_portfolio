// The menu careers' tuning job picks from (careers jobs/tune-one.mjs), as JSON on stdout:
//   npx tsx scripts/tune-menu.ts
// Bullets that fit one line and follow the bold rule (numbers only), so an old pool bullet never reaches a tuned page.
// No GPA line: off the page since 2026-07-26.
import { library } from '../src/resume/data/index';
import { skillSets } from '../src/resume/data/skills';
import { ROLE_VARIANTS, classicSelection } from '../src/resume/selections';

const LINE = 125; // characters; the longest one-line bullet in entries.ts is 122
const plain = (t: string) => t.replace(/\*\*/g, '');
const fits = (t: string) => plain(t).length <= LINE && [...t.matchAll(/\*\*(.+?)\*\*/g)].every((m) => /\d/.test(m[1]));
const onPage = new Set(classicSelection(library).entryIds);

const entries = library.entries
  .filter((e) => e.section === 'projects' || onPage.has(e.id))
  .map((e) => ({
    id: e.id, section: e.section, title: e.title, subtitle: e.subtitle ?? '', dates: e.dateLabel,
    bullets: e.bullets.filter((b) => b.id !== 'gpa' && fits(b.text)).map((b) => ({ id: b.id, on: b.default !== false, text: plain(b.text) })),
  }))
  .filter((e) => e.section !== 'projects' || e.bullets.length >= 2);
const skills = [...new Set([...Object.values(skillSets).flat(), ...library.skills].flatMap((g) => g.items))];
console.log(JSON.stringify({ entries, skills, variants: ROLE_VARIANTS }));
