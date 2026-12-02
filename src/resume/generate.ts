import type {
  ResumeLibrary,
  ResumeEntry,
  ResumeBullet,
  Selection,
  Profile,
  SkillGroup,
} from './types';
import { tokenize } from './tokenize';
import { tokensToLatex, escapeLatex, escapeLatexUrl } from './latex';

const BODY_MARKER = '%%RESUME_BODY%%';

// Two layouts share one generator. 'modern' is the current dense one-pager
// (shell.tex); 'classic' is the W25/cycle-3 design (shell-classic.tex) — the
// two coexist, and `npm run resume` emits both. Each variant's body targets
// the \resume* macros of its own shell.
export type ResumeVariant = 'modern' | 'classic';

export function defaultSelection(lib: ResumeLibrary): Selection {
  const entries = lib.entries.filter((e) => e.include !== false);
  return {
    entryIds: entries.map((e) => e.id),
    bulletIds: Object.fromEntries(
      entries.map((e) => [e.id, e.bullets.filter((b) => b.default !== false).map((b) => b.id)]),
    ),
  };
}

function items(entry: ResumeEntry, ids: string[]): string {
  const byId = new Map(entry.bullets.map((b) => [b.id, b]));
  const lines = ids
    .map((id) => byId.get(id))
    .filter((b): b is ResumeBullet => Boolean(b))
    .map((b) => `        \\item ${tokensToLatex(tokenize(b.text))}`)
    .join('\n');
  return `      \\resumeItemListStart\n${lines}\n      \\resumeItemListEnd`;
}

// Both shells render slot #1 bold-and-large and slot #3 at body weight
// ("\textbf{#1} | #3"), so which of role/organization gets the emphasis is
// decided HERE by swapping the arguments — no shell change needed.
//
// Experience leads with the ROLE (external review, 2026-07-26: "role should be
// bolded & larger instead of company"). A recruiter scanning the page is
// pattern-matching job titles, not employer names, and the employer still reads
// clearly at body weight one token later. Education keeps the institution in
// front: there the school IS the recognizable token, not the degree name.
function subheading(e: ResumeEntry, ids: string[]): string {
  // Location travels in the right-hand cell with the date ("Ottawa, ON (Remote)
  // | Jan 2026 - May 2026") so every entry carries a visible, ATS-parseable
  // location without adding a second heading line.
  const when = [e.location, e.dateLabel].filter(Boolean).join(' | ');
  const role = e.role ?? '';
  const [lead, trail] = e.section === 'experience' && role ? [role, e.title] : [e.title, role];
  return [
    '  \\resumeSubheading',
    `      {${escapeLatex(lead)}}`,
    '      {}',
    `      {${escapeLatex(trail)}}{${escapeLatex(when)}}`,
    items(e, ids),
  ].join('\n');
}

