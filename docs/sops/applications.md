# SOP: Applications (quality over volume)

Why: 428 sent in 3 days (278 on 2026-10-23). 65 rejected (15%), 3 assessments, 0 interviews. Rejections came 1-2 days after send with no reason. Benchmark in the video: about 1 interview per 25 sends is decent. We are near 1 per 140.

## What the data says

| Cut | Sent | Rejected | Note |
|---|---|---|---|
| US | 374 | 64 (17%) | |
| Canada | 52 | 1 (2%) | Different forms and send dates. Check form answers before trusting the gap |
| Workday | 269 | 42 (16%) | Mass "not listed" pay, many off-lane roles |
| Greenhouse / Ashby | 149 | 20 (13%) | |
| Tier A (named, high pay) | 87 | 11 (13%) | Sent with the generic variant |

Reading: the page is not the main leak (it passes the checklist). The leaks are targeting and sameness. Many sends went to roles outside our lanes (not yet counted) (quality, supplier, sysadmin, analytics, graduate-level, tester). Top companies got the same generic page as the rest.

## Flow

1. **Lane gate.** A posting enters the queue only if its title fits a lane (ai-agents, backend, fullstack, mobile) or its description names 3+ of our tools. Else `skip: off-lane`. Also skip: graduate-only, other-school co-op, role needing a finished degree.
2. **Personalize every send.** Volume stays high, US heavy (William, 2026-10-30). No hard cap. Each send gets the lane variant, a summary line and tech slots (see `resume.md`) from the posting. Tier A rows also get a short note and a person contacted.
3. **Person first on tier A.** Find one engineer, recruiter or Waterloo alum. Send two lines with one proof link. Then apply.
4. **Send window.** Apply in the first 3 days a posting is open. Early pools are read; late pools are not.
5. **Rejection waves.** Read the wave before the next batch. Change one thing at a time.
6. **Track.** One row per send: lane, tier, variant, summary used, person contacted. Weekly: reply rate by lane and tier. Cut the lane with no replies after 30 sends.

## Metrics

- Reply rate (any human answer), interview rate, OA rate, by lane and tier.
- Target: 1 interview per 25 sends.
- Review every Sunday. Change one thing at a time.

## Changes to the pipeline

| Change | Where | Effect |
|---|---|---|
| Lane gate in enrich | `scripts/internships/enrich.mjs` | Stops off-lane sends |
| Graduate and other-school skip | enrich | Removes known no-fit |
| Summary slot per row | `src/resume/*`, `draft.mjs` | Posting words on the page |
| Tier A hold for review | Review column `A` already holds rows | William adds the person and note |
| Rejection backfill | `mail.mjs --max 1500` | Sheet matches the inbox |
| Group toggles | `scripts/internships/toggle.sh apply\|poll\|mail\|all on\|off` | Pause one job group; `install.sh` honors it |
| Weekly report | new job on the Mail and Backlog tabs | Reply rate by lane |

## Rules that stay

- Verification mails get clicked.
- Never claim citizenship or PR.
- Never invent a number or skill on the page.
