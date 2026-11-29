// orbit layout, palette, per-body framing; facts stay in content.ts
import { work, type Kind, type Work } from '../content';

export const PAL = {
  butter: '#f7eecb',
  lilac: '#c9bcf4',
  peach: '#f6c4a6',
  mint: '#a9e4cd',
  ink: '#070915',
  navy: '#161b3d',
  text: '#eef0f9',
};

export interface Ring { kind: Kind; label: string; r: number; tilt: number; speed: number; start: number; color: string }
// inner to outer
export const RINGS: Ring[] = [
  { kind: 'work', label: 'Work', r: 4.4, tilt: 0.04, speed: 0.016, start: 1.1, color: PAL.peach },
  { kind: 'project', label: 'Projects', r: 7.6, tilt: -0.035, speed: 0.011, start: 0.5, color: PAL.lilac },
  { kind: 'research', label: 'Research', r: 10.6, tilt: 0.05, speed: 0.008, start: 2.0, color: PAL.mint },
  { kind: 'hackathon', label: 'Hackathon', r: 13.0, tilt: -0.03, speed: 0.006, start: 2.7, color: PAL.butter },
];

// scroll order: by orbit, newest first
export const ORDER = ['food-for-good', 'csc', 'solana-sdk', 'autobrowse', 'backtrack', 'hiya', 'batch', 'tract', 'volleyclip', 'swarm-rag', 'kan-cppn', 'stitch'];

// framing per body. phase: deg between sun and camera seen from the body (0 full, 180 backlit)
// elev: deg above orbit plane; dist: in radii; bx/by: body centre on screen (NDC); side: panel side
export type FrameKind = 'close' | 'ringed' | 'eclipse' | 'pair' | 'limb' | 'wide';
export interface Frame { kind: FrameKind; phase: number; elev: number; dist: number; bx: number; by: number; side: 'l' | 'r'; spinBias?: number }
// albedo base + motif ink, muted so the sun does the pastel
export interface Look { base: string; ink: string; hi: string; rimLit: string; rimDark: string; relief: number }
// callouts: short labels drawn from each motif; at = [right, up] on the visible face
export interface Callout { text: string; at: [number, number] }

const F = (kind: FrameKind, phase: number, elev: number, dist: number, bx: number, by: number, side: 'l' | 'r'): Frame => ({ kind, phase, elev, dist, bx, by, side });

