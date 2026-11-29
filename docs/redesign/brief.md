# williamjin.dev redesign, batch 2: shared brief

## The ask (William, verbatim)
"Some of these look interesting, but they all keep remnants of our old dev site while just introducing backgrounds that are slightly more interesting. I want a complete overhaul redesign based on our Awwwards research. This site IMO does not match those designed websites and is not as good."

Batch 1 (six WebGL backgrounds behind the old page) was rejected for that reason. Batch 2 is 5 full-page redesigns. Each is a different direction. Content is open. Look is a clean slate: nothing carries over from the old site (no amber, no paper, no old layout) unless the direction earns it.

William judges. He wants an Awwwards-level personal site. He is a 2nd-year UWaterloo software engineering student: agents, applied ML, full stack, iOS. The readers are recruiters, engineers and design-minded people.

## What the study found (24 recent SOTD / SOTM sites, 2023-2026)
Reference contact sheets (4 frames at 1280x800 per site, top-left = hero, then scrolled):
`/private/tmp/claude-502/-Users-williamjin-Documents-personal-portfolio/cfdb20f8-6e2e-4ca8-89e6-d9a6e05b5303/scratchpad/study/sheets/<slug>.png`.
Raw frames: `.../study/shots/<slug>-{1,2,3,4,m}.png` (m = 390 px phone).

1. **The work is the hero.** Most winners lead with the work, not a bio: Brandon Yasin (work carousel), Jesper Landberg (curved WebGL screens), Gil Huybrecht and Gregory Lalle (dense work grids), Maria Vasilyeva (timeline strip), Huy Phan (tilted media under a giant name).
2. **WebGL has a job.** It shows the work (Jesper, Olha's gallery room) or it is the one signature object the whole site is about (Colombel's stone, Igloo, Bruno Simon's drivable world). It is never wallpaper behind an unchanged page. That was batch 1's failure.
3. **Type is big and sure.** A giant wordmark (Huy 23vw, Artiom 140 px, Wodniack 192 px, Locomotive). Neo-grotesks lead (Neue Montreal, Haas, Suisse); often one italic serif for contrast (Artiom, Locomotive). Tiny 11-12 px uppercase meta in corners.
4. **Frame UI.** Name top-left, nav top-right, local time, availability and recognition in a thin info grid along the edges (Gil, Elliott, Brandon). The centre is free for the work.
5. **One colour or none.** Monochrome, or one loud colour used full-bleed (Wodniack red, Meer red/black, Michelini orange on olive, Son Daven bronze).
6. **Voice.** Each site has a point of view: Elliott's data ledger, Meer's gothic, Bruno's toy world, Wodniack's poster.
7. Avoid: sound-gated "Enter" screens (Pacome, Unseen) and long preloaders. They hurt a recruiter's first 5 seconds.
8. Generic tells to avoid: a shape rotating on a dark background with bloom; default rounded cards; purple-blue gradients; glassmorphism; centred hero + 3 feature cards.

William has no project photos. Most projects are software. So each design must make its own visuals for the work: generative visuals drawn from what each project does (`motif` in content.ts), live UI renders, type, or diagrams. This is the chance to be unique: the work can run on the page.

## William's taste (from earlier sessions)
- Every element has a purpose. No ornament, nothing that looks vibe-coded.
- Motion: subtle, and each motion says something real.
- He likes matveyan.com (austere, live readouts), codedgar.com (dark, terminal, keyboard nav), agno.com (hairline technical diagrams: thin crisp lines, sharp miter joins, butt caps, small radius).
- He once called Instrument Serif "too designery". Clean slate now, but a display serif must earn its place.

## Hard rules for every design
- Files you own: `src/pages/<name>.astro` and `src/designs/<name>/**` only. Do not edit other files. Other builders work in the same tree at the same time.
- Content: import from `src/designs/content.ts`. Never invent facts, numbers, clients or awards. You may cut, reorder and shorten.
- Stack: Astro 5 (static), three 0.184, gsap 3, lenis are installed. Do not install packages (node_modules is a symlink to the main checkout). Fonts: Google Fonts (OFL) via `<link>` is fine.
- The page is self-contained: own `<html>`, `<head>`, styles and scripts. Do not use the old `src/pages/index.astro` styles.
- Sections: hero, work, about (experience + education), contact. Links: CV `/resume.pdf`, GitHub, LinkedIn, email.
- Performance: 60 fps on a laptop. One renderer. Cap DPR at 2 and step it down on slow frames. Pause rendering when the canvas is off-screen or the tab is hidden. Sims on small render targets.
- Works at 390 px wide: a real phone layout, not a squashed desktop.
- `prefers-reduced-motion`: no scroll-jacking, no autoplay motion; still frames instead.
- Text over WebGL stays readable (contrast, calm zones).
- Accessibility basics: real links and headings, focus states, alt text or aria labels where needed.
- No console errors or warnings.
- No sound, no enter gate, no preloader over 1 s.

## How to verify
- Run `npx astro dev --port <your port> --host 127.0.0.1` from the worktree (background), then `node tools/shot.mjs http://127.0.0.1:<port>/<name> <scratch dir>`. It writes d-0..d-4 (1280x800, scrolled) and m-0..m-2 (390x844) and prints fps and console errors. Also run it with `--reduced`.
- Look at your shots. Compare them with the reference sheets. Ask: would this win SOTD next to them? Fix what is weak. Do at least 3 build-look-fix rounds.
- Do not run `astro build`, `tsc` or tests on the whole repo. Do not commit. Stop your dev server and any Chrome when done.
