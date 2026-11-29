// plate order, orbits, angle-by-date: the chart's rules
import { work, type Kind, type Work } from '../content';

export const INK = {
  ground: '#0c1130',
  ground2: '#131a40',
  lilac: '#c8bcff',
  peach: '#ffc3a1',
  mint: '#a6e9cf',
  butter: '#f5e6a8',
  paper: '#ecebf7',
};

// orbit per kind, inner to outer
export const ORBITS: { kind: Kind; r: number; name: string }[] = [
  { kind: 'work', r: 1.3, name: 'Employment' },
  { kind: 'project', r: 2.0, name: 'Projects' },
  { kind: 'research', r: 2.62, name: 'Research' },
  { kind: 'hackathon', r: 3.12, name: 'Hackathon' },
];
export const RIM = 3.6;

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// rim: Oct 2025 .. Nov 2026 over 336 deg; busy months get more arc (a warped calendar, ticks show it)
export const M0 = { y: 2025, m: 9 };
export const MONTHS = 14;
export const RIM_SPAN = 336;

function startMonth(w: Work) {
  const start = w.date.split('–')[0].trim();
  const m = MON.indexOf(start.slice(0, 3));
  const y = +(start.match(/\d{4}/)?.[0] ?? w.date.match(/\d{4}/)![0]);
  return (y - M0.y) * 12 + (m - M0.m);
}

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'];

export interface Body { w: Work; month: number; orbit: number; angle: number; }

const LIST = work
  .map((w, i) => ({ w, i, month: startMonth(w), orbit: ORBITS.findIndex((o) => o.kind === w.kind) }))
  .sort((a, b) => b.month - a.month || a.i - b.i); // newest first; ties keep content order
const PER = Array.from({ length: MONTHS }, (_, m) => LIST.filter((b) => b.month === m).length);
// month edges in degrees
export const EDGES: number[] = (() => {
  const wt = PER.map((c) => 0.5 + c); const tot = wt.reduce((a, b) => a + b, 0);
  const out = [0]; wt.forEach((x) => out.push(out[out.length - 1] + (x / tot) * RIM_SPAN)); return out;
})();
export const monthMid = (m: number) => (EDGES[m] + EDGES[m + 1]) / 2;

// within a month, bodies share its arc, newest at the high end
export const BODIES: Body[] = (() => {
  const seen = new Map<number, number>();
  return LIST.map((b) => {
    const j = seen.get(b.month) ?? 0; seen.set(b.month, j + 1);
    const n = PER[b.month], a0 = EDGES[b.month], a1 = EDGES[b.month + 1], pad = 0.25 / (n + 0.5);
    const angle = a1 - (a1 - a0) * (pad + ((j + 0.5) / n) * (1 - 2 * pad));
    return { w: b.w, month: b.month, orbit: b.orbit, angle };
  });
})();

export const monthLabel = (k: number) => {
  const t = M0.m + k; const m = ((t % 12) + 12) % 12; const y = M0.y + Math.floor(t / 12);
  return `${MON[m]} ’${String(y).slice(2)}`;
};

export const KIND_LABEL: Record<Kind, string> = { work: 'Employment', project: 'Project', research: 'Research', hackathon: 'Hackathon' };

// plate alt text: what the engraved body shows
export const ALT: Record<string, string> = {
  autobrowse: 'A small engraved planet with four page frames fanned behind it and a dotted cursor path running through them.',
  'food-for-good': 'A planet ringed by a week grid of seven columns; some cells are hatched as filled shifts.',
  backtrack: 'A planet with a ring of waveform bars; the last arc of the ring is lifted out above the rest.',
  batch: 'A planet with two dotted version chains that fork apart and fold back together around it.',
  hiya: 'A planet circled by rings that bend in a frequency-modulated wave.',
  tract: 'A planet with a ring of commit nodes; a branch leaves the ring and merges back.',
  'kan-cppn': 'A planet whose hatching follows a smooth field painted from its coordinates, with a ring of spline curves.',
  csc: 'A planet with threads that run out to a ring of small paragraph marks.',
  stitch: 'A planet ringed by a timeline track of clips, with a playhead line across it.',
  volleyclip: 'A planet ringed by a long film strip; some segments are cut out and lifted.',
  'swarm-rag': 'A planet inside a shell of graph nodes; small points walk the brightest trail.',
  'solana-sdk': 'Two small bodies in a binary orbit, joined by a line, with a graph of satellites around them.',
};
