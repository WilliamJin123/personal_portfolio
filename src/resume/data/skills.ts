import type { SkillGroup } from '../types';

// Mirrors the live site's stack drum (src/pages/index.astro), curated to a
// résumé-appropriate subset — the site is exhaustive + icon-driven; here we keep
// the recognizable, project-backed tools. Not a shared source of truth (the site
// carries per-chip icon URLs in template markup); keep the two in rough sync by hand.
//
// Line budget (William, 2026-07-17): rows should render as ONE line in the
// classic variant. AI/ML used to be the deliberate two-line exception; since
// the "LLM APIs (...)" item came off (below) it fits one line like the rest.
// Concepts is now the exception and stays one — it carries nine JD keywords
// and wraps to a second line, which is fine where it sits (last row, page has
// room, the wrap breaks cleanly between items rather than orphaning one).
// Test any change against both PDFs.
//
// Concepts row (2026-07-17, from the AngelinaWang_Bitgo comparison): concept
// keywords JDs search for that a pure-tools section never matches — and the
// only place "RAG" survives on the résumé since the CSC bullet now says "AI
// chatbot". Every item must stay bullet-evidenced.
//
// Rebalanced 2026-07-26 (external review: "concepts should be more broad &
// tailored to job description keywords"). The row had drifted specialist —
// "LLM Evals & Observability" and "Fine-Tuning" are things a JD names only if
// it is already an LLM-infra posting, and he is applying to general SWE roles.
// Traded both for the terms ordinary SWE postings actually spell out, each
// still bullet-evidenced: Backend Development (Jindon Java/Oracle, UAlberta SQL
// Server, SolShare Firebase), Full-Stack Development (Stitch, VolleyClip),
// Data Structures & Algorithms (CS 240 on the Education line), Object-Oriented
// Programming (Java/Swift/C++). The AI concepts that ARE his differentiator
// (RAG, AI Agents, GenAI) stay. CI/CD, Agile, Distributed Systems still held
// out — no bullet evidence; add only with William's say-so.
//
// Off the résumé (carousel-only): Astro, Three.js, GSAP, Prisma, MySQL, SQLite,
// Firebase, smolagents, Jupyter, Selenium, FFmpeg, and AWS (swapped out for
// GCP/Cloudflare/Vercel — William, 2026-07-17: no bullet evidences AWS).
// FastAPI dropped + Express → Express.js: the Full Stack row must fit its line;
// re-add FastAPI per JD.
export const skills: SkillGroup[] = [
  {
    // First row: AI leads — the carousel gives it two of seven slides
    // (04 ML/Data + 05 LLMs/Agents), merged into one two-line row here.
    category: 'AI/ML',
    items: [
      // scikit-learn + SciPy off (William, 2026-07-17: not confident enough
      // to defend them in an interview) — re-add per JD only if he says so.
      // Order (adversarial pass 2026-07-18): differentiators lead — row
      // starts get read; NumPy/Pandas are table stakes, so they sit last
      // before the APIs item. "Hugging Face" is the company's own spelling
      // (two words) — an ATS matching a JD's "Hugging Face" never matched
      // the one-word form. "etc." cut from the parenthetical: hand-waving
      // that no matcher rewards.
      // "LLM APIs (Anthropic Claude, OpenAI, Gemini, Cohere, Cerebras)" removed
      // 2026-07-26 (external review). It was the single longest item on the
      // page and cost the row an entire second line, and "LLM APIs" is not a
      // skill — calling a hosted endpoint is not a competency a screener
      // credits. The provider names it carried are not lost: Gemini survives in
      // the Stitch bullet and Cohere in SolShare's, where they are attached to
      // something he actually built.
      'PyTorch', 'Hugging Face', 'Unsloth', 'LangChain', 'LangSmith',
      'Agno', 'NumPy', 'Pandas',
    ],
  },
  {
    category: 'Languages',
    items: ['Python', 'TypeScript', 'JavaScript', 'Java', 'Swift', 'C++', 'SQL'],
  },
  {
    // Frontend + Backend merged into one row — five rows ate too much vertical
    // space on the one-pager and both lines ran short.
    category: 'Full Stack',
    // Supabase came off the row to make room for "Tailwind CSS" (the page's
    // only verbatim "CSS"); it is back as of 2026-07-26, on the width the
    // shorter comma separator freed. It is bullet-evidenced twice (Stitch,
    // Hiya) and is a name reviewers recognize on sight.
    // MySQL (carousel-backed, on Angelina's skills too) joined once
    // plain-weight tags freed the width; Firebase tried and wrapped the line.
    // Order (2026-07-18): web UI -> mobile UI -> server -> data; Tailwind
    // used to sit after SwiftUI, splitting the web cluster mid-row.
    items: ['React', 'Next.js', 'Tailwind CSS', 'SwiftUI', 'Node.js', 'Express.js', 'Hono', 'PostgreSQL', 'MySQL', 'Supabase'],
  },
  {
    // "Cloud & DevOps" collided with the item column in the classic shell's
    // fixed-width label cell; "Infra" is as wide as the old "Tools".
    category: 'Cloud & Infra',
    // Claude Code removed 2026-07-26 (external review). It is genuinely his
    // daily driver and tract ships a ClaudeCodeClient backend, but listing an
    // AI coding assistant as a skill reads to a screener as a claim that using
    // one is an achievement, and at some shops it reads worse than that. The
    // work it produced is on the page; the tool does not need to be.
    // OpenTelemetry belongs in this row (observability tooling is infra, not an
    // AI library or a concept), beside Docker — platforms (Azure..Vercel) ->
    // runtime infra (Docker, OTel) -> dev tools.
    // GCP: flagged 2026-07-18 — no audited project shows GCP infra (Gemini
    // API calls aren't GCP); kept pending William's own evidence.
    // Rebuilt 2026-10-19 (William: "I use a lot of AWS now"). Evidence, all
    // in repos he wrote solo: AWS = wren/deploy/terraform (Lambda, S3, SSM,
    // IAM, CloudWatch) + @aws-sdk clients for EC2/Route 53/CloudFront;
    // Cloudflare Workers = wren apps (llm-gateway, phone) on wrangler;
    // Terraform = same folder; GitHub Actions = ci/release/deploy workflows
    // in wren, autobrowse, credvault, mailifier; Restate retired 2026-11-16 (own runtime: wren Postgres, autobrowse SQLite)
    // durable workflows. Playwright is off the row for width; it is in the
    // autobrowse bullet text, where an ATS still matches it.
    // OFF: GCP (never evidenced), Vercel, OpenTelemetry (only Tract had it,
    // and Tract is off the page), Git and Linux (assumed of every engineer;
    // the row must fit one line), SSM (cut from the AWS list on width).
    items: ['AWS (Lambda, EC2, S3)', 'Cloudflare Workers', 'Azure', 'Terraform', 'Docker', 'GitHub Actions'],
  },
  {
    category: 'Concepts',
    items: [
      // Order: the broad terms a general SWE posting screens on lead, the AI
      // specialization follows. "Machine Learning" is the row's only verbatim
      // "Machine Learning" on the page — dumb matchers don't expand "AI/ML".
      // "Object-Oriented Programming" spelled out, not "OOP": JDs write it long
      // and a literal matcher never expands the acronym (the earlier row used
      // OOP only because it was edge-to-edge on width).
      // "GenAI" not "GenAI/LLMs": the LLM token already lives in the AI/ML
      // row, and the slash form wrapped the line.
      // "Software Development" cut on width: it is the one term on the row that
      // the rest of the page already proves twice over, so it was the cheapest
      // line to buy back.
      // 2026-10-19: Distributed Systems (Restate durable workflows, a
      // leased worker at Food For Good) and CI/CD (GitHub Actions above)
      // now have evidence and come on; GenAI comes off for width (RAG and
      // AI Agents carry the AI story).
      'Backend Development', 'Full-Stack Development', 'Distributed Systems',
      'Data Structures & Algorithms', 'Object-Oriented Programming',
      'REST APIs', 'CI/CD', 'Machine Learning', 'RAG', 'AI Agents',
    ],
  },
];

