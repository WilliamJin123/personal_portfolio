// film stills + scrub clips (Your Name, CoMix Wave Films); uv, y down
// head: film comet head at the hand-off; focus: crop centre on narrow screens (focus2: at the clip's end)
// seq: avif frames in public (tools/seq.mjs); pre: scroll length of the clip, in viewports
// reel: frames span the whole page scroll (tools/reel.mjs, m/ = phone crop); until: clip ends this far into #work (0..1), then the night lift
// until (top level): a still holds to that point in #work too
// hold: no lift; the clip's last frame stays in frame to the page end
// credit: footage licence line
import type { ImageMetadata } from 'astro';
import comet from './comet.jpg';
import dusk from './dusk.jpg';
import sea from './sea.jpg';
import split from './split.jpg';
import open from './open.jpg';
import day from './day.jpg';
import night from './night.jpg';
import cumulus from './cumulus.jpg';
import tower from './tower.jpg';
import rays from './rays.jpg';
import canyon from './canyon.jpg';
import fuji from './fuji.jpg';
import tree from './tree.jpg';
import lake from './lake.jpg';
import ysky from './ysky.jpg';
import yskyline from './yskyline.jpg';
import yridge from './yridge.jpg';
import ydawn from './ydawn.jpg';
import ycrater from './ycrater.jpg';
import ylake from './ylake.jpg';

type V2 = readonly [number, number];
export interface FilmDef { img: ImageMetadata; head?: V2; focus: V2; focus2?: V2; seq?: { base: string; n: number; pre?: number; reel?: true; until?: number; m?: true; k?: [number, number][] }; until?: number; hold?: true; z?: number; credit?: string } // z: cover zoom (default 1.08); room for a focus pan; seq.k: page-to-clip points (reel), clouds get more scroll

