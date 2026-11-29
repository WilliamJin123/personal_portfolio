// landmark order, display breaks, site on the planet, night palette per stop
export interface Stop {
  id: string;
  lines: string[]; // huge title, manual breaks
  kind: string; // caption label
  lat: number; lon: number; // degrees, planet-local site
  sky: [number, number]; // sky top, sky low (hex)
  moon: [number, number, number]; // key light dir, camera-relative
  side: number; // camera side offset sign
}

export const STOPS: Stop[] = [
  { id: 'autobrowse', lines: ['Auto', 'browse'], kind: 'Project', lat: 18, lon: 0, sky: [0x090b20, 0x1b1f4c], moon: [0.7, 0.62, 0.4], side: 1 },
  { id: 'food-for-good', lines: ['Food for', 'Good'], kind: 'Work', lat: -24, lon: 48, sky: [0x0d0a20, 0x271a43], moon: [-0.6, 0.7, 0.45], side: -1 },
  { id: 'backtrack', lines: ['Back', 'track'], kind: 'iOS app', lat: 34, lon: 92, sky: [0x070e20, 0x122746], moon: [0.65, 0.6, 0.45], side: 1 },
  { id: 'solana-sdk', lines: ['Solana', 'Swift SDK'], kind: 'Work', lat: -8, lon: 140, sky: [0x0b0a22, 0x211b4e], moon: [-0.65, 0.58, 0.5], side: -1 },
  { id: 'csc', lines: ['Policy', 'chatbot'], kind: 'Work', lat: 40, lon: 186, sky: [0x080e1e, 0x15283e], moon: [0.6, 0.68, 0.42], side: 1 },
  { id: 'tract', lines: ['Tract'], kind: 'Project', lat: -36, lon: 232, sky: [0x0e0a1f, 0x29193f], moon: [-0.6, 0.72, 0.4], side: -1 },
  { id: 'swarm-rag', lines: ['Swarm', 'RAG'], kind: 'Research', lat: 10, lon: 278, sky: [0x090c1d, 0x1b2340], moon: [0.66, 0.62, 0.45], side: 1 },
  { id: 'hiya', lines: ['Hiya'], kind: 'iOS app', lat: -30, lon: 322, sky: [0x0a0920, 0x231b4d], moon: [-0.55, 0.7, 0.5], side: -1 },
];

export const HERO_SKY: [number, number] = [0x080a1e, 0x231d4a];
// planet-local spot the observer stands on: far from every landmark
export const HERO_LAT = 74, HERO_LON = 20;

// pastels: lilac moonlight, peach rim, butter moon. no others
export const LILAC = 0xc7b6ff, PEACH = 0xffb08a, BUTTER = 0xffe9b8, MINT = 0x9cf2cf;
