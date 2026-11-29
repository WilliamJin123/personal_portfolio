// tour order + where each building sits. every work item, then jobs not already in work
import { work, jobs, type Work } from '../content';

export interface Stop {
  id: string;
  title: string;
  kind: string; // label
  org?: string;
  role?: string;
  date: string;
  line?: string;
  facts: string[];
  stack: string[];
  links: { label: string; href: string }[];
  lat: number; lon: number; // degrees on the planet
  tint: string; // card band colour
}

const KIND: Record<Work['kind'], string> = { project: 'Project', work: 'Experience', research: 'Research', hackathon: 'Hackathon' };
const TINTS = ['#f29a85', '#f6d47e', '#c3b0e6', '#9fc8e6', '#a9dcc0'];

const extra = jobs.filter((j) => !work.some((w) => w.org === j.org));
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const base: Omit<Stop, 'lat' | 'lon' | 'tint'>[] = [
  ...work.map((w) => ({ id: w.id, title: w.title, kind: KIND[w.kind], org: w.org, role: w.role, date: w.date, line: w.line, facts: w.facts, stack: w.stack, links: w.links })),
  ...extra.map((j) => ({ id: slug(j.org), title: j.org, kind: 'Experience', role: j.role, date: j.date, facts: [], stack: [], links: [] })),
];

// a two-turn spiral: the world turns ~1/7 per stop, upper band then lower band
export const STOPS: Stop[] = base.map((s, i) => {
  const turn = i < 7 ? 0 : 1, k = i % 7;
  return { ...s, lat: turn ? -14 + (k % 2) * 9 : 26 - (k % 2) * 9, lon: k * (360 / 7) + turn * 26 + 20, tint: TINTS[i % TINTS.length] };
});
