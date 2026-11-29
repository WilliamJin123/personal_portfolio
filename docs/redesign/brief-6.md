# williamjin.dev redesign, batch 6: comet path

Read `docs/redesign/brief.md` first (hard rules, perf, verify). Then this file. It overrides briefs 3-5 where they differ.

## The ask (William, 2026-11-07)
"A Your Name anime inspired backdrop at the start, into following the light, or some beautiful background star / path (or the path of the comet) into the catalog of our projects. Generate some variants off of that."

He saw batch 5 (aurora, ribbon weave, tones) and called them all decent. This is a new direction, not a fix.

## IP rule (hard)
Inspired by the mood of Makoto Shinkai films. Make it original.
- Do not copy frames, layouts, the film's comet design, its town, lake, shrine, characters, the red braided cord, logos, title type or music.
- Take only the general language: a magic-hour sky, a deep blue to violet to rose to gold gradient, big lit cumulus clouds with bright rims, a dense crisp star field, lens glow, and a comet with a long luminous tail that splits.
- No anime characters or figures.

## The look
- **Sky:** dusk turning to night. The gradient is deep ultramarine at the top, then violet, rose, and a thin band of gold at the horizon. Night and crisp, as before. Pastel shows as light.
- **Clouds:** layered, sculpted cumulus and cirrus. Each has a bright rim from the low sun, a soft underside, and real shape. They are procedural (fbm or SDF clouds in a shader at low resolution, then upscaled). No smeared blur, no blobs.
- **Comet:** a bright head with a long tail. The tail is two parts: a straight blue ion tail and a curved white-gold dust tail. Optionally it splits into fragments. Its streak is crisp, not a blurred smear.
- **Stars:** dense and fine, with varied size and colour. A few shooting stars, rarely.
- **Glow:** a soft lens glow only on the comet head and the sun line. No heavy bloom over text.
- **Type:** a confident neo-grotesk (as in batch 5), tiny uppercase meta, thin frame UI, grain. Text stays crisp HTML.

## The signature move
The page starts on the sky. On scroll, the camera follows the comet's light or path, and that path leads into the project catalog. The path is the spine of the work section.
- The path stays one continuous line of light from the hero to the last project. It is never a dashed gimmick line.
- Projects are stops along the path. Each one is plain, readable HTML: title, line, facts, stack, links.
- The motion is smooth and tied to scroll (GSAP ScrollTrigger and Lenis). It is calm and authored, with no jumpy camera.

## Variants (one per builder)
1. **comet:** the hero is a wide magic-hour cloudscape with the comet crossing high. On scroll, the camera tilts up and follows the tail. The tail bends down into a vertical path of light, and the 12 projects hang off it like stations, alternating left and right. The sky darkens to full night as you go down.
2. **twilight:** the sky moves from dusk to night as the page scrolls. The hero sits at the gold horizon under clouds. Scrolling lifts the camera through the cloud layers into the stars. The comet's trail draws across the screen with scroll, and each project lights up as the head passes it. Clean two-column catalog.
3. **fragments:** the comet splits in the hero. On scroll, its fragments each streak to one project, in a clean high-ticket grid catalog of 12. Each fragment lands as a small glowing point on its card. Strong grid, generous space.
4. **trail:** the work section pins, and the projects slide sideways along the comet's tail (horizontal track). The comet head leads at the right edge. Progress is the tail's length.

## Keep from earlier batches
- Text never scrolls visibly under the top frame UI. Use a backing or a fade mask, and fade WebGL content there too.
- No hard horizon line or ridge unless it is a real designed element.
- Phone: a real layout, with no empty gaps over about 150 px.
- Make a new CanvasTexture on each resize, and read breakpoints each time you size anything.
- Every project and job is readable HTML. Body 16-18 px, AA contrast.

## Verify
As in brief.md, with at least 5 build-look-fix rounds.
- Shots go to `.../scratchpad/b6/<name>/r<N>/`.
- Also shoot mid-scroll frames (25%, 50%, 75% of the path) to check the path stays continuous and the motion reads.
- In each round ask: does it feel like a magic-hour film frame? Is it crisp, not cutesy, not blurred? Does the path lead clearly into the work? Is all info easy to read?
- Stop your dev server and any Chrome you started (by PID only). Do not commit.