function project(e: ResumeEntry, ids: string[]): string {
  const links = e.links ?? [];
  const repo = links.find((l) => /github\.com/i.test(l.href));
  const showcase = links.find((l) => !/github\.com/i.test(l.href)); // devpost / live demo / paper
  const extras = links.filter((l) => l !== repo && l !== showcase);

  // Title -> the GitHub repo when there is one (consistent across every project),
  // else its first link, else plain. The underline is the only link affordance.
  const titleHref = repo?.href ?? links[0]?.href;
  const title = titleHref
    ? `\\textbf{\\reslink{${escapeLatexUrl(titleHref)}}{${escapeLatex(e.title)}}}`
    : `\\textbf{${escapeLatex(e.title)}}`;

  // Event/context sits inline after the title. A real event name (a hackathon)
  // links to its Devpost/showcase; a generic label ("Personal Project") stays
  // plain text and the showcase, if any, trails as a small labelled link instead.
  const generic = /personal project|research project/i.test(e.subtitle ?? '');
  const context = e.subtitle
    ? showcase && !generic
      ? `\\reslink{${escapeLatexUrl(showcase.href)}}{${escapeLatex(e.subtitle)}}`
      : escapeLatex(e.subtitle)
    : '';
  const trailing = [...(showcase && (generic || !e.subtitle) ? [showcase] : []), ...extras].map(
    (l) => `\\weblink{${escapeLatexUrl(l.href)}}{${escapeLatex(l.label)}}`,
  );
  const left = [title, context ? `| ${context}` : '', trailing.join(' ')]
    .filter(Boolean)
    .join(' ');

  // Awards/grants are plain text (icons extract as ATS garbage), rendered as one
  // consistent italic sub-line under the heading for every project that has any.
  // Each award is highlighted in full (reviewer, 2026-07-18: the wins are the
  // differentiator) at \small SEMIBOLD — full bold sat right under the bold
  // title and competed with it (William: "semi bold for the award section").
  // The leading \\ lives here so a badge-less project is a single row.
  const badges = [...(e.awards ?? []), ...(e.grants ?? [])];
  const badgeRow = badges.length
    ? `\\\\ \\multicolumn{2}{@{}p{0.97\\textwidth}@{}}{\\small\\textit{${badges
        .map((b) => `{\\resumesemibold ${escapeLatex(b)}}`)
        .join('; ')}}}`
    : '';

  return [
    '  \\resumeProject',
    `  {${left}}`,
    `  {${escapeLatex(e.dateLabel)}}`,
    `  {${badgeRow}}`,
    items(e, ids),
  ].join('\n');
}

// Classic link labels read as proper sources ("Devpost · GitHub"), not the
// modern shell's lowercase artifact labels ("devpost", "repo") — named for
// where the link goes, derived from the domain so entries.ts stays shared.
function sourceName(l: { label: string; href: string }): string {
  if (/github\.com/i.test(l.href)) return 'GitHub';
  if (/devpost\.com/i.test(l.href)) return 'Devpost';
  if (/npmjs\.com/i.test(l.href)) return 'npm'; // the registry's own lowercase spelling
  return l.label.replace(/(^|\s)\S/g, (c) => c.toUpperCase());
}

// Classic project heading: bold \large name, links as small dot-separated
// source names (where the old design put its external-link icon; dark blue is
// the affordance), and one italic context row underneath carrying awards/
// grants and the event — the W25 résumé's "1st for Cohere API best use … at
// Hack the North" line, composed from structured fields as "awards (event)".
function projectClassic(e: ResumeEntry, ids: string[]): string {
  const trailing = (e.links ?? [])
    .map((l) => `\\reslink{${escapeLatexUrl(l.href)}}{${escapeLatex(sourceName(l))}}`)
    .join(' · ');
  // "Title | Devpost · GitHub": the plain pipe matches the page's
  // "Title | Role" grammar (the links used to float at \footnotesize with no
  // separator and read as an afterthought); \small closes the size clash
  // against the \large title.
  const title = [`\\textbf{\\large ${escapeLatex(e.title)}}`, trailing ? `{\\small | ${trailing}}` : '']
    .filter(Boolean)
    .join('\\hspace{4pt}');

  // Each award/grant is highlighted in full — "Winner: Best Use of Gemini
  // API", not just the "Winner:" prefix (reviewer, 2026-07-18) — in SEMIBOLD:
  // full bold competed with the bold title above (William: "semi bold for the
  // award section"). The event in parens stays regular; the wording itself
  // stays plain in entries.ts (presentation, not content).
  const badges = [...(e.awards ?? []), ...(e.grants ?? [])];
  const context = badges.length
    ? `${badges.map((b) => `{\\resumesemibold ${escapeLatex(b)}}`).join('; ')}${e.subtitle ? ` (${escapeLatex(e.subtitle)})` : ''}`
    : e.subtitle
      ? escapeLatex(e.subtitle)
      : '';
  // The context row spans both columns: award lines run long, and inside the
  // l/r tabular* they would otherwise stretch the left column past the date.
  // \small (one size under the body, matching the modern badge row): bold at
  // a smaller size reads as a badge, and offsets the width the bold adds.
  const contextRow = context
    ? `\\\\ \\multicolumn{2}{@{}p{0.97\\textwidth}@{}}{\\small\\textit{${context}}}`
    : '';

  return [
    '  \\resumeProject',
    `  {${title}}`,
    `  {${escapeLatex(e.dateLabel)}}`,
    `  {${contextRow}}`,
    items(e, ids),
  ].join('\n');
}

