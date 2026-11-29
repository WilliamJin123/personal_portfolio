// lens order, pastel per object, what each sky object is
import { work, jobs } from '../content';

export const PASTEL = {
  peach: '#ffc9a8',
  mint: '#b5ead7',
  butter: '#fbe7a1',
  pink: '#f8b9d0',
  lilac: '#d4c4f5',
  sky: '#b9dcf2',
} as const;
export type Tone = keyof typeof PASTEL;

export interface Sight {
  id: string; // work id, or 'earlier'
  tone: Tone;
  seen: string; // what the lens shows
}

// strongest first; 'earlier' = jobs with no work entry
export const SIGHTS: Sight[] = [
  { id: 'autobrowse', tone: 'peach', seen: 'A comet that replays one path, star by star, the same way each time.' },
  { id: 'csc', tone: 'butter', seen: 'One bright star with threads of light that run back to its sources.' },
  { id: 'solana-sdk', tone: 'pink', seen: 'Two stars in a handshake orbit, inside a loose web of symbols.' },
  { id: 'food-for-good', tone: 'butter', seen: 'An open cluster set out as a week, its stars lit shift by shift.' },
  { id: 'tract', tone: 'lilac', seen: 'A constellation that branches and merges like a commit graph.' },
  { id: 'swarm-rag', tone: 'mint', seen: 'A stream of small lights that finds the strongest path between stars.' },
  { id: 'backtrack', tone: 'mint', seen: 'A ringed planet; its ring is a waveform, the last arc lifted out.' },
  { id: 'kan-cppn', tone: 'pink', seen: 'A nebula painted by a function of x, y and r.' },
  { id: 'hiya', tone: 'peach', seen: 'A pulsar whose rings bend the way a modulator bends a carrier.' },
  { id: 'stitch', tone: 'butter', seen: 'Moons on a line, moved into place one at a time.' },
  { id: 'batch', tone: 'mint', seen: 'An orbit that forks into a variant and folds back in.' },
  { id: 'volleyclip', tone: 'pink', seen: 'A long band of stars with the best stretches lifted out.' },
  { id: 'earlier', tone: 'sky', seen: 'Two small worlds, further out.' },
];

export const byId = (id: string) => work.find((w) => w.id === id)!;
const inWork = new Set(work.filter((w) => w.kind === 'work').map((w) => w.org));
export const EARLIER = jobs.filter((j) => !inWork.has(j.org));
