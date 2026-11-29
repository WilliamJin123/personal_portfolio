// feed order: work[] by strength, then jobs with no work entry
import { work, jobs } from '../content';

export interface Item {
  id: string;
  title: string;
  eyebrow: string;
  date: string;
  line?: string;
  facts: string[];
  stack: string[];
  links: { label: string; href: string }[];
  job: boolean;
}

const ORDER = ['autobrowse', 'food-for-good', 'csc', 'solana-sdk', 'backtrack', 'tract', 'swarm-rag', 'stitch', 'hiya', 'kan-cppn', 'batch', 'volleyclip'];
const KIND = { project: 'Project', research: 'Research', hackathon: 'Hackathon', work: 'Work' } as const;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const ITEMS: Item[] = [
  ...ORDER.map((id) => {
    const w = work.find((x) => x.id === id)!;
    const eyebrow = w.kind === 'work' ? `${w.role}, ${w.org}` : w.kind === 'hackathon' ? `Hackathon, ${w.org}` : KIND[w.kind];
    return { id, title: w.title, eyebrow, date: w.date, line: w.line, facts: w.facts, stack: w.stack, links: w.links, job: false };
  }),
  ...jobs
    .filter((j) => !work.some((w) => w.org === j.org))
    .map((j) => ({ id: slug(j.org), title: j.org, eyebrow: j.role, date: j.date, facts: [], stack: [], links: [], job: true })),
];
