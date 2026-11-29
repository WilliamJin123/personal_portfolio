// timezone -> [lat, lon] of its main city, from the tz database zone.tab; feeds the day/night pick (src/designs/lab/tz.json)
// usage: node scripts/tz-coords.mjs [path to zone.tab]
import { readFileSync, writeFileSync } from 'node:fs';
const src = readFileSync(process.argv[2] || '/usr/share/zoneinfo/zone.tab', 'utf8');
const deg = (s, n) => { const sg = s[0] === '-' ? -1 : 1, d = s.slice(1); return sg * (+d.slice(0, n) + +d.slice(n, n + 2) / 60 + (+d.slice(n + 2) || 0) / 3600); };
const out = {};
for (const l of src.split('\n')) {
  if (!l || l[0] === '#') continue;
  const [, c, tz] = l.split('\t'), m = c.match(/^([+-]\d+)([+-]\d+)$/);
  out[tz] = [Math.round(deg(m[1], 2)), Math.round(deg(m[2], 3))]; // 1 deg ~ 4 min of sunset; whole degrees are enough
}
// ICU (Chrome, Safari) still reports some old names
const alias = { 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Katmandu': 'Asia/Kathmandu', 'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Asia/Rangoon': 'Asia/Yangon',
  'Europe/Kiev': 'Europe/Kyiv', 'America/Buenos_Aires': 'America/Argentina/Buenos_Aires', 'America/Indianapolis': 'America/Indiana/Indianapolis',
  'America/Louisville': 'America/Kentucky/Louisville', 'Atlantic/Faeroe': 'Atlantic/Faroe', 'Asia/Ulan_Bator': 'Asia/Ulaanbaatar', 'Pacific/Truk': 'Pacific/Chuuk',
  'Pacific/Ponape': 'Pacific/Pohnpei', 'Asia/Dacca': 'Asia/Dhaka', 'America/Godthab': 'America/Nuuk', 'Pacific/Enderbury': 'Pacific/Kanton' };
for (const [a, b] of Object.entries(alias)) if (out[b] && !out[a]) out[a] = out[b];
writeFileSync(new URL('../src/designs/lab/tz.json', import.meta.url), JSON.stringify(out));
console.log(Object.keys(out).length, 'zones');