export const META: Record<string, { frame: Frame; look: Look; r: number; calls: Callout[] }> = {
  'food-for-good': {
    r: 0.62, frame: F('close', 48, 14, 6.4, -0.42, 0.0, 'r'),
    look: { base: '#cdb48f', ink: '#6d5a4a', hi: '#f6c4a6', rimLit: '#ffd9bd', rimDark: '#a99ee8', relief: 0.5 },
    calls: [{ text: 'Week grid of shifts', at: [-0.35, 0.45] }, { text: 'Filled by weighted score', at: [-0.2, -0.5] }],
  },
  csc: {
    r: 0.56, frame: F('wide', 62, 30, 8.5, -0.36, 0.08, 'r'),
    look: { base: '#9ea6c8', ink: '#3d4469', hi: '#f7eecb', rimLit: '#fbe3c8', rimDark: '#b9acf2', relief: 0.45 },
    calls: [{ text: 'Answer, cited to source', at: [0.1, 0.55] }],
  },
  'solana-sdk': {
    r: 0.56, frame: F('pair', 40, 12, 7.4, -0.36, 0.02, 'r'),
    look: { base: '#b9a7cf', ink: '#4c4170', hi: '#a9e4cd', rimLit: '#ffe0c6', rimDark: '#a9e4cd', relief: 0.4 },
    calls: [{ text: 'X25519 handshake', at: [0, 0.9] }, { text: 'App never sees the key', at: [-0.5, -0.7] }],
  },
  autobrowse: {
    r: 0.5, frame: F('close', 58, 20, 6.2, -0.4, -0.02, 'r'),
    look: { base: '#95c4b4', ink: '#2c5148', hi: '#f7eecb', rimLit: '#fff0d0', rimDark: '#c9bcf4', relief: 0.5 },
    calls: [{ text: 'Recorded clicks', at: [-0.3, 0.4] }, { text: 'Replay path', at: [0.35, -0.3] }],
  },
  backtrack: {
    r: 0.5, frame: F('ringed', 42, 17, 10.5, 0.36, 0.04, 'l'),
    look: { base: '#d1a99a', ink: '#6a4a48', hi: '#f7eecb', rimLit: '#ffd9bd', rimDark: '#c9bcf4', relief: 0.5 },
    calls: [{ text: 'Rolling buffer', at: [-0.9, -0.15] }, { text: 'Last 5 min, lifted out', at: [0.9, 0.1] }],
  },
  hiya: {
    r: 0.5, frame: F('eclipse', 180, 4.2, 7.2, 0.36, 0.03, 'l'),
    look: { base: '#c7a3b8', ink: '#5a3e58', hi: '#f6c4a6', rimLit: '#ffe2c8', rimDark: '#c9bcf4', relief: 0.35 },
    calls: [{ text: 'Carrier', at: [-0.85, -0.75] }, { text: 'Bent by a modulator', at: [0.9, 0.62] }],
  },
  batch: {
    r: 0.5, frame: F('close', 30, -8, 6.2, 0.4, 0.0, 'l'),
    look: { base: '#d6c79b', ink: '#5f5537', hi: '#c9bcf4', rimLit: '#fff0d0', rimDark: '#a9e4cd', relief: 0.5 },
    calls: [{ text: 'Fork', at: [-0.35, 0.35] }, { text: 'Three-way merge', at: [0.3, -0.35] }],
  },
  tract: {
    r: 0.5, frame: F('close', 82, 10, 6.2, -0.4, 0.0, 'r'),
    look: { base: '#a3aed1', ink: '#323c66', hi: '#f6c4a6', rimLit: '#ffe6cc', rimDark: '#c9bcf4', relief: 0.5 },
    calls: [{ text: 'Branch', at: [-0.2, 0.5] }, { text: 'Merge', at: [-0.45, -0.3] }],
  },
  volleyclip: {
    r: 0.5, frame: F('wide', 55, 38, 9, 0.34, 0.06, 'l'),
    look: { base: '#d3ae95', ink: '#5c3f35', hi: '#f7eecb', rimLit: '#ffd9bd', rimDark: '#c9bcf4', relief: 0.45 },
    calls: [{ text: 'Plays cut from the VOD', at: [0.1, 0.5] }],
  },
  'swarm-rag': {
    r: 0.6, frame: F('limb', 58, 10, 2.0, 0.1, 0, 'r'),
    look: { base: '#86b3a6', ink: '#25443d', hi: '#fff3d6', rimLit: '#fff0d0', rimDark: '#c9bcf4', relief: 0.55 },
    calls: [{ text: 'Pheromone trails', at: [0.55, 0.35] }, { text: 'Knowledge graph', at: [0.2, -0.15] }],
  },
  'kan-cppn': {
    r: 0.54, frame: F('close', 22, 24, 6.2, 0.4, 0.0, 'l'),
    look: { base: '#ffffff', ink: '#3a2f55', hi: '#f7eecb', rimLit: '#fff0d0', rimDark: '#c9bcf4', relief: 0.25 },
    calls: [{ text: 'Colour from (x, y, r)', at: [-0.3, 0.4] }],
  },
  stitch: {
    r: 0.56, frame: F('ringed', 50, 9, 9.5, -0.36, 0.04, 'r'),
    look: { base: '#a8b2d6', ink: '#323a63', hi: '#f6c4a6', rimLit: '#ffe6cc', rimDark: '#a9e4cd', relief: 0.45 },
    calls: [{ text: 'Timeline of clips', at: [0.95, 0.05] }, { text: 'Agent cursor', at: [-0.6, 0.5] }],
  },
};

export interface Body { w: Work; i: number; ring: number; slot: number; n: number; r: number; frame: Frame; look: Look; calls: Callout[] }
export const BODIES: Body[] = ORDER.map((id, i) => {
  const w = work.find((x) => x.id === id)!;
  const ring = RINGS.findIndex((r) => r.kind === w.kind);
  const same = ORDER.filter((o) => work.find((x) => x.id === o)!.kind === w.kind);
  const m = META[id];
  return { w, i, ring, slot: same.indexOf(id), n: same.length, r: m.r, frame: m.frame, look: m.look, calls: m.calls };
});

export const kindLabel = (k: Kind) => RINGS.find((r) => r.kind === k)!.label;
export const who = (w: Work) => (w.role ? `${w.role}, ${w.org}` : w.org ?? '');
