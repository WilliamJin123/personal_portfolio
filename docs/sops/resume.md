# SOP: Résumé

Sources: Sistilli "Software Engineer's Resume Checklist" and his video "How to make a Dev resume that actually gets you hired" (fD0E57QYSPk). Rules marked (ours) come from our own data.

Goal: a reader decides "interview" in under one minute. The ATS must parse the page without loss.

## Readers

| Reader | Checks | Fix on the page |
|---|---|---|
| ATS | Section names, keywords, parseable text | One column, PDF, plain headers, job-post words |
| Recruiter | Location, role fit, dates, work status, school or employer name | Location in header, dates right-aligned, title near the posting title |
| Engineer | Specialist or generalist; daily tools; what you built; side projects | Few skills, tools inside bullets, links that work |

## Build rules (check before every send)

1. One page. PDF. One column. No images, icons or charts. Plain-text extract reads in order (`pdftotext`).
2. Header: name, location, phone, email, LinkedIn, GitHub, site. Link only profiles with real content. A dead link is worse than none.
3. Dates right-aligned, same format everywhere. Same font sizes for the same level.
4. Summary line: one sentence, per application. Name the role, the stack the posting stresses, and one proof. No "passionate". Skip it if it would be generic.
5. Experience: 2-3 bullets per job. Pattern: did X with Y, result Z. Tools appear in the bullet. Use a number only when it is measured. Never invent one.
6. Projects: only work you can explain in an interview. Link a live demo or repo that works. A course project every classmate built is not a project.
7. Skills: grouped, short, tied to the posting. Order rows so the posting's lane comes first. Cut tools you cannot discuss for five minutes. A long list reads as generalist.
8. Education: GPA only if strong. Add awards, clubs, hackathons. Drop coursework every classmate took.
9. Title mirror: if the posting says "Backend Engineer" and the role was "Software Engineer", the summary uses the posting's words. Never change a real title.
10. Proofread. A typo or uneven spacing reads as careless code.

## Lanes (ours)

One variant per lane. A lane picks the Projects, the Skills order and the summary stack.

| Lane | Roles it fits | Projects | Lead skills |
|---|---|---|---|
| ai-agents | agent, LLM, ML platform, data | autobrowse, swarm-rag | AI/ML, Python, Cloud |
| backend | backend, infra, platform, cloud | autobrowse, tract | Languages, Cloud, SQL |
| fullstack | full stack, web, product | Stitch, volleyclip | Full Stack, TypeScript |
| mobile | iOS, Swift, mobile, crypto | SolShare, backtrack | Swift, SwiftUI |

Code: `ROLE_VARIANTS` in `src/resume/selections.ts`. Build: `npm run resume`.

## Per-application tailoring (every send; by hand for tier A, generated for the rest)

1. Read the posting. Copy its 5 hardest requirements.
2. Pick the lane. Reorder Skills so those requirements show first. Include a skill only if it is true.
3. Write the summary line with the posting's role name and top 2 tools.
4. Swap one project if another fits better. Page must stay at one.
5. Run the checks above. Export PDF. File name: `William_Jin_Resume.pdf`.

## Tech slots (design, 2026-10-30)

William has used many stacks. Each experience is one general fact. The posting picks which true tools to name.

- A bullet has two parts: the general fact (what was made, why, result) and a tail "using X, Y".
- Each entry holds a **stack pool**: every tool William really used there, each tagged (`node`, `python`, `aws`, `swift`, `sql`, `llm`, ...). Source: repo audit or William's word. Nothing enters the pool unchecked.
- The generator scores each pool tool against the posting (`keywords.ts` already matches terms and aliases). The top 2-3 go in the tail, in posting order. The rest stay off the page.
- Same fact, different tail:
  - Jindon: "Built case search and intake forms for a government benefits platform using Java, Oracle SQL" or, for a data posting, "... using Oracle SQL, query tuning".
  - UAlberta: "Automated citation tracking for 7,000+ papers using Selenium, Python" or "... consolidated 5,000+ files into SQL Server".
- Limits: the pool never grows from a posting. If the posting asks for a tool not in any pool, the page does not claim it. The tail must keep each bullet to one line, or the page overflows.
- The Skills block follows the same rule: rows reordered by score, items filtered to pool tools.
- Files: pools in `src/resume/data/stacks.ts` (new, keeps `entries.ts` clean); scoring in `keywords.ts`; render in `generate.ts`; picked per row by `apply` from the posting text.

## Known state (2026-10-30)

- Passes: one column, PDF, dates, tools in bullets, metrics, links, no common coursework in experience.
- Fixed today: location added to header.
- Open: summary slot and tech slots (designed above, not built); stack pools need William's confirmation per entry; Skills not reordered per posting.
