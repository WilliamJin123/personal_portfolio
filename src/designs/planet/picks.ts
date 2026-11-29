// landmark order, display breaks, site on the planet, light per stop
export interface Stop {
  id: string;
  lines: string[]; // huge title, manual breaks
  kind: string; // caption label
  lat: number; lon: number; // degrees, planet-local site
  bg: [string, string]; // fog: centre, edge
  sun: [number, number, number]; // world dir, camera-relative
  warm: number; // 0 cool .. 1 warm key light
  side: number; // camera side offset sign
}

export const STOPS: Stop[] = [
  { id: 'autobrowse', lines: ['Auto', 'browse'], kind: 'Project', lat: 18, lon: 0, bg: ['#e6e7e6', '#b9bcbd'], sun: [-0.7, 0.65, 0.45], warm: 0.3, side: 1 },
  { id: 'food-for-good', lines: ['Food for', 'Good'], kind: 'Work', lat: -24, lon: 48, bg: ['#ebe5da', '#c4b8a6'], sun: [-0.5, 0.75, 0.5], warm: 0.9, side: -1 },
  { id: 'backtrack', lines: ['Back', 'track'], kind: 'iOS app', lat: 34, lon: 92, bg: ['#e1e6ea', '#aab5bf'], sun: [0.6, 0.6, 0.5], warm: 0.1, side: 1 },
  { id: 'solana-sdk', lines: ['Solana', 'Swift SDK'], kind: 'Work', lat: -8, lon: 140, bg: ['#e5e3ea', '#b5b0c2'], sun: [-0.65, 0.55, 0.55], warm: 0.4, side: -1 },
  { id: 'csc', lines: ['Policy', 'chatbot'], kind: 'Work', lat: 40, lon: 186, bg: ['#e3e7e1', '#b1bcae'], sun: [0.55, 0.7, 0.45], warm: 0.5, side: 1 },
  { id: 'tract', lines: ['Tract'], kind: 'Project', lat: -36, lon: 232, bg: ['#ece3de', '#c6b3aa'], sun: [-0.6, 0.72, 0.4], warm: 0.75, side: -1 },
  { id: 'swarm-rag', lines: ['Swarm', 'RAG'], kind: 'Research', lat: 10, lon: 278, bg: ['#e7e6dc', '#bdbaa3'], sun: [0.65, 0.62, 0.45], warm: 0.6, side: 1 },
  { id: 'hiya', lines: ['Hiya'], kind: 'iOS app', lat: -30, lon: 322, bg: ['#e0e5ec', '#a9b3c4'], sun: [-0.55, 0.7, 0.5], warm: 0.2, side: -1 },
];

// rest of the work, listed after the pull-back
export const ALSO = ['stitch', 'kan-cppn', 'batch', 'volleyclip'];

export const HERO_BG: [string, string] = ['#e4e5e4', '#b3b6b8'];
export const ACCENT = '#ff4a1c';
