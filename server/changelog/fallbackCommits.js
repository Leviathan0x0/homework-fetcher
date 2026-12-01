/**
 * Curated fallback snapshot of recent commits pushed to origin/main.
 * Used when the GitHub API is unreachable or rate-limited and `.git` is unavailable
 * (e.g. shallow serverless deploys).
 */
const REPO_URL = "https://github.com/Leviathan0x0/homework-fetcher";

const FALLBACK_COMMITS = [
  {
    sha: "v1.7.2-20261201",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-12-01T18:16:00+05:30",
    message:
      "feat(messages): mobile messaging actions, bulk delete, per-user chat clear & startup perf; bump to v1.7.2\n" +
      "- Tap or long-press messages on mobile for smooth Reply, Select, and Delete options\n" +
      "- Bulk-delete multiple own messages at once via POST /api/messages/bulk-delete\n" +
      "- Per-user DM chat deletion keeps the peer thread intact and resurfaces on new replies\n" +
      "- Mobile sidebar button shown on Messages inbox; hidden only when a chat is open\n" +
      "- Self-hosted fonts, WebP login assets, and deferred chunk/Sentry loading",
  },
  {
    sha: "d6e06d9f6ff1720a59f898f6a4831d997effc063",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-11-29T20:51:04+05:30",
    message: "fix(login): remove white gap below sign-in surface; bump to v1.7.1",
  },
  {
    sha: "84cef19a0dd35922b187905b0a80370b085bf414",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-11-29T20:44:37+05:30",
    message: "feat(ui): polish messages, filters and preview sidebar; bump to v0.7.0",
  },
  {
    sha: "02944eb90ab5c05b1f81e0ba55b0ad3a2c5066c4",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-11-29T16:00:55+05:30",
    message: "feat(ui): add What's New changelog, progressive blur, and UI polish",
  },
  {
    sha: "d0ae79af329b8b372d5d25febfb76a8b152e3189",
    authorName: "usehoplite & Guranshbir Singh",
    authorLogin: "Leviathan0x0",
    date: "2026-11-07T13:50:56+05:30",
    message:
      "perf: make the app snappy (startup, navigation, API hot paths) + bug fixes (#90)\n" +
      "- Render-unblocking fonts, mobile-only lazy dock, lazy LoginPage, and idle view prefetch\n" +
      "- Memoized HomeworkCard and MessagesView rows with stale-response guards\n" +
      "- Async gzip + ETag/304, SQLite pragmas and indexes, coalesced session and calendar loads\n" +
      "- Rust API: Argon2 off async workers, concurrent feed decoration, and blob download fix",
  },
  {
    sha: "b60458d5eb1e18e68bd1f16df1e310e64ba0a46f",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-11-07T10:58:54+05:30",
    message: "feat(ui): add 3D glass icons to sidebar & mobile dock and liquid glass material",
  },
  {
    sha: "c415d8bd7c461624fbf6457b80ddb62943bf6620",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-10-11T20:27:54+05:30",
    message: "chore: bump crate manifests to v0.5.0",
  },
  {
    sha: "4c6acbb4751da85d49aa68b473b71514c0101704",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-10-11T19:48:06+05:30",
    message: "fix(today): display skeleton pulse below greeting while today homework is fetching",
  },
  {
    sha: "aabb282c1f0b7e45f729aa4ded2600cf99914bcf",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-10-11T19:35:58+05:30",
    message: "fix(deploy): restore native Vercel serverless API routing and origin handling",
  },
  {
    sha: "cd62c1619f964269b41af6e4b4aa90e298bc772a",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-10-11T19:17:54+05:30",
    message: "feat(auth): add password recovery, reset requests, and security audit log",
  },
  {
    sha: "607111080d49b77f102bf62505034f23bb410695",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-10-11T17:52:42+05:30",
    message:
      "fix(auth): stop rejecting same-origin requests arriving through the proxy\n" +
      "- Prefer x-forwarded-host over internal rewrite Host header for same-origin CSRF checks",
  },
  {
    sha: "cbb852ecdfd4cce96039bcd3f8795d2b7f3584f9",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-10-11T17:38:29+05:30",
    message:
      "feat(mmss64): Rust backend and account security\n" +
      "- Axum/Tokio service with Argon2 auth, WAL SQLite, and encrypted EduSecure storage\n" +
      "- Paginated active-device session management and password rotation",
  },
  {
    sha: "76d9d24141e5b541cf9b15730541c6022a8bf75d",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-09-30T21:37:49+05:30",
    message:
      "feat(homework): typo-tolerant subject detection and fallback passes\n" +
      "- Damerau-Levenshtein matching over diary lines and attachment URLs",
  },
  {
    sha: "6afcf730844f767f83a8eeb09c0188d9543cade7",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-09-30T21:37:44+05:30",
    message: "refactor(ui): replace ad-hoc settings controls with shared primitives",
  },
  {
    sha: "db3e1a0dd820d595745e26bf2cb5bb4feba4c9b4",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-09-30T21:37:14+05:30",
    message: "feat(ui): make header breadcrumbs a real clickable trail",
  },
  {
    sha: "7707758d83512f14fb067c51dce3dac08754697c",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-09-30T21:37:08+05:30",
    message:
      "fix(security): fail closed on missing key, lock down uploads and origins\n" +
      "- Require encryption key at startup, allowlist assignment attachment MIME types, tighten rate limits",
  },
  {
    sha: "62cc4817c1fca8774c2925606c88cd2cc753f9fa",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-09-28T15:44:09+05:30",
    message:
      "fix(ui): search bar, zoom icons, tag styling, and link highlighting\n" +
      "- Mobile full-height search bar, unified zoom icons, darker notice tags, allowed-host link rendering",
  },
  {
    sha: "465c8e5e098eec7c55f46a2ad365901354196193",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-09-25T21:49:35+05:30",
    message:
      "feat(theme): appearance customiser with 20 light and dark themes\n" +
      "- 10 light and 10 dark palettes with oklch tint engine and instant pre-paint theme init",
  },
  {
    sha: "06e606482d5661bf47f5ccc20a584edad44a53a1",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-09-24T22:51:32+05:30",
    message: "feat(ui): refresh dashboard and add settings icons",
  },
  {
    sha: "8a4a61c5cd953d0e80ac391bb7a5de5e4a601be4",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-09-23T22:34:30+05:30",
    message:
      "feat(search): subject combobox, search type filters, attachment tags, 404 page",
  },
  {
    sha: "02c2261795957f9cf8d526755240405dc6c61a98",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-09-23T22:34:22+05:30",
    message: "feat(recent): cover the trailing 7 days instead of top-5 entries",
  },
  {
    sha: "acd628b9047655e6cfa1b6dd695e3b8f5c5e287b",
    authorName: "Leviathan0x0",
    authorLogin: "Leviathan0x0",
    date: "2026-09-23T22:34:16+05:30",
    message: "feat(illustrations): dark-theme palette variants for unDraw art",
  },
].map((entry) => ({
  ...entry,
  url: `${REPO_URL}/commit/${entry.sha}`,
}));

module.exports = {
  REPO_URL,
  FALLBACK_COMMITS,
};
