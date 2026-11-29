# williamjin.dev redesign, batch 3: shared brief

Read `docs/redesign/brief.md` first. Its hard rules, perf rules and verify steps all still apply. This file overrides its taste and direction parts.

## The ask (William, verbatim, on batch 2)
"For this next batch, I would want you to reread the dev board for my original design, which was this sort of earth and telescope and a star system type of thing, more colors, more pastel-ish. Overall we're going in the right direction, definitely. I'm looking for definitely not super techy or terminal focused. More so just design and beautiful."

Batch 2 sample closest to this: Planet (`src/pages/planet.astro`, `src/designs/planet/**`). Read it for structure and perf, not for look. Its grey clay, red accent and mono UI are what he moved away from.

## His devboard sketch
Image: `/private/tmp/claude-502/-Users-williamjin-Documents-personal-portfolio/cfdb20f8-6e2e-4ca8-89e6-d9a6e05b5303/scratchpad/devboard.png`. Look at it.

Above the fold:
- Nav along the top: work, experience, about, contact, CV.
- The top of a small round earth fills the lower half. Its curve is the horizon. Land patches on it.
- On the horizon: a tree, and a figure at a telescope that points up into the sky.
- Sky: stars, a crescent moon top-right, a rocket flying in on a dashed path.
- Three.js motion: the scene moves a little with the pointer. Maybe the telescope moves too.
- Name and hook: on the horizon, or in a top corner. Empty sky beside it holds the hook.

Below the fold (his words): "The Earth should serve as a cooling down [of] the feed and kind of roll forward or just rotating." He is torn between two ways to show the work:
1. Experiences and projects as little buildings on the earth; we zoom in.
2. Little planets or moons on the side, like a star system.

His key rule: "Important that it shows clearly good clean design but information is also extremely easy to access, so [you] can read through all that stuff. That's one of the strengths of my current website. It's a bit under-designed and plain, but information is very clean to access."

## Taste for this batch
- Beautiful, illustrative, calm. Pastel and more colour. No terminal, no mono-everything, no readouts, no hairline-engineer look, no dark hacker UI.
- Mono type at most for tiny labels. Lead with a warm humanist or geometric sans, or a soft serif that earns its place.
- Light should feel soft: gradient skies, soft shading, gentle rim light, no hard bloom.
- Motion: slow and gentle. The rocket drifts, stars twinkle, the earth turns. Every motion still ties to scroll or pointer or a clear idea.
- Generic tells still banned: purple-blue AI gradients, glassmorphism cards, a rotating shape with bloom.

## Information access (hard rule)
- Every project and job is readable as plain HTML text: title, one line, facts, stack, links. No fact lives only in WebGL or only behind a hover.
- A reader who ignores the 3D can scan all work in under a minute. Big readable type (body 16-18 px), real contrast on pastel (WCAG AA for body text).
- The scene supports the info. It never covers it.

## IP rule
The scene is "Little Prince inspired" in mood only. Make an original scene. No prince figure, no blond hair or scarf or green suit, no rose, no fox, no baobabs, no copy of Saint-Exupéry's watercolour style. The figure (if any) is a simple original silhouette.

## Content
`src/designs/content.ts`, same rules: true facts only, cut and reorder freely.
Hook: use `site.intro` or a shorter true line from it.

## Verify
As in brief.md. Use your assigned port. Shots go to your assigned scratch dir. At least 3 build-look-fix rounds. Also judge: is it beautiful? Is all info easy to read? Would William call it techy? Stop your dev server and Chrome when done.