// Short sets, one per page (William 2026-11-25: "lean down on skills heavily ...
// skills needs to be specialized"). `skills` above stays the full library.
// Each item has bullet or repo evidence; nothing is added for a JD alone.
export const skillSets: Record<string, SkillGroup[]> = {
  general: [
    { category: 'Languages', items: ['TypeScript', 'Python', 'Java', 'Swift', 'SQL'] },
    { category: 'Frameworks', items: ['React', 'Next.js', 'Node.js', 'Express.js', 'PyTorch'] },
    { category: 'Data & Infra', items: ['PostgreSQL', 'MySQL', 'AWS', 'Azure', 'Docker', 'GitHub Actions'] },
  ],
  // Shopify: product, UI and architecture (William 2026-11-25; infra/security lean dropped).
  // AWS evidence (Terraform + @aws-sdk, all commits William's): wren/deploy/terraform
  // (74 commits: S3, SSM, Lambda, IAM, CloudWatch, CloudFront, EC2), autobrowse/deploy/terraform (18).
  shopify: [
    { category: 'Languages', items: ['TypeScript', 'JavaScript', 'Python', 'Java', 'SQL'] },
    { category: 'Web', items: ['React', 'Next.js', 'Tailwind CSS', 'Node.js', 'Express.js', 'REST APIs'] },
    { category: 'Data & Cloud', items: ['MySQL', 'PostgreSQL', 'AWS', 'Docker', 'GitHub Actions'] },
  ],
  // Role sets (2026-11-30): each leads with what that lane's postings screen on. Same rule: every item has bullet or repo evidence.
  backend: [
    { category: 'Languages', items: ['TypeScript', 'Python', 'Java', 'SQL'] },
    { category: 'Backend', items: ['Node.js', 'Express.js', 'Hono', 'REST APIs', 'Distributed Systems'] },
    { category: 'Data & Infra', items: ['PostgreSQL', 'MySQL', 'AWS', 'Terraform', 'Docker', 'GitHub Actions'] },
  ],
  fullstack: [
    { category: 'Languages', items: ['TypeScript', 'JavaScript', 'Python', 'Java', 'SQL'] },
    { category: 'Web', items: ['React', 'Next.js', 'Tailwind CSS', 'Node.js', 'Express.js', 'Supabase'] },
    { category: 'Data & Cloud', items: ['PostgreSQL', 'MySQL', 'AWS', 'Docker', 'GitHub Actions'] },
  ],
  frontend: [
    { category: 'Languages', items: ['TypeScript', 'JavaScript', 'Swift', 'Python', 'SQL'] },
    { category: 'Web', items: ['React', 'Next.js', 'Tailwind CSS', 'SwiftUI', 'Node.js', 'REST APIs'] },
    { category: 'Data & Cloud', items: ['PostgreSQL', 'Supabase', 'AWS', 'Cloudflare Workers', 'GitHub Actions'] },
  ],
  mobile: [
    { category: 'Languages', items: ['Swift', 'TypeScript', 'Python', 'C++', 'SQL'] },
    { category: 'Mobile & Web', items: ['SwiftUI', 'React', 'Next.js', 'Node.js', 'REST APIs'] },
    { category: 'Data & Cloud', items: ['Supabase', 'PostgreSQL', 'AWS', 'Docker', 'GitHub Actions'] },
  ],
  ml: [
    { category: 'Languages', items: ['Python', 'TypeScript', 'Java', 'SQL'] },
    { category: 'AI/ML', items: ['PyTorch', 'Hugging Face', 'Unsloth', 'LangChain', 'Agno', 'NumPy', 'Pandas'] },
    { category: 'Data & Infra', items: ['PostgreSQL', 'AWS', 'Docker', 'GitHub Actions', 'RAG', 'AI Agents'] },
  ],
  fintech: [
    { category: 'Languages', items: ['TypeScript', 'Python', 'Java', 'SQL'] },
    { category: 'Backend', items: ['Node.js', 'Express.js', 'REST APIs', 'Distributed Systems'] },
    { category: 'Data & Infra', items: ['PostgreSQL', 'MySQL', 'AWS', 'Terraform', 'Docker', 'GitHub Actions'] },
  ],
  // 2026-12-01: data (analyst, BI, data eng/science) and systems (embedded, firmware, robotics, security, compiler) replace the classic catch-all.
  // data evidence: Jindon Oracle SQL, UAlberta SQL Server + Folium + Selenium, email-llm Pandas/NumPy
  data: [
    { category: 'Languages', items: ['Python', 'SQL', 'TypeScript', 'Java'] },
    { category: 'Data & ML', items: ['Pandas', 'NumPy', 'PyTorch', 'Selenium', 'Folium', 'Hugging Face'] },
    { category: 'Data Stores', items: ['PostgreSQL', 'MySQL', 'Oracle', 'SQL Server', 'Azure', 'AWS'] },
  ],
  // systems evidence: Backtrack Rust C library + memory caps, autobrowse vault (AES-256-GCM, KMS), FFG security fixes
  systems: [
    { category: 'Languages', items: ['C++', 'Rust', 'Swift', 'Python', 'TypeScript', 'SQL'] },
    { category: 'Systems', items: ['Node.js', 'Playwright', 'SwiftUI', 'PyTorch', 'REST APIs'] },
    { category: 'Security & Infra', items: ['AWS KMS', 'AES-256-GCM', 'Terraform', 'Docker', 'GitHub Actions'] },
  ],
};
