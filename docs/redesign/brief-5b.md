# Batch 5b: tones and the light weave

William, on batch 5 in progress:
1. "Do some more color variations, like streaks of pink or red for accent. Play around a bit."
2. "Some of the text wraps behind the light while light is in front of other parts. Like videos where some text is behind the subject and some in front, but with the lights."

## 1. Tones
- Shared tones are in `src/designs/tones.ts`. Do not edit it. Tell me if a tone needs a change.
- `readTone()` reads `?tone=rose|crimson|ember`. No param means your page's current colours. Keep those unchanged.
- Map each tone into your shader: `low` and `high` set the curtain colours. `streak` goes on `streakAmt` of the rays at `streakAt`:
  - `base`: a pink fringe on the lower ray tips.
  - `crown`: red on the upper part of the rays, as in real aurora.
  - `body`: a few full rays in red or pink.
- Streaks are thin and crisp, inside single rays, not a wash over the whole curtain. Red is an accent. Most of the sky stays night.
- `accent` sets your CSS accent: links, status dot, active nav, ticks, progress line. Body text never takes the accent.
- Contrast: the accent on your ground must pass AA for its text size. If it fails, lighten it for text only.
- Play: you may tune where streaks appear per section, or let one streak follow scroll. Keep it calm.

## 2. Light weave: ribbons (William, second correction)
William on the first drift weave: "It should be ribbon-like lights weaving behind and in front. This looks jarring and not clean: too many spikes."
- The weave element is 1-2 smooth ribbons of light, not the spiky ray curtain. Picture a long silk band of aurora light that flows around the name in a slow helix. It goes behind "W", comes out in front across "ill", and goes back behind "am".
- Ribbon look: a continuous band with clean, smooth edges and a soft falloff. Its width varies gently, it twists a little (show the twist with brightness), and it has at most very fine, faint lengthwise striation. No spikes, no ray tips, no jagged edges near the name.
- Colour: aurora colours along its length (mint to lilac, or the tone). Brightest along the centre line.
- Where it passes in front, it glows over the letters, readable and clean. Where it passes behind, the letters hide it, and a faint soft spill shows at the letter edges.
- Motion: the ribbon drifts and undulates slowly, so the in-front and behind points move along the word. Calm and smooth, never twitchy.
- The sky aurora stays as background, behind everything. Calm it near the name so the ribbon is the one clear object there.
- Build: a ribbon mesh (a strip along a CatmullRom curve in 3D) with a depth test against a name plane at a set depth, or the same front/back split you already have. The type stays real HTML.

## Earlier weave notes (still true where they do not conflict)
- Not a layout change. Do not split, move or restack the name. Keep the name layout as it was.
- What William means: the light wraps around the letters in depth, like a ribbon through type in title-sequence videos. Along one curtain, the light goes behind some strokes and in front of others, in the same word. For example: behind the "W", in front of the "ill", behind the "a". The eye reads the word as an object in space, with light in front of and behind it.
- Best build: put the type in the 3D scene as a plane at a set depth. Let the curtains fold through that depth with a depth test, so where they cross the plane switches by itself as the fold moves. Keep a visually hidden HTML copy for search and screen readers.
- Other build: compute a per-x "in front" mask from the curtain fold phase. Use it on a front copy of the light (second canvas via drawImage, `mix-blend-mode: screen`) above the HTML type.
- Use it on display type only: the hero name and at most one section title. Never on body text, meta, nav or links.
- In front, the light must glow over the letters (additive or screen), not hide them. The word stays readable at all times.
- Build: keep one WebGL renderer if you can. Two ways:
  1. Render the near fold to its own target. Show it in a second canvas above the text, with `mix-blend-mode: screen`, via `drawImage` from the WebGL canvas.
  2. Draw the type in WebGL, with the near fold drawn after it.
  Pick the one that keeps the text as real HTML for search and screen readers (a visually hidden HTML copy is fine with option 2). Say which one you chose and why.
- A second small renderer is allowed only if the first two fail. It must render at half resolution and pause with the first.
- Motion: as the curtain drifts, the overlap moves across the letters. Reduced motion: one still frame with the weave visible.

## Verify
- Shoot the default page and each tone: `?tone=rose`, `?tone=crimson`, `?tone=ember`.
- Put shots in `b5/<name>/tones/<tone>/`, using the same shot.mjs.
- Check the weave at d-0 and m-0, plus one mid-drift frame.
- Same rules as before: 60 fps, no new console errors, and stop your dev server and any Chrome you started (by PID).
