// one sim per project: the 8 exhibit sims + 4 new; night palette (gold = what matters) set before any sim is built
import { P, type C } from '../../exhibits/palette';
import type { Sim } from '../../exhibits/sim';
import { Autobrowse } from '../../exhibits/sims/autobrowse';
import { Swarm } from '../../exhibits/sims/swarm';
import { Backtrack } from '../../exhibits/sims/backtrack';
import { Ffg } from '../../exhibits/sims/ffg';
import { Tract } from '../../exhibits/sims/tract';
import { Cppn } from '../../exhibits/sims/cppn';
import { Stitch } from '../../exhibits/sims/stitch';
import { Hiya } from '../../exhibits/sims/hiya';
import { Solana } from './solana';
import { Csc } from './csc';
import { Batch } from './batch';
import { Volley } from './volley';

const hex = (h: string): C => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1]; };
Object.assign(P, {
  bg: hex('#070a1c'), hair: hex('#181d3a'), faint: hex('#2a3058'), dim: hex('#5a6190'),
  mid: hex('#a0a6cc'), ink: hex('#eef0fb'), red: hex('#ffcf96'), redDim: hex('#6a5038'),
});

const make: Record<string, () => Sim> = {
  autobrowse: () => new Autobrowse(), 'food-for-good': () => new Ffg(), backtrack: () => new Backtrack(),
  'solana-sdk': () => new Solana(), csc: () => new Csc(), tract: () => new Tract(), 'swarm-rag': () => new Swarm(),
  'kan-cppn': () => new Cppn(P), stitch: () => new Stitch(), hiya: () => new Hiya(), batch: () => new Batch(), volleyclip: () => new Volley(),
};
// warm start: each screen opens mid-story
const WARM: Record<string, number> = { autobrowse: 3.6, 'swarm-rag': 10, backtrack: 4.5, 'food-for-good': 6, tract: 1, 'kan-cppn': 1, stitch: 3, hiya: 2.5, 'solana-sdk': 5.6, csc: 4.6, batch: 4.4, volleyclip: 6 };
export function simFor(id: string): Sim { const s = make[id](); s.warm(WARM[id] ?? 0); return s; }
