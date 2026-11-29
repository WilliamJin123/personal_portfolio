// each build as its own app: brand colours, painted scene (fal Kontext from the film still), one proof number, device
// proof numbers come from content.ts lines and facts only; never add one that is not there
import type { ImageMetadata } from 'astro';
import { work, type Work } from '../content';
import autobrowse from './scenes/autobrowse.jpg';
import tract from './scenes/tract.jpg';
import backtrack from './scenes/backtrack.jpg';
import swarm from './scenes/swarm.jpg';
import solana from './scenes/solana.jpg';
import csc from './scenes/csc.jpg';
import ffg from './scenes/ffg.jpg';
import stitch from './scenes/stitch.jpg';
import hiya from './scenes/hiya.jpg';
import batch from './scenes/batch.jpg';
import volleyclip from './scenes/volleyclip.jpg';
import kancppn from './scenes/kancppn.jpg';

export interface App { c: string; c2: string; scene: ImageMetadata; n: string; l: string; dev: 'lap' | 'phone'; mark: string; fy?: number }
export const app: Record<string, App> = {
  autobrowse: { c: '#5df2c8', c2: '#3b8cff', scene: autobrowse, n: '20', l: 'sites behind one REST API', dev: 'lap', mark: 'ab' },
  tract: { c: '#c3a1ff', c2: '#6c4bff', scene: tract, n: '29', l: 'tools in its async agent loop', dev: 'lap', mark: 'Tr' },
  backtrack: { c: '#ffbf6e', c2: '#ff7a45', scene: backtrack, n: '50 MB', l: 'background memory cap, on device', dev: 'phone', mark: 'Bt' },
  'swarm-rag': { c: '#9cc2ff', c2: '#5a7dff', scene: swarm, n: '129K', l: 'graph nodes, ~50 ms a query', dev: 'lap', mark: 'Sw' },
  'solana-sdk': { c: '#7af5c4', c2: '#9b6bff', scene: solana, n: '$40K', l: 'Solana Foundation grant', dev: 'phone', mark: 'S◎' },
  csc: { c: '#8fd0ff', c2: '#2f7fff', scene: csc, n: '17,000+', l: 'officers and staff can query it', dev: 'lap', mark: 'Pc', fy: 0.7 },
  'food-for-good': { c: '#ffd27a', c2: '#ff9a3d', scene: ffg, n: '50+', l: 'cron jobs made editable by ops', dev: 'lap', mark: 'FG' },
  stitch: { c: '#ff9bb3', c2: '#ff5c8a', scene: stitch, n: '14', l: 'editing tools the agent drives', dev: 'lap', mark: 'St' },
  hiya: { c: '#ffb3dc', c2: '#ff6fb5', scene: hiya, n: '198', l: 'tests through a mock repository', dev: 'phone', mark: 'Hi' },
  batch: { c: '#ffc56b', c2: '#e3772f', scene: batch, n: '3-way', l: 'merge engine for recipe variants', dev: 'lap', mark: 'Ba' },
  volleyclip: { c: '#7fe0ff', c2: '#2aa3ff', scene: volleyclip, n: '0', l: 're-encodes: stream-copy clips from R2', dev: 'lap', mark: 'Vc' },
  'kan-cppn': { c: '#a8dcff', c2: '#4e8dff', scene: kancppn, n: '9e-4', l: 'MSE, reproducing a target genome', dev: 'lap', mark: 'K' },
};

// content sets (weaver run 01M6ZAMPRBWC2Q298CC8DZKP57): 4 projects, 3 expanded jobs, the rest as rows
const by = (ids: string[]) => ids.map((id) => work.find((w) => w.id === id)!) as Work[];
export const sets = {
  trim: { projects: by(['autobrowse', 'tract', 'backtrack', 'swarm-rag']), jobs: by(['food-for-good', 'csc', 'solana-sdk']) },
  all: { projects: work, jobs: [] as Work[] },
};
export type Content = keyof typeof sets;
