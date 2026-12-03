// terminal: derived views over content.ts (no new facts; metrics quoted from line/facts)
import { work, jobs, type Work, type Kind } from '../content';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 'Oct – Dec 2025' -> { start: '2025-10', end: '2025-12' }; 'Sep 2026 – now' -> end 'now'
export function span(date: string) {
  const parts = date.split('–').map((s) => s.trim());
  const yr = (s: string) => s.match(/\d{4}/)?.[0];
  const mo = (s: string) => MON.indexOf(s.slice(0, 3)) + 1;
  const lastYear = yr(parts[parts.length - 1]) ?? yr(parts[0])!;
  const fmt = (s: string) => (s === 'now' ? 'now' : `${yr(s) ?? lastYear}-${String(mo(s)).padStart(2, '0')}`);
  return { start: fmt(parts[0]), end: parts.length > 1 ? fmt(parts[1]) : null };
}

// ls -l style start date: 'Sep 2026'
export const lsDate = (w: Work) => {
  const [y, m] = span(w.date).start.split('-');
  return `${MON[+m - 1]} ${y}`;
};

// size column: one number each, quoted from the entry
export const size: Record<string, string> = {
  autobrowse: '40 sites',
  'food-for-good': '50+ crons',
  backtrack: '5 min',
  'solana-sdk': '$40K',
  csc: '17K+ staff',
  tract: '29 tools',
  'swarm-rag': '129K nodes',
  'kan-cppn': '9e-4 mse',
  stitch: '14 tools',
  hiya: '198 tests',
  batch: '0 deps',
  volleyclip: '1 player',
};

// owner column: org short name, else william
const ORG: Record<string, string> = {
  'Food For Good': 'foodforgood',
  'Correctional Service of Canada': 'csc-canada',
  'Solana Foundation grant': 'solshare',
  'UofTHacks 13': 'uofthacks13',
};
export const owner = (w: Work) => (w.org ? ORG[w.org] ?? w.org.toLowerCase() : 'william');

// kind as perms-like flags: p project, w work, r research, h hackathon
const KINDS: Kind[] = ['project', 'work', 'research', 'hackathon'];
export const flags = (k: Kind) => KINDS.map((x) => (x === k ? x[0] : '-')).join('');

// ls -lt: newest first, ties keep curated order
export const rows = work
  .map((w, i) => ({ w, i, s: span(w.date).start }))
  .sort((a, b) => (a.s === b.s ? a.i - b.i : a.s < b.s ? 1 : -1))
  .map((r) => r.w);

export const log = jobs.map((j) => {
  const s = span(j.date);
  return { ...j, start: s.start, end: s.end ?? s.start };
});
