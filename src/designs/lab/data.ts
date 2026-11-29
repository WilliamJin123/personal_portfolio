// shared lab content: abstract bars for copy, real titles and résumé bullets
import { jobs } from '../content';
import { entries } from '../../resume/data/entries';

export const items = [
  { t: 'Backtrack', k: 'iOS app', y: '2026', m: 'phones', h: 14 },
  { t: 'Stitch', k: 'Agent', y: '2026', m: 'video', h: 200 },
  { t: 'Batch', k: 'Tool', y: '2025', m: 'diagram', h: 160 },
  { t: 'Solana Swift SDK', k: 'SDK', y: '2024', m: 'hold', h: 270 },
  { t: 'autobrowse', k: 'Agent', y: '2026', m: 'hold', h: 32 },
];
// work history: site titles (content.ts) + the résumé's default bullets, 2 per role
const IDS = ['food-for-good', 'csc', 'solana-sdk', 'ualberta', 'jindon'];
// b32 full: what each role worked on, noun phrases from the résumé bullets, no numbers (William: "1-2 lines of just stuff i worked on (no details)")
const DID: Record<string, string[]> = {
  'food-for-good': ['Volunteer scheduler', 'Shift assignment engine', 'Ops-editable cron jobs', 'Role-scoped SQL access', 'Student PWA'],
  csc: ['Policy chatbot on Azure OpenAI', 'PDF re-parsing for search', 'Citation panel'],
  'solana-sdk': ['Native Swift SDK for Solana wallets', 'X25519 deeplink handshake', 'Protocol-based wallet layer'],
  ualberta: ['Citation tracking scraper', 'Citation density map', 'Fuel cell experiment database'],
  jindon: ['Case search and intake forms', 'Oracle SQL tuning', 'Unit tests'],
};
export const roles = jobs.map((j, i) => {
  const e = entries.find((x) => x.id === IDS[i]);
  return { ...j, b: (e?.bullets ?? []).filter((b) => b.default !== false).slice(0, 2).map((b) => b.text.replaceAll('**', '')), d: DID[IDS[i]] };
});
export const W = (a: number[]) => a.map((w) => `<i class="b" style="width:${w}%"></i>`).join('');
export const H = (t: string) => t.split(' ').map((w, k) => `<span class="w" style="--k:${k}"><span>${w}</span></span>`).join(' ');
// media box markup for an item
export const M = (it: (typeof items)[number], tag = 'div') =>
  `<${tag} class="m m-${it.m}" style="--h:${it.h}">${it.m === 'phones' ? '<b></b><b></b><b></b>' : it.m === 'diagram' ? '<b></b><b></b><b></b><b></b>' : ''}</${tag}>`; // span inside phrasing content
// deterministic word widths (em) for abstract paragraphs
export const words = (n: number, seed = 7) => {
  let s = seed;
  return Array.from({ length: n }, () => { s = (s * 9301 + 49297) % 233280; return +(1.4 + (s / 233280) * 4.2).toFixed(2); });
};
