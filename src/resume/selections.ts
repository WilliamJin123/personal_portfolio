import type { ResumeLibrary, Selection, SkillGroup } from './types';
import { skillSets } from './data/skills';

// The classic (W25-layout) variant carries its own content calls, applied as
// selection overrides so entries.ts — and with it the modern one-pager and
// the site viewer — stays untouched.
//
// Rewritten 2026-07-26 after external review. The page previously ran WE
// Accelerate as a fourth Experience entry, and paid for it by cutting Tract and
// by squeezing SolShare down to a single bullet and Jindon to two. The reviewer
// hit every symptom of that trade at once: SolShare "needs more description
// than 1 point", "a project without any technical implementation description
// will look shallow", and on WE Accelerate itself, "move into projects (if even
// worth it)".
//
// So the trade is reversed. WE Accelerate comes OFF: it is a professional
// development program, not validated employment, and it was occupying an
// Experience slot — the section a recruiter weighs most — with the least
// defensible entry on the page. Its one durable output, the AZ-900/AI-900
// certs, moved to a Certifications line under Education (see entries.ts), so
// nothing is actually lost.
//
// The four lines that frees go to depth, not to another entry: Jindon, SolShare
// and both remaining projects go to three bullets each. Tract still sits out —
// the reviewer's whole thesis is that a shallow project is worse than no
// project, so a fourth project at two bullets would undo the point of removing
// WE Accelerate. It stays on the modern one-pager.
//
// ---------------------------------------------------------------------------
// 2026-07-29: Tract ON, SolShare OFF. William reports that Tract is the thing
// interviewers actually ask him about, which beats any argument from page
// composition — but it was only ever on the modern one-pager, so the page he
// applies with did not carry it.
//
// It had to be a swap, not an addition. Measured, not guessed: three jobs plus
// FOUR projects pushes the entire Skills block onto a second page, even with
// Stitch trimmed to three bullets. Both three-project swaps fit with room to
// spare (Tract-for-SolShare ends at y=781.5 of 792; Tract-for-Stitch at 780.4;
// today's page ends at 781.5). So the only question was which project pays.
//
// SolShare pays, not Stitch, for three reasons:
//   1. Redundancy. SolShare and the Solana Swift SDK are the same team, the
//      same chain, adjacent months and both Swift. Keeping both spends two of
//      three project slots on one story; dropping either costs the least
//      information on the page. Dropping Stitch instead would leave Tract plus
//      two crypto projects, which reads narrow for a general SWE application.
//   2. Skills evidence. Stitch is the ONLY bullet evidence on the page for
//      React, Next.js and Supabase, all three of which sit on the Full Stack
//      skills row. SolShare's stack is Firebase, which is carousel-only and not
//      on the row at all (see skills.ts). So this swap strands nothing.
//   3. Breadth. The section now runs one solo systems build (Tract), one
//      full-stack web build (Stitch) and one mobile/SDK build with a grant
//      (Solana) — three different kinds of engineering, and the three most
//      recent projects in the library.
//
// What it costs: the Hack the North 1st Place line, which is the better-known
// award of the two. That is a real loss and the reason this is a default rather
// than a rule. TO FLIP IT for iOS, crypto, fintech or consumer-payments roles
// — where SolShare's two track wins outrank Stitch's — change 'solshare' to
// 'stitch' on the filter below. Nothing else needs to move.
// ---------------------------------------------------------------------------
// 2026-10-19: page recomposed in entries.ts itself (William). Five Experience
// rows (Food For Good, CSC, the SolShare grant as a job, UAlberta, Jindon) and
// two Projects (autobrowse, Stitch). SolShare-the-hackathon and Tract are
// include:false there, so the `solshare` filter below is now a no-op kept for
// the day it comes back into the pool. Measured: the classic page ends at
// y=782.6 of 792 with every bullet on one line. There is NO room for a third
// bullet on CSC, UAlberta or Jindon in this variant; the modern page has ~3
// lines spare (ends at 729).
export function classicSelection(lib: ResumeLibrary): Selection {
  const entries = lib.entries.filter((e) => e.include !== false && e.id !== 'solshare');
  const sel: Selection = {
    entryIds: entries.map((e) => e.id),
    bulletIds: Object.fromEntries(
      entries.map((e) => [e.id, e.bullets.filter((b) => b.default !== false).map((b) => b.id)]),
    ),
    skills: skillSets.general,
  };
  return sel;
}