function sectionBlock(title: string, body: string): string {
  return `\\section{\\textbf{${title}}}\n\\resumeSubHeadingListStart\n${body}\n\\resumeSubHeadingListEnd\n`;
}

function renderSection(
  lib: ResumeLibrary,
  sel: Selection,
  kind: ResumeEntry['section'],
  variant: ResumeVariant,
): string {
  const byId = new Map(lib.entries.map((e) => [e.id, e]));
  const renderProject = variant === 'classic' ? projectClassic : project;
  return sel.entryIds
    .map((id) => byId.get(id))
    .filter((e): e is ResumeEntry => Boolean(e) && e!.section === kind)
    .map((e) =>
      kind === 'projects'
        ? renderProject(e, sel.bulletIds[e.id] ?? [])
        : subheading(e, sel.bulletIds[e.id] ?? []),
    )
    .join('\n');
}

function header(p: Profile, variant: ResumeVariant): string {
  // Contact line: no icon glyphs (they extract as private-use garbage in ATS
  // parsers). Link labels print the URL itself (profile.ts, William 2026-11-25):
  // parsers drop hyperlink targets.
  // two rows: who/where, then links (full URLs overflow one row)
  const row = (xs: (string | undefined)[]) => xs.filter((x): x is string => Boolean(x)).join(' | \n    ');
  const contacts = [
    row([p.location, p.phone, p.email ? `\\reslink{mailto:${escapeLatexUrl(p.email)}}{${escapeLatex(p.email)}}` : undefined]),
    row(p.links.map((l) => `\\reslink{${escapeLatexUrl(l.href)}}{${escapeLatex(l.label)}}`)),
  ]
    .filter(Boolean)
    .join(' \\\\\n    ');
  return [
    '\\begin{center}',
    `    {\\Huge\\textbf{${escapeLatex(p.name)}}}`,
    '\\end{center}',
    // Tight header: the name and contact line sit close so the content gets
    // the vertical room (and the bottom margin stays honest). The classic
    // variant opens the name→contacts gap instead, like the W25 original.
    variant === 'classic' ? '\\vspace{-4mm}' : '\\vspace{-3.5mm}',
    '',
    '\\begin{center}',
    '    \\small{',
    `    ${contacts}`,
    '    }',
    '\\end{center}',
    variant === 'classic' ? '\\vspace{-6mm}' : '\\vspace{-7mm}',
  ].join('\n');
}

function skillsBlock(groups: SkillGroup[]): string {
  // Comma-separated, tight: category label bold at body size (same size as the
  // items, per review — differentiate by weight, not size), rows packed close.
  const rows = groups
    .map(
      (g) =>
        // No \normalfont here: it would reset the family to Latin Modern
        // Roman (serif) — the labels must stay in the document's Heros.
        `  \\item {\\textbf{${escapeLatex(g.category)}:}}~ ${g.items
          .map((s) => `\\mbox{${escapeLatex(s)}}`)
          .join(', ')}`,
    )
    .join('\n');
  return [
    '\\section{\\textbf{Skills}}',
    '\\vspace{-0.4mm}',
    '\\begin{itemize}[leftmargin=*, itemsep=0.2mm, rightmargin=2ex, label={}]',
    rows,
    '\\end{itemize}',
    '\\vspace{-3.5mm}',
  ].join('\n');
}

