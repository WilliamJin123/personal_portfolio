// orbit layout + pastel picks; facts stay in content.ts
import { work, type Kind, type Work } from '../content';

export const PAL = {
  rose: '#f3b9c6',
  butter: '#f5e0a2',
  mint: '#b5e0c7',
  peach: '#f7c7a7',
  powder: '#b2cdee',
  cream: '#fbf3e4',
  ink: '#463c5e',
};

export interface Ring { kind: Kind; label: string; r: number; tilt: number; speed: number; start: number; color: string }
// inner to outer; start = angle of first body (pi/2 = nearest the viewer)
export const RINGS: Ring[] = [
  { kind: 'work', label: 'Work', r: 3.4, tilt: 0.05, speed: 0.02, start: 1.1, color: PAL.peach },
  { kind: 'project', label: 'Projects', r: 5.9, tilt: -0.04, speed: 0.014, start: 0.5, color: PAL.powder },
  { kind: 'research', label: 'Research', r: 8.4, tilt: 0.06, speed: 0.01, start: 2.0, color: PAL.mint },
  { kind: 'hackathon', label: 'Hackathon', r: 10.6, tilt: -0.03, speed: 0.008, start: 2.6, color: PAL.rose },
];

// scroll order: grouped by orbit, newest first
export const ORDER = ['food-for-good', 'csc', 'solana-sdk', 'autobrowse', 'backtrack', 'hiya', 'batch', 'tract', 'volleyclip', 'swarm-rag', 'kan-cppn', 'stitch'];

export const TINT: Record<string, string> = {
  'food-for-good': PAL.butter,
  csc: PAL.powder,
  'solana-sdk': PAL.rose,
  autobrowse: PAL.mint,
  backtrack: PAL.peach,
  hiya: PAL.rose,
  batch: PAL.butter,
  tract: PAL.powder,
  volleyclip: PAL.peach,
  'swarm-rag': PAL.mint,
  'kan-cppn': PAL.rose,
  stitch: PAL.powder,
};

export const SIZE: Record<Kind, number> = { work: 0.52, project: 0.44, research: 0.46, hackathon: 0.5 };

export interface Body { w: Work; i: number; ring: number; slot: number; n: number; tint: string; r: number }
export const BODIES: Body[] = ORDER.map((id, i) => {
  const w = work.find((x) => x.id === id)!;
  const ring = RINGS.findIndex((r) => r.kind === w.kind);
  const same = ORDER.filter((o) => work.find((x) => x.id === o)!.kind === w.kind);
  return { w, i, ring, slot: same.indexOf(id), n: same.length, tint: TINT[id], r: SIZE[w.kind] };
});

export const kindLabel = (k: Kind) => RINGS.find((r) => r.kind === k)!.label;
export const who = (w: Work) => (w.role ? `${w.role}, ${w.org}` : w.org ?? '');
