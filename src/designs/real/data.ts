// batch 17: only builds with real media (screenshots, App Store shots, demo video, model outputs); no AI or code-drawn scenes
// every plate is 3:2 so pin / zoom / rail frames can swap plates without a layout jump
import type { ImageMetadata } from 'astro';
import { work, more, type Work } from '../content';
import bt1 from './media/bt-1.png';
import bt2 from './media/bt-2.png';
import bt4 from './media/bt-4.png';
import batchD from './media/batch-d.png';
import vcD from './media/vc-d.png';
import vcM from './media/vc-m.png';
import kTarget from './media/kan-target.png';
import kMlp from './media/kan-mlp.png';
import kKan from './media/kan-kan.png';
import kSwarm from './media/kan-swarm.png';
import kMeme from './media/kan-memetic.png';
import kPic from './media/kan-picbreeder.png';
import st1 from './media/st-1.png';
import st2 from './media/st-2.png';
import st3 from './media/st-3.png';
import peersO from './media/peers-office.png';
import solRepo from './media/sol-repo.png';

export interface Shot { img: ImageMetadata; alt: string; cap?: string; pos?: string }
export type Plate =
  | { kind: 'posters'; shots: Shot[] } // tall App Store shots side by side
  | { kind: 'video'; src: string; poster: string; alt: string; pos?: string }
  | { kind: 'screen'; shot: Shot; phone?: Shot } // desktop shot, optional phone shot on top
  | { kind: 'grid'; shots: Shot[] } // model outputs, 3 x 2
  | { kind: 'hold'; label: string }; // placeholder until real media lands
export interface Real { w: Work; plate: Plate; src: string } // src: where the media came from (caption)

const plates: Record<string, { plate: Plate; src: string }> = {
  backtrack: {
    src: 'App Store screenshots',
    plate: { kind: 'posters', shots: [
      { img: bt1, alt: 'Backtrack: "Clip what just happened", the clip screen with a 30 s ring' },
      { img: bt2, alt: 'Backtrack: "Room + phone. Both tracks", the mic and phone track mixer' },
      { img: bt4, alt: 'Backtrack: "Every clip is a tape", the Tapes list' },
    ] },
  },
  stitch: {
    src: 'Demo video, UofTHacks 13',
    plate: { kind: 'video', src: '/real/stitch.mp4', poster: '/real/stitch.jpg', alt: 'Stitch demo: the agent finds clips from a chat request and lays them on the timeline', pos: '100% 50%' },
  },
  batch: {
    src: 'Screenshot, recipe tree',
    plate: { kind: 'screen', shot: { img: batchD, alt: 'Batch: a recipe tree where variants fork from Vanilla Protein Cheesecake', pos: '0% 0%' } },
  },
  volleyclip: {
    src: 'Live site',
    plate: { kind: 'screen', shot: { img: vcD, alt: 'VolleyClip landing page on desktop', pos: '50% 40%' }, phone: { img: vcM, alt: 'VolleyClip landing page on a phone' } },
  },
  'solana-sdk': {
    src: 'GitHub repo',
    plate: { kind: 'screen', shot: { img: solRepo, alt: 'SolanaWalletAdapterKit on GitHub: the repo files, Sources and Tests, and its About panel', pos: '0% 0%' } },
  },
  peers: {
    src: 'Live demo, seeded data',
    plate: { kind: 'screen', shot: { img: peersO, alt: 'peers office: a 3D office with a desk per coding agent, each labelled with the file it edits, beside the session list', pos: '30% 50%' } },
  },
  strata: {
    src: 'App Store screenshots',
    plate: { kind: 'posters', shots: [
      { img: st1, alt: 'Strata: "Your goals stay above the tasks", the Goals list' },
      { img: st2, alt: 'Strata: "Important and urgent, set by you", the task matrix' },
      { img: st3, alt: 'Strata: "Every answer kept, with its date", a question with three dated answers' },
    ] },
  },
  autobrowse: { src: '', plate: { kind: 'hold', label: 'Demo video soon' } },
  'kan-cppn': {
    src: 'Model outputs, skull target, 256 px',
    plate: { kind: 'grid', shots: [
      { img: kTarget, alt: 'Target image', cap: 'Target' },
      { img: kMlp, alt: 'MLP trained with SGD', cap: 'MLP + SGD · SSIM 0.790' },
      { img: kKan, alt: 'KAN trained with SGD', cap: 'KAN + SGD · SSIM 0.945' },
      { img: kSwarm, alt: 'KAN trained by particle swarm', cap: 'SwarmKAN · SSIM 0.937' },
      { img: kMeme, alt: 'KAN trained by a memetic search', cap: 'MemeticKAN · SSIM 0.900' },
      { img: kPic, alt: 'Picbreeder genome render', cap: 'Picbreeder · SSIM 1.000' },
    ] },
  },
};

// order: strongest media first
// b24: Kan-CPPN and VolleyClip out; SolShare SDK and autobrowse in (placeholders last)
export const reals: Real[] = ['backtrack', 'stitch', 'batch', 'solana-sdk', 'autobrowse'].map((id) => ({ w: work.find((w) => w.id === id)!, ...plates[id] }));
// b39: newest first, Batch last. b36 /one: 7 tabs (William, 2026-11-29: + peers, strata; KAN-CPPN stays out)
export const reals7: Real[] = ['autobrowse', 'peers', 'strata', 'backtrack', 'stitch', 'solana-sdk', 'batch'].map((id) => ({ w: [...work, ...more].find((w) => w.id === id)!, ...plates[id] }));
export const KIND: Record<string, string> = { project: 'Project', work: 'Work', research: 'Research', hackathon: 'Hackathon' };
