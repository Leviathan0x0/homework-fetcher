export type ChangelogCategory = 'feature' | 'fix' | 'performance' | 'security' | 'improvement';

export interface ChangelogCommit {
  sha: string;
  shortSha: string;
  title: string;
  rawTitle: string;
  category: ChangelogCategory;
  scope: string | null;
  prNumber: number | null;
  highlights: string[];
  authorName: string;
  authorLogin: string | null;
  authorAvatarUrl: string | null;
  date: string;
  url: string;
}

export interface ChangelogPayload {
  ok: boolean;
  repoUrl: string;
  branch: string;
  latestSha: string;
  source: 'github' | 'git' | 'snapshot';
  fetchedAt: string;
  commits: ChangelogCommit[];
}

export const GITHUB_REPO_URL = 'https://github.com/Leviathan0x0/homework-fetcher';

interface RawFallbackEntry {
  sha: string;
  title: string;
  rawTitle: string;
  category: ChangelogCategory;
  scope: string | null;
  prNumber: number | null;
  highlights: string[];
  authorName: string;
  authorLogin: string | null;
  date: string;
}

const RAW_FALLBACK_ENTRIES: RawFallbackEntry[] = [
  {
    sha: 'v1.7.2-20261201',
    title: 'Mobile messaging actions, bulk delete, per-user chat clear & startup perf; bump to v1.7.2',
    rawTitle: 'feat(messages): mobile messaging actions, bulk delete, per-user chat clear & startup perf; bump to v1.7.2',
    category: 'feature',
    scope: 'messages',
    prNumber: null,
    highlights: [
      'Tap or long-press messages on mobile for smooth Reply, Select, and Delete options',
      'Bulk-delete multiple own messages at once via POST /api/messages/bulk-delete',
      'Per-user DM chat deletion keeps the peer thread intact and resurfaces on new replies',
      'Mobile sidebar button shown on Messages inbox; hidden only when a chat is open',
      'Self-hosted fonts, WebP login assets, and deferred chunk/Sentry loading',
    ],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-12-01T18:16:00+05:30',
  },
  {
    sha: 'd6e06d9f6ff1720a59f898f6a4831d997effc063',
    title: 'Remove white gap below sign-in surface; bump to v1.7.1',
    rawTitle: 'fix(login): remove white gap below sign-in surface; bump to v1.7.1',
    category: 'fix',
    scope: 'login',
    prNumber: null,
    highlights: [],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-11-29T20:51:04+05:30',
  },
  {
    sha: '84cef19a0dd35922b187905b0a80370b085bf414',
    title: 'Polish messages, filters and preview sidebar; bump to v0.7.0',
    rawTitle: 'feat(ui): polish messages, filters and preview sidebar; bump to v0.7.0',
    category: 'feature',
    scope: 'ui',
    prNumber: null,
    highlights: [],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-11-29T20:44:37+05:30',
  },
  {
    sha: '02944eb90ab5c05b1f81e0ba55b0ad3a2c5066c4',
    title: 'Add What\'s New changelog, progressive blur, and UI polish',
    rawTitle: 'feat(ui): add What\'s New changelog, progressive blur, and UI polish',
    category: 'feature',
    scope: 'ui',
    prNumber: null,
    highlights: [],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-11-29T16:00:55+05:30',
  },
  {
    sha: 'd0ae79af329b8b372d5d25febfb76a8b152e3189',
    title: 'Make the app snappy (startup, navigation, API hot paths) + bug fixes',
    rawTitle: 'perf: make the app snappy (startup, navigation, API hot paths) + bug fixes (#90)',
    category: 'performance',
    scope: null,
    prNumber: 90,
    highlights: [
      'Render-unblocking fonts, mobile-only lazy dock, lazy LoginPage, and idle view prefetch',
      'Memoized HomeworkCard and MessagesView rows with stale-response guards',
      'Async gzip + ETag/304, SQLite pragmas and indexes, coalesced session and calendar loads',
      'Rust API: Argon2 off async workers, concurrent feed decoration, and blob download fix',
    ],
    authorName: 'usehoplite & Guranshbir Singh',
    authorLogin: 'Leviathan0x0',
    date: '2026-11-07T13:50:56+05:30',
  },
  {
    sha: 'b60458d5eb1e18e68bd1f16df1e310e64ba0a46f',
    title: 'Add 3D glass icons to sidebar & mobile dock and liquid glass material',
    rawTitle: 'feat(ui): add 3D glass icons to sidebar & mobile dock and liquid glass material',
    category: 'feature',
    scope: 'ui',
    prNumber: null,
    highlights: [],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-11-07T10:58:54+05:30',
  },
  {
    sha: 'c415d8bd7c461624fbf6457b80ddb62943bf6620',
    title: 'Bump crate manifests to v0.5.0',
    rawTitle: 'chore: bump crate manifests to v0.5.0',
    category: 'improvement',
    scope: null,
    prNumber: null,
    highlights: [],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-10-11T20:27:54+05:30',
  },
  {
    sha: '4c6acbb4751da85d49aa68b473b71514c0101704',
    title: 'Display skeleton pulse below greeting while today homework is fetching',
    rawTitle: 'fix(today): display skeleton pulse below greeting while today homework is fetching',
    category: 'fix',
    scope: 'today',
    prNumber: null,
    highlights: [],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-10-11T19:48:06+05:30',
  },
  {
    sha: 'aabb282c1f0b7e45f729aa4ded2600cf99914bcf',
    title: 'Restore native Vercel serverless API routing and origin handling',
    rawTitle: 'fix(deploy): restore native Vercel serverless API routing and origin handling',
    category: 'fix',
    scope: 'deploy',
    prNumber: null,
    highlights: [],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-10-11T19:35:58+05:30',
  },
  {
    sha: 'cd62c1619f964269b41af6e4b4aa90e298bc772a',
    title: 'Add password recovery, reset requests, and security audit log',
    rawTitle: 'feat(auth): add password recovery, reset requests, and security audit log',
    category: 'feature',
    scope: 'auth',
    prNumber: null,
    highlights: [],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-10-11T19:17:54+05:30',
  },
  {
    sha: '607111080d49b77f102bf62505034f23bb410695',
    title: 'Stop rejecting same-origin requests arriving through the proxy',
    rawTitle: 'fix(auth): stop rejecting same-origin requests arriving through the proxy',
    category: 'fix',
    scope: 'auth',
    prNumber: null,
    highlights: [
      'Prefer x-forwarded-host over internal rewrite Host header for same-origin checks',
    ],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-10-11T17:52:42+05:30',
  },
  {
    sha: 'cbb852ecdfd4cce96039bcd3f8795d2b7f3584f9',
    title: 'Rust backend and account security',
    rawTitle: 'feat(mmss64): Rust backend and account security',
    category: 'feature',
    scope: 'mmss64',
    prNumber: null,
    highlights: [
      'Axum/Tokio service with Argon2 auth, WAL SQLite, and encrypted EduSecure storage',
      'Paginated active-device session management and password rotation',
    ],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-10-11T17:38:29+05:30',
  },
  {
    sha: '76d9d24141e5b541cf9b15730541c6022a8bf75d',
    title: 'Typo-tolerant subject detection and fallback passes',
    rawTitle: 'feat(homework): typo-tolerant subject detection and fallback passes',
    category: 'feature',
    scope: 'homework',
    prNumber: null,
    highlights: [
      'Damerau-Levenshtein matching over diary lines and attachment URLs',
    ],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-09-30T21:37:49+05:30',
  },
  {
    sha: '6afcf730844f767f83a8eeb09c0188d9543cade7',
    title: 'Replace ad-hoc settings controls with shared primitives',
    rawTitle: 'refactor(ui): replace ad-hoc settings controls with shared primitives',
    category: 'improvement',
    scope: 'ui',
    prNumber: null,
    highlights: [],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-09-30T21:37:44+05:30',
  },
  {
    sha: 'db3e1a0dd820d595745e26bf2cb5bb4feba4c9b4',
    title: 'Make header breadcrumbs a real clickable trail',
    rawTitle: 'feat(ui): make header breadcrumbs a real clickable trail',
    category: 'feature',
    scope: 'ui',
    prNumber: null,
    highlights: [],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-09-30T21:37:14+05:30',
  },
  {
    sha: '7707758d83512f14fb067c51dce3dac08754697c',
    title: 'Fail closed on missing key, lock down uploads and origins',
    rawTitle: 'fix(security): fail closed on missing key, lock down uploads and origins',
    category: 'security',
    scope: 'security',
    prNumber: null,
    highlights: [
      'Require encryption key at startup, allowlist assignment attachment MIME types, tighten rate limits',
    ],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-09-30T21:37:08+05:30',
  },
  {
    sha: '62cc4817c1fca8774c2925606c88cd2cc753f9fa',
    title: 'Search bar, zoom icons, tag styling, and link highlighting',
    rawTitle: 'fix(ui): search bar, zoom icons, tag styling, and link highlighting',
    category: 'fix',
    scope: 'ui',
    prNumber: null,
    highlights: [
      'Mobile full-height search bar, unified zoom icons, darker notice tags, allowed-host link rendering',
    ],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-09-28T15:44:09+05:30',
  },
  {
    sha: '465c8e5e098eec7c55f46a2ad365901354196193',
    title: 'Appearance customiser with 20 light and dark themes',
    rawTitle: 'feat(theme): appearance customiser with 20 light and dark themes',
    category: 'feature',
    scope: 'theme',
    prNumber: null,
    highlights: [
      '10 light and 10 dark palettes with oklch tint engine and instant pre-paint theme init',
    ],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-09-25T21:49:35+05:30',
  },
  {
    sha: '06e606482d5661bf47f5ccc20a584edad44a53a1',
    title: 'Refresh dashboard and add settings icons',
    rawTitle: 'feat(ui): refresh dashboard and add settings icons',
    category: 'feature',
    scope: 'ui',
    prNumber: null,
    highlights: [],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-09-24T22:51:32+05:30',
  },
  {
    sha: '8a4a61c5cd953d0e80ac391bb7a5de5e4a601be4',
    title: 'Subject combobox, search type filters, attachment tags, 404 page',
    rawTitle: 'feat(search): subject combobox, search type filters, attachment tags, 404 page',
    category: 'feature',
    scope: 'search',
    prNumber: null,
    highlights: [],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-09-23T22:34:30+05:30',
  },
  {
    sha: '02c2261795957f9cf8d526755240405dc6c61a98',
    title: 'Cover the trailing 7 days instead of top-5 entries',
    rawTitle: 'feat(recent): cover the trailing 7 days instead of top-5 entries',
    category: 'feature',
    scope: 'recent',
    prNumber: null,
    highlights: [],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-09-23T22:34:22+05:30',
  },
  {
    sha: 'acd628b9047655e6cfa1b6dd695e3b8f5c5e287b',
    title: 'Dark-theme palette variants for unDraw art',
    rawTitle: 'feat(illustrations): dark-theme palette variants for unDraw art',
    category: 'feature',
    scope: 'illustrations',
    prNumber: null,
    highlights: [],
    authorName: 'Leviathan0x0',
    authorLogin: 'Leviathan0x0',
    date: '2026-09-23T22:34:16+05:30',
  },
];

export const FALLBACK_CHANGELOG_COMMITS: ChangelogCommit[] = RAW_FALLBACK_ENTRIES.map((entry) => ({
  ...entry,
  shortSha: entry.sha.slice(0, 7),
  authorAvatarUrl: null,
  url: `${GITHUB_REPO_URL}/commit/${entry.sha}`,
}));

export function getFallbackChangelogPayload(): ChangelogPayload {
  return {
    ok: true,
    repoUrl: GITHUB_REPO_URL,
    branch: 'main',
    latestSha: FALLBACK_CHANGELOG_COMMITS[0]?.sha || '',
    source: 'snapshot',
    fetchedAt: new Date().toISOString(),
    commits: FALLBACK_CHANGELOG_COMMITS,
  };
}
