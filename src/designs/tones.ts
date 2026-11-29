// Shared colour tones for batch 5 pages. Pick with ?tone=<name>. Default keeps each page's own colours.
// Real aurora: red crowns (oxygen 630 nm) at the top, pink fringe (nitrogen) at the base.
export interface Tone {
  low: string; // curtain base
  high: string; // curtain body / top
  streak: string; // accent streak colour
  streakAt: 'base' | 'crown' | 'body'; // where streaks sit on a ray
  streakAmt: number; // 0..1, share of rays that carry the streak
  accent: string; // CSS accent: links, dots, active nav, ticks
}

export const tones: Record<string, Tone> = {
  // mint curtains, pink nitrogen fringe at the base
  rose: { low: '#a6f2d4', high: '#c7b5ff', streak: '#ff6fa8', streakAt: 'base', streakAmt: 0.45, accent: '#ff9cc4' },
  // mint and lilac curtains, red oxygen crowns at the top
  crimson: { low: '#a6f2d4', high: '#b9a8ff', streak: '#ff4d64', streakAt: 'crown', streakAmt: 0.5, accent: '#ff6b7d' },
  // rare red and pink rays through a lilac sky; least mint
  ember: { low: '#ffb3c1', high: '#b7a4ff', streak: '#ff3b5c', streakAt: 'body', streakAmt: 0.3, accent: '#ff8a7a' },
};

export function readTone(): Tone | null {
  if (typeof location === 'undefined') return null;
  const t = new URLSearchParams(location.search).get('tone');
  return t && t in tones ? tones[t] : null;
}
