# williamjin.dev redesign, batch 5: shared brief

Read `docs/redesign/brief.md` first (hard rules, perf, verify). Then this file. It overrides briefs 3 and 4 where they differ.

## The ask (William, on batch 4)
"I like actually the Northern Lights edition and the planet. I like the constellations the most, but I don't know if I like the specific details for each thing. Maybe a more basic, still very nice high-ticket scrolling website: look high ticket, based on clean designs and clean animations, less of the constellation and giant earth thing. The Northern Lights in the back is a good touch. Make more variants off of that; little pastel hints are fine."

## Start point
Batch 4 aurora: `src/pages/aurora.astro`, `src/designs/aurora/**`. Shots: `/private/tmp/claude-502/-Users-williamjin-Documents-personal-portfolio/cfdb20f8-6e2e-4ca8-89e6-d9a6e05b5303/scratchpad/b4/prod/aurora/`.
Copy what you need into your own folder. Do not edit the aurora files.

## Keep
- The aurora behind the page: crisp ray curtains, mint to lilac, a little rose. It is atmosphere now, not the subject.
- The night ground, the fine star field, the neo-grotesk type, the thin frame UI, the grain.
- Pastel only as hints: the aurora, one accent, a few details.

## Drop or shrink
- Per-project constellation diagrams and figure captions. No "FIG. 01" motif drawings.
- The giant earth. At most a thin dark horizon sliver in the hero, or nothing.
- The tree, figure and rocket are optional. Use them only if they stay tiny and quiet.

## The goal
A high-ticket portfolio site: the polish of a top studio site. The design does the work, not the scene.
- Layout: a strong grid, generous space, clear hierarchy, big confident type, a careful type scale.
- Motion: clean, authored, smooth. Line-masked text reveals, eased section transitions, smooth Lenis scroll, small hover states with purpose, one signature move per page. No gimmicks.
- Info stays fast to read: every project and job in plain HTML (title, line, facts, stack, links). Body 16-18 px, AA contrast.
- Quality bar: compare with the study sheets in `.../scratchpad/study/sheets/` (e.g. Brandon Yasin, Gil Huybrecht, Elliott Mangham, Locomotive). Would it sit next to them?

## Verify
As in brief.md. At least 5 build-look-fix rounds. Also check motion: record or shoot mid-transition frames, and make sure reveals never show half-drawn or broken states at rest.