// ---------------------------------------------------------------------------
// 2026-10-20: role and company variants for the apply pipeline
// (the private careers repo). enrich.mjs tags each backlog row with a role; apply
// uploads out/variants/<role>.pdf, or out/companies/<company>.pdf when the
// company has its own cut. A variant is the classic page with its Projects
// replaced (in order) and, optionally, its bullets chosen per entry. It must
// still fit ONE page: the build checks the page count and fails otherwise.
// Pool bullets are one line each, or the page overflows.
export interface VariantSpec {
  projects: string[];                    // Projects section, in order
  bullets?: Record<string, string[]>;    // entryId -> bulletIds, overrides the defaults (drop or add bullets)
  skills?: SkillGroup[];                 // short skills set; default skillSets.general
}

export const ROLE_VARIANTS: Record<string, VariantSpec> = {
  fullstack: { projects: ['stitch', 'volleyclip'], skills: skillSets.fullstack },
  frontend: { projects: ['stitch', 'volleyclip'], bullets: { 'food-for-good': ['system', 'grocery', 'app'] }, skills: skillSets.frontend },
  mobile: { projects: ['backtrack', 'solshare'], skills: skillSets.mobile },
  ml: { projects: ['swarm-rag', 'kan-cppn', 'email-llm'], skills: skillSets.ml },
  backend: { projects: ['autobrowse', 'tract'], bullets: { 'food-for-good': ['system', 'grocery', 'security'] }, skills: skillSets.backend },
  blockchain: { projects: ['solshare', 'autobrowse'], skills: skillSets.fintech },
  fintech: { projects: ['solshare', 'autobrowse'], skills: skillSets.fintech },
  // data: UAlberta's map line in, FFG cron line out; email-llm (Pandas, NumPy) beside autobrowse's scraping API
  data: {
    projects: ['email-llm', 'autobrowse'],
    bullets: { 'food-for-good': ['system', 'grocery'], ualberta: ['scraper', 'map', 'db'], autobrowse: ['runtime', 'engine'] },
    skills: skillSets.data,
  },
  // systems: on-device Rust/C (Backtrack), the credential vault, the legacy API security fixes
  systems: {
    projects: ['backtrack', 'autobrowse'],
    bullets: { 'food-for-good': ['system', 'grocery', 'security'], autobrowse: ['vault', 'runtime'] },
    skills: skillSets.systems,
  },
};

// Per-company cuts: the project that matches what the company builds.
export const COMPANY_VARIANTS: Record<string, VariantSpec> = {
  cloudflare: { projects: ['volleyclip', 'autobrowse'] },
  // Shopify: product, UI and architecture (William 2026-11-25: "don't want to do infra / security")
  shopify: {
    projects: ['autobrowse', 'stitch'],
    bullets: {
      'food-for-good': ['system', 'grocery', 'app'],
      autobrowse: ['runtime', 'engine'],
      stitch: ['agent', 'ui'],
    },
    skills: skillSets.shopify,
  },
};
export type RoleVariant = keyof typeof ROLE_VARIANTS;

export function variantSelection(lib: ResumeLibrary, spec: VariantSpec): Selection {
  const base = classicSelection(lib);
  const section = (id: string) => lib.entries.find((e) => e.id === id)?.section;
  const first = base.entryIds.findIndex((id) => section(id) === 'projects');
  const rest = base.entryIds.filter((id) => section(id) !== 'projects');
  const entryIds = [...rest.slice(0, first), ...spec.projects, ...rest.slice(first)];
  const bulletIds: Record<string, string[]> = {};
  for (const id of entryIds) {
    const entry = lib.entries.find((e) => e.id === id);
    if (!entry) throw new Error(`variant: no entry ${id}`);
    bulletIds[id] = spec.bullets?.[id] ?? base.bulletIds[id] ?? entry.bullets.filter((b) => b.default !== false).map((b) => b.id);
  }
  return { entryIds, bulletIds, skills: spec.skills ?? base.skills };
}

export const roleSelection = (lib: ResumeLibrary, role: RoleVariant) => variantSelection(lib, ROLE_VARIANTS[role]);
