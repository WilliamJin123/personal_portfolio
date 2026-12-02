// Shared content for every batch-2 design. Facts come from src/resume/data/entries.ts; keep them true.
export const site = {
  name: 'William Jin',
  first: 'William',
  last: 'Jin',
  role: 'Software engineer',
  school: 'University of Waterloo',
  program: 'Software Engineering, 3rd year',
  grad: 'Apr 2028',
  city: 'Waterloo, ON',
  tz: 'America/Toronto',
  status: 'Open to Summer 2027 internships', // William, 2026-11-28
  focus: ['Agentic systems', 'Applied ML', 'Full stack', 'iOS'],
  intro:
    'I build agents, ML systems and the software around them, from the database to the pixels.',
  links: {
    cv: '/resume.pdf',
    github: 'https://github.com/WilliamJin123',
    mail: 'mailto:w3jin@uwaterloo.ca',
    email: 'w3jin@uwaterloo.ca',
    linkedin: 'https://www.linkedin.com/in/william-jin-874b572a1',
    devpost: 'https://devpost.com/jinwilliam-jin',
  },
};

export type Kind = 'project' | 'work' | 'research' | 'hackathon';
export interface Work {
  id: string;
  title: string;
  kind: Kind;
  org?: string; // employer or event
  role?: string;
  year: string;
  date: string;
  line: string; // one sentence, what it is
  about?: string; // /one tab page: 2 sentences, what it does (b36)
  facts: string[]; // 2-3 short proof points
  stack: string[];
  links: { label: string; href: string }[];
  motif: string; // what a generative visual for it could show
}