const defs = {
  comet: { img: comet, head: [0.241, 0.421], focus: [0.3, 0.45] },
  dusk: { img: dusk, head: [0.156, 0.468], focus: [0.36, 0.5] },
  sea: { img: sea, head: [0.498, 0.538], focus: [0.44, 0.5] },
  split: { img: split, head: [0.403, 0.567], focus: [0.42, 0.55] },
  // opening shot, reversed: sunlit cloud sea -> tilt up into the meteor night
  open: { img: open, focus: [0.4, 0.45], focus2: [0.78, 0.5], seq: { base: '/seq/open/', n: 140, pre: 1.8 } },
  // whole-page reel: day cumulus -> golden rays -> Fuji blue hour -> Milky Way -> lake (free-licensed timelapses, tools/reels/day.json)
  day: { img: day, focus: [0.5, 0.5], seq: { base: '/seq/day/', n: 168, reel: true, m: true }, credit: 'Footage: John Fowler (CC BY 2.0), BLM Oregon & Washington (public domain), S3 Channel (CC BY 3.0), via Wikimedia Commons.' },
  // dusk reel: golden rays -> Fuji blue hour -> Milky Way band, hill, tree -> lake (tools/reels/night.json)
  night: { img: night, focus: [0.5, 0.5], seq: { base: '/seq/night/', n: 154, reel: true, m: true }, credit: 'Footage: BLM Oregon & Washington (public domain), S3 Channel (CC BY 3.0), via Wikimedia Commons.' },
  // one scene each, clip ends 60% into the catalog (tools/reels/<name>.json)
  cumulus: { img: cumulus, focus: [0.5, 0.5], seq: { base: '/seq/cumulus/', n: 110, reel: true, until: 0.6, m: true }, credit: 'Footage: John Fowler (CC BY 2.0), via Wikimedia Commons.' }, // day: cumulus building over the plains
  tower: { img: tower, focus: [0.5, 0.5], seq: { base: '/seq/tower/', n: 100, reel: true, until: 0.6, m: true }, credit: 'Footage: John Fowler (CC BY 2.0), via Wikimedia Commons.' }, // day: storm tower
  rays: { img: rays, focus: [0.5, 0.5], seq: { base: '/seq/rays/', n: 110, reel: true, until: 0.6, m: true }, credit: 'Footage: BLM Oregon & Washington (public domain), via Wikimedia Commons.' }, // evening: golden rays over a ridge
  canyon: { img: canyon, focus: [0.5, 0.5], seq: { base: '/seq/canyon/', n: 100, reel: true, until: 0.6, m: true }, credit: 'Footage: John Fowler (CC BY 2.0), via Wikimedia Commons.' }, // evening: canyon, sunset to blue hour
  fuji: { img: fuji, focus: [0.5, 0.5], seq: { base: '/seq/fuji/', n: 60, reel: true, until: 0.6, m: true }, credit: 'Footage: S3 Channel (CC BY 3.0), via Wikimedia Commons.' }, // night: Fuji at blue hour
  tree: { img: tree, focus: [0.5, 0.5], seq: { base: '/seq/tree/', n: 90, reel: true, until: 0.6, m: true }, credit: 'Footage: S3 Channel (CC BY 3.0), via Wikimedia Commons.' }, // night: Milky Way over a tree
  lake: { img: lake, focus: [0.5, 0.5], seq: { base: '/seq/lake/', n: 90, reel: true, until: 0.6, m: true }, credit: 'Footage: S3 Channel (CC BY 3.0), via Wikimedia Commons.' }, // night: lake mirror
  // Your Name scenes, same scroll range (tools/reels/y*.json, official RADWIMPS Sparkle MV + Toho trailer 2)
  ysky: { img: ysky, focus: [0.5, 0.5], seq: { base: '/seq/ysky/', n: 39, reel: true, until: 0.6, m: true }, credit: 'Footage: Your Name. (2016), CoMix Wave Films.' }, // day: blue sky, drifting clouds
  ysky2: { img: ysky, focus: [0.5, 0.5], seq: { base: '/seq/ysky2/', n: 150, reel: true, until: 0.6, m: true }, credit: 'Footage: Your Name. (2016), CoMix Wave Films.' }, // ysky, optical-flow in-betweens (smooth scrub)
  yskyline: { img: yskyline, focus: [0.5, 0.5], seq: { base: '/seq/yskyline/', n: 43, reel: true, until: 0.6, m: true }, credit: 'Footage: Your Name. (2016), CoMix Wave Films.' }, // day: Shinjuku skyline
  yridge: { img: yridge, focus: [0.5, 0.5], seq: { base: '/seq/yridge/', n: 44, reel: true, until: 0.6, m: true }, credit: 'Footage: Your Name. (2016), CoMix Wave Films.' }, // morning: sun over the ridge
  ydawn: { img: ydawn, focus: [0.5, 0.5], seq: { base: '/seq/ydawn/', n: 43, reel: true, until: 0.6, m: true }, credit: 'Footage: Your Name. (2016), CoMix Wave Films.' }, // dawn: misty mountains
  ycrater: { img: ycrater, focus: [0.5, 0.5], seq: { base: '/seq/ycrater/', n: 70, reel: true, until: 0.6, m: true }, credit: 'Footage: Your Name. (2016), CoMix Wave Films.' }, // golden hour: the crater rim
  ylake: { img: ylake, focus: [0.5, 0.5], seq: { base: '/seq/ylake/', n: 38, reel: true, until: 0.6, m: true }, credit: 'Footage: Your Name. (2016), CoMix Wave Films.' }, // night: Itomori from above
  yopen: { img: open, focus: [0.4, 0.45], focus2: [0.78, 0.5], seq: { base: '/seq/open/', n: 140, reel: true, until: 0.6 }, credit: 'Footage: Your Name. (2016), CoMix Wave Films.' }, // batch 7 opening clip on the scene range
  aikling: { img: open, focus: [0.4, 0.45], seq: { base: '/seq/ai-kling3/', n: 120, reel: true, until: 0.6, m: true }, credit: 'Footage: Your Name. (2016), CoMix Wave Films; motion by Kling 3.' }, // bg 1 still -> AI drift (fal, 720p)
  aigrok: { img: open, focus: [0.4, 0.45], seq: { base: '/seq/ai-grok15/', n: 120, reel: true, until: 0.6, m: true }, credit: 'Footage: Your Name. (2016), CoMix Wave Films; motion by Grok Imagine.' }, // same, Grok 1.5 (480p)
  aisplit: { img: split, focus: [0.42, 0.55], seq: { base: '/seq/ai-split/', n: 150, reel: true, until: 0.6, m: true }, credit: 'Footage: Your Name. (2016), CoMix Wave Films; motion by Kling 3 Pro.' }, // night: grass + split comet, AI drift (fal, 1080p)
  // batch 12b: never leaves the frame (day clip ends in the film's own meteor night)
  aisplithold: { img: split, focus: [0.42, 0.55], hold: true, seq: { base: '/seq/ai-split/', n: 150, reel: true, until: 0.6, m: true }, credit: 'Footage: Your Name. (2016), CoMix Wave Films; motion by Kling 3 Pro.' },
  yopenhold: { img: open, focus: [0.4, 0.45], focus2: [0.78, 0.5], hold: true, seq: { base: '/seq/open/', n: 140, reel: true, until: 0.6 }, credit: 'Footage: Your Name. (2016), CoMix Wave Films.' },
  // b25: ydfade = open-even (whole pool steps, no beat; was open-fade)
  // batch 20 day re-cuts (tools/dayseq.mjs): 4x interpolated, whole page like aifall, phone crop; slow = clouds get half the scroll; fade = clouds dissolve into the meteor sky; drift = slow + camera tilts up (zoom room, focus y pans)
  ydslow: { img: open, focus: [0.5, 0.5], hold: true, seq: { base: '/seq/open-slow/', n: 260, reel: true, m: true }, credit: 'Footage: Your Name. (2016), CoMix Wave Films.' },
  ydfade: { img: open, focus: [0.5, 0.5], hold: true, seq: { base: '/seq/open-even/', n: 243, reel: true, m: true, k: [[0.8, 0.616], [0.92, 0.698]] }, credit: 'Footage: Your Name. (2016), CoMix Wave Films.' },
  yddrift: { img: open, focus: [0.5, 0.66], focus2: [0.5, 0.34], z: 1.24, hold: true, seq: { base: '/seq/open-slow/', n: 260, reel: true, m: true }, credit: 'Footage: Your Name. (2016), CoMix Wave Films.' },
  // batch 13: 10 s clip, both tails fall below the horizon; spans the whole page, last frame holds
  aifall: { img: split, focus: [0.42, 0.55], hold: true, seq: { base: '/seq/ai-fall/', n: 168, reel: true, m: true }, credit: 'Footage: Your Name. (2016), CoMix Wave Films; motion by Kling 3 Pro.' },
  // batch 6 night stills on the scene range (comet, dusk have people: left out)
  ynsea: { img: sea, head: [0.498, 0.538], focus: [0.44, 0.5], until: 0.6, credit: 'Still: Your Name. (2016), CoMix Wave Films.' },
  ynsplit: { img: split, head: [0.403, 0.567], focus: [0.42, 0.55], until: 0.6, credit: 'Still: Your Name. (2016), CoMix Wave Films.' },
} satisfies Record<string, FilmDef>;
export type Film = keyof typeof defs;
export const films: Record<Film, FilmDef> = defs;
