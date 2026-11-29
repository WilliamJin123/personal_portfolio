// exhibit order + which sim runs on each screen
import { work } from '../content';
import { P } from './palette';
import type { Sim } from './sim';
import { Autobrowse } from './sims/autobrowse';
import { Swarm } from './sims/swarm';
import { Backtrack } from './sims/backtrack';
import { Ffg } from './sims/ffg';
import { Tract } from './sims/tract';
import { Cppn } from './sims/cppn';
import { Stitch } from './sims/stitch';
import { Hiya } from './sims/hiya';

export const ORDER = ['autobrowse', 'swarm-rag', 'backtrack', 'food-for-good', 'tract', 'kan-cppn', 'stitch', 'hiya'] as const;
export const exhibits = ORDER.map(id => work.find(w => w.id === id)!);
export const rest = work.filter(w => !(ORDER as readonly string[]).includes(w.id));

const make: Record<(typeof ORDER)[number], () => Sim> = {
  autobrowse: () => new Autobrowse(),
  'swarm-rag': () => new Swarm(),
  backtrack: () => new Backtrack(),
  'food-for-good': () => new Ffg(),
  tract: () => new Tract(),
  'kan-cppn': () => new Cppn(P),
  stitch: () => new Stitch(),
  hiya: () => new Hiya(),
};
// warm start so each screen opens mid-story, not empty
const WARM: Record<string, number> = { autobrowse: 3.6, 'swarm-rag': 10, backtrack: 4.5, 'food-for-good': 6, tract: 1, 'kan-cppn': 1, stitch: 3, hiya: 2.5 };
export function makeSims(): Sim[] {
  return ORDER.map(id => { const s = make[id](); s.warm(WARM[id] ?? 0); return s; });
}