export const work: Work[] = [
  {
    id: 'autobrowse', title: 'autobrowse', kind: 'project', year: '2026', date: 'Sep 2026 – now',
    line: 'Automates websites that have no API, then replays the steps with no AI model.',
    about: 'Automates websites that have no API. Explore a site once, by hand or with an agent, and autobrowse turns what worked into a script that replays with no AI model.',
    facts: ['When a step breaks, the agent finishes it on the live page and rewrites the step', 'Signs in by itself: stored credentials, its own 2FA codes, one-time codes from your inbox', 'One REST API over 40+ sites: the site’s own API when there’s a token, else the browser'],
    stack: ['TypeScript', 'Playwright', 'patchright', 'Hono', 'Zod', 'Commander', 'pino', 'AWS SDK', 'React', 'Vite'],
    links: [{ label: 'GitHub', href: 'https://github.com/WilliamJin123/autobrowse' }, { label: 'npm', href: 'https://www.npmjs.com/package/@william_jin/autobrowse' }],
    motif: 'a cursor path replayed across page frames; recorded clicks compiling to code',
  },
  {
    id: 'food-for-good', title: 'Food For Good', kind: 'work', org: 'Food For Good', role: 'Software Engineer', year: '2026', date: 'Sep 2026 – now',
    line: 'A volunteer scheduler for a food charity, with role-scoped SQL access and an append-only audit log.',
    facts: ['50+ cron jobs made editable by ops, with a rollback simulator', 'Assignment engine with a Gini fairness report', 'Fixed SQL injection and account takeover in the legacy API'],
    stack: ['TypeScript', 'PostgreSQL', 'MySQL', 'SSE', 'PWA'],
    links: [],
    motif: 'shifts filling a week grid by weighted scores',
  },
  {
    id: 'backtrack', title: 'Backtrack', kind: 'project', year: '2026', date: 'Sep – Oct 2026',
    line: 'An iOS app that keeps the last 5 minutes of audio, so you can save a moment after it happens.',
    about: 'An iOS app that keeps the last 5 minutes of audio, so you can save a moment after it happens. It records the room, and optionally whatever the phone is playing, as two tracks.',
    facts: ['A rolling buffer of short audio files on disk keeps memory flat', 'DeepFilterNet voice cleanup, compiled from Rust, runs on the phone', 'One-tap capture from Control Center, Live Activities, the Action Button and Siri'],
    stack: ['SwiftUI', 'Rust', 'ReplayKit', 'App Intents'],
    links: [],
    motif: 'a ring buffer of waveform; the last 5 minutes lifted out',
  },
  {
    id: 'solana-sdk', title: 'Solana Swift SDK', kind: 'work', org: 'Solana Foundation grant', role: 'Blockchain Developer', year: '2025', date: 'Oct – Dec 2025',
    line: 'Solana’s first official native Swift SDK, built on a $40K Solana Foundation grant.',
    about: 'Solana’s first official native Swift SDK, built on a $40K Solana Foundation grant. iOS apps use it to connect to Solana wallets and sign transactions.',
    facts: ['An encrypted deeplink handshake (X25519), so the app never holds a wallet key', 'A new wallet plugs in by conforming to one protocol', 'A GraphRAG docs agent answers questions over 600+ SDK symbols'],
    stack: ['Swift', 'TweetNaCl', 'Python', 'FalkorDB'],
    links: [{ label: 'GitHub', href: 'https://github.com/The-SolShare-Team' }],
    motif: 'two keys meeting in a handshake; a code graph of symbols',
  },
  {
    id: 'csc', title: 'Policy chatbot', kind: 'work', org: 'Correctional Service of Canada', role: 'AI Engineer', year: '2026', date: 'Jan – May 2026',
    line: 'A chatbot on Azure OpenAI that lets 17,000+ officers and staff query 220+ policy directives.',
    facts: ['+15% search accuracy, +10% grounding on 300 prompts', 'Citation panel links each answer to its source'],
    stack: ['Azure OpenAI', 'AI Search', 'TypeScript'],
    links: [],
    motif: 'an answer with threads running back to source paragraphs',
  },
  {
    id: 'tract', title: 'Tract', kind: 'project', year: '2026', date: 'Feb – Mar 2026',
    line: 'Git-style version control for LLM context: branch, merge and rebase what a model sees.',
    facts: ['Merge conflicts resolved by an LLM', 'Async agent loop of 29 tools', 'More test code than source'],
    stack: ['Python', 'SQLite', 'Pydantic'],
    links: [{ label: 'GitHub', href: 'https://github.com/WilliamJin123/tract' }],
    motif: 'a commit DAG branching and merging',
  },
  {
    id: 'swarm-rag', title: 'Swarm RAG', kind: 'research', year: '2026', date: 'Dec 2025 – Feb 2026',
    line: 'A GraphRAG retriever where an ant-colony swarm searches a 129K-node knowledge graph.',
    facts: ['Swarm rules evolved with MAP-Elites and symbolic regression', '~50 ms per query on GPU'],
    stack: ['PyTorch', 'MAP-Elites'],
    links: [{ label: 'GitHub', href: 'https://github.com/WilliamJin123/swarm_rag' }],
    motif: 'ants laying pheromone trails across a graph',
  },
  {
    id: 'kan-cppn', title: 'KAN-CPPN', kind: 'research', year: '2026', date: 'Feb 2026',
    line: 'A Kolmogorov-Arnold Network from scratch, used as a CPPN that paints images from pixel coordinates.',
    facts: ['B-spline KAN layer checked against SciPy', 'Reproduced a target genome to 9e-4 MSE', 'SGD vs particle swarm vs evolution strategies'],
    stack: ['PyTorch', 'SciPy'],
    links: [{ label: 'GitHub', href: 'https://github.com/WilliamJin123/KAN_picbreedr' }],
    motif: 'a CPPN image: smooth spline-driven colour fields from (x, y, r)',
  },
  {
    id: 'stitch', title: 'Stitch', kind: 'hackathon', org: 'UofTHacks 13', year: '2026', date: 'Jan 2026',
    line: 'A video editor you talk to: describe the clip, and an agent finds, trims and places it.',
    about: 'A video editor you talk to. Describe the clip you want; an agent finds it in your footage, trims it and places it on the timeline.',
    facts: ['15 agent tools edit the live timeline: clips, audio, transitions, narration', 'Twelve Labs search turns a plain-English description into exact timestamps', 'Agent and manual edits share one undo history'],
    stack: ['Next.js', 'Gemini', 'Twelve Labs', 'Veo 3.1', 'FFmpeg'],
    links: [{ label: 'Devpost', href: 'https://devpost.com/software/stitch-30p6ly' }, { label: 'GitHub', href: 'https://github.com/Phalanyx/stitch' }],
    motif: 'clips sliding on a timeline under an agent cursor',
  },
  {
    id: 'hiya', title: 'Hiya', kind: 'project', year: '2026', date: 'May – Jun 2026',
    line: 'A native iOS app for practising social approaches, with an FM synth that renders every sound in code.',
    facts: ['Zero audio assets: sounds from PCM buffers', 'Postgres with row-level security', '198-test suite through a mock repository'],
    stack: ['SwiftUI', 'Supabase', 'AVFoundation'],
    links: [{ label: 'GitHub', href: 'https://github.com/WilliamJin123/Hiya' }],
    motif: 'FM synthesis: a carrier wave bent by a modulator',
  },
  {
    id: 'batch', title: 'Batch', kind: 'project', year: '2026', date: 'Jun – Sep 2026',
    line: 'Version control for recipes: fork a recipe, change it, and pull in updates from the original.',
    about: 'Version control for recipes. Fork a recipe, change it, compare versions, and pull in updates from the original.',
    facts: ['A three-way merge rebuilds a variant when its original changes, and never fails', 'Nutrition is computed per version, converting cups to grams by ingredient density', 'The fork-and-merge history is drawn as an interactive graph'],
    stack: ['TypeScript', 'Next.js', 'Dagre'],
    links: [{ label: 'GitHub', href: 'https://github.com/WilliamJin123/batch' }],
    motif: 'version chains forking and folding back',
  },
  {
    id: 'volleyclip', title: 'VolleyClip', kind: 'project', year: '2026', date: 'Jan – Feb 2026',
    line: 'Cuts a volleyball VOD into clips of one player from a plain-English query.',
    facts: ['Twelve Labs returns exact play timestamps', 'Lossless FFmpeg stream-copy from R2'],
    stack: ['Next.js', 'FastAPI', 'Cloud Run'],
    links: [{ label: 'Live', href: 'https://volleyball-clipper.vercel.app' }, { label: 'GitHub', href: 'https://github.com/WilliamJin123/volleyball-clipper' }],
    motif: 'a long video strip with matching plays cut out',
  },
];

