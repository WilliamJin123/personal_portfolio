// one feed: every work item, then jobs that have no work item
import { work, jobs, type Kind } from '../content';

export interface Entry {
  id: string; title: string; kind: string; org?: string; role?: string; date: string;
  line?: string; facts: string[]; stack: string[]; links: { label: string; href: string }[];
}

const KIND: Record<Kind, string> = { project: 'Project', work: 'Job', research: 'Research', hackathon: 'Hackathon' };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const ENTRIES: Entry[] = [
  ...work.map((w) => ({
    id: w.id, title: w.title, kind: KIND[w.kind], org: w.org, role: w.role, date: w.date,
    line: w.line, facts: w.facts, stack: w.stack, links: w.links,
  })),
  ...jobs.filter((j) => !work.some((w) => w.org === j.org)).map((j) => ({
    id: slug(j.org), title: j.org, kind: 'Job', role: j.role, date: j.date, facts: [], stack: [], links: [],
  })),
];