// Classic skills table: a fixed-width bold label column ("Languages:" at 11pt;
// the original was 12pt/85pt — 88pt fits "Cloud & Tools:") and \skilltag items.
// The items sit in a top-aligned \parbox so a row that overflows wraps under its
// own first item (hanging indent), not back under the label column.
//
// Comma-separated since 2026-07-26 (external review). The wide-gap-only
// separator the W25 design used made each row read as one undifferentiated run
// of tokens — wherever a skill was two words ("Hugging Face", "Tailwind CSS")
// you could not see where one ended and the next began. The comma rides INSIDE
// the \mbox with its item so it can never orphan to the head of the next line.
function skillsBlockClassic(groups: SkillGroup[]): string {
  const rows = groups
    .map(
      (g) =>
        `  \\item \\makebox[88pt][l]{\\fontsize{11pt}{11pt}\\selectfont\\textbf{${escapeLatex(
          g.category,
        )}:}}%\n        \\parbox[t]{\\dimexpr\\linewidth-88pt\\relax}{\\raggedright ${g.items
          .map((s, i) => `\\skilltag{${escapeLatex(s)}${i < g.items.length - 1 ? ',' : ''}}`)
          .join('')}}`,
    )
    .join('\n');
  return [
    '\\section{\\textbf{Skills}}',
    // Skills used to butt right against its rule while every other section got
    // ~8pt (their first row arrives via \resumeSubheading, which carries a
    // 2.4mm pre-gap). This pads the first row off the rule; it is paid for by
    // the tighter rows below rather than by the page.
    '\\vspace{1.8mm}',
    // 0.2mm rows (was 0.8): the fixed label column already separates the rows,
    // so they read fine tighter — and the reclaimed points buy the top pad
    // above plus the entry gaps in Experience/Projects (William, 2026-07-25).
    '\\begin{itemize}[leftmargin=*, itemsep=0.2mm, rightmargin=2ex, label={}]',
    rows,
    '\\end{itemize}',
    // -4.5mm (modern: -3.5): Skills hands its boundary space to Experience.
    '\\vspace{-4.5mm}',
  ].join('\n');
}

export function generateBody(
  lib: ResumeLibrary,
  sel: Selection,
  variant: ResumeVariant = 'modern',
): string {
  // Section order: Education -> Experience -> Projects -> Skills, both variants
  // (external review, 2026-07-26; previously modern ran Education/Skills/
  // Experience/Projects and classic ran Skills/.../Education).
  //
  // Education leads because he is a current student: program, honours, and grad
  // year are the first filter a co-op recruiter applies. Skills closes because
  // it is the one section that gets read by machines more than by people — an
  // ATS parses the whole document regardless of order, so the keyword block
  // loses nothing at the bottom, while a human scanning top-down now hits real
  // work before a wall of tool names.
  const parts: string[] = [header(lib.profile, variant)];
  const edu = renderSection(lib, sel, 'education', variant);
  const exp = renderSection(lib, sel, 'experience', variant);
  const proj = renderSection(lib, sel, 'projects', variant);
  const skills = variant === 'classic' ? skillsBlockClassic(sel.skills ?? lib.skills) : skillsBlock(sel.skills ?? lib.skills);

  if (edu.trim()) parts.push(sectionBlock('Education', edu));
  if (exp.trim()) parts.push(sectionBlock('Experience', exp));
  if (proj.trim()) parts.push(sectionBlock('Projects', proj));
  parts.push(skills);
  return parts.join('\n\n');
}

export function generateResume(
  lib: ResumeLibrary,
  sel: Selection,
  shell: string,
  variant: ResumeVariant = 'modern',
): string {
  const markerCount = shell.split(BODY_MARKER).length - 1;
  if (markerCount === 0) {
    throw new Error(`shell is missing the ${BODY_MARKER} marker`);
  }
  if (markerCount > 1) {
    throw new Error(`shell has ${markerCount} ${BODY_MARKER} markers; expected exactly one`);
  }
  // Function replacer: avoids `$`-sequences in the body being treated as
  // special replacement patterns ($&, $1, …).
  return shell.replace(BODY_MARKER, () => generateBody(lib, sel, variant));
}