// newer builds for the b36 catalog only; old lab pages map `work` by id
export const more: Work[] = [
  {
    id: 'peers', title: 'peers', kind: 'project', year: '2026', date: 'Oct – Nov 2026',
    line: 'Lets several AI coding agents work in one project folder at once without overwriting each other.',
    about: 'Lets several AI coding agents (Claude Code, Codex, Cursor) work in one project folder at once without overwriting each other. Each agent commits only its own work, and a live 3D office shows who is doing what.',
    facts: ['Tracks who wrote each line, so a shared file commits as separate hunks', 'Guards block git add -A and stash when they would take a peer’s work', 'Hands each idle agent its next task from a shared queue'],
    stack: ['Node.js', 'TypeScript', 'Three.js', 'Ink'],
    links: [{ label: 'Live demo', href: 'https://peers-view.pages.dev/office/?demo' }],
    motif: 'a 3D office: a desk per agent session, files passed between them',
  },
  {
    id: 'strata', title: 'Strata', kind: 'project', year: '2026', date: 'Oct – Nov 2026',
    line: 'An iOS notes app that keeps your goals and big questions above your daily to-do list.',
    about: 'An iOS notes app that keeps your goals and big questions above your daily to-do list. Sort tasks by importance and urgency; every edit and past answer is kept and can be restored.',
    facts: ['Notes are an append-only event log, projected into SQLite', 'Hybrid logical clocks order edits across devices with no server', 'Store screenshots and review films are generated by UI tests'],
    stack: ['SwiftUI', 'CloudKit', 'GRDB', 'WidgetKit'],
    links: [],
    motif: 'goals stacked above tasks, each answer kept with its date',
  },
];

export const jobs = [
  { org: 'Food For Good', role: 'Software Engineer', date: 'Sep 2026 – now' },
  { org: 'Correctional Service of Canada', role: 'AI Engineer', date: 'Jan – May 2026' },
  { org: 'Solana Swift SDK · Solana Foundation grant', role: 'Blockchain Developer', date: 'Oct – Dec 2025' },
  { org: 'UAlberta Energy Mechatronics Lab', role: 'Software Engineer', date: 'Jul – Sep 2025' },
  { org: 'Jindon International', role: 'Full Stack Engineer', date: 'Jun – Jul 2025' },
];

export const stack = {
  Languages: ['Python', 'TypeScript', 'Swift', 'Java', 'C++', 'SQL', 'Rust'],
  'ML / Agents': ['PyTorch', 'Hugging Face', 'Unsloth', 'Agno', 'LangChain', 'OpenAI', 'Anthropic', 'Gemini'],
  Web: ['React', 'Next.js', 'Astro', 'Three.js', 'GSAP', 'FastAPI', 'Node'],
  Data: ['PostgreSQL', 'Supabase', 'SQLite', 'FalkorDB'],
  Cloud: ['AWS', 'Azure', 'GCP', 'Cloudflare', 'Docker'],
};
