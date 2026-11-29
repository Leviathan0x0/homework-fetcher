const test = require("node:test");
const assert = require("node:assert/strict");
const {
  parseCommitMessage,
  normalizeGitHubApiItem,
  getChangelog,
  resetChangelogCacheForTests,
} = require("../../server/changelog/changelogService");

test("parseCommitMessage extracts conventional type, scope, PR number, and highlights", () => {
  const parsed = parseCommitMessage(
    "perf(api): speed up startup and feed hot paths (#90)\n" +
      "- Async gzip compression and ETag support\n" +
      "- Coalesced session lookups\n" +
      "\n" +
      "Co-authored-by: Test User <test@example.com>"
  );

  assert.equal(parsed.title, "Speed up startup and feed hot paths");
  assert.equal(parsed.category, "performance");
  assert.equal(parsed.scope, "api");
  assert.equal(parsed.prNumber, 90);
  assert.deepEqual(parsed.highlights, [
    "Async gzip compression and ETag support",
    "Coalesced session lookups",
  ]);
});

test("parseCommitMessage classifies security fixes as security", () => {
  const parsed = parseCommitMessage("fix(security): fail closed on missing encryption key");
  assert.equal(parsed.category, "security");
  assert.equal(parsed.scope, "security");
  assert.equal(parsed.title, "Fail closed on missing encryption key");
});

test("normalizeGitHubApiItem normalizes GitHub REST API commit payload", () => {
  const normalized = normalizeGitHubApiItem({
    sha: "abc1234def567890",
    html_url: "https://github.com/Leviathan0x0/homework-fetcher/commit/abc1234def567890",
    commit: {
      message: "feat(ui): add changelog panel",
      author: {
        name: "Guranshbir Singh",
        date: "2026-11-28T10:00:00Z",
      },
    },
    author: {
      login: "Leviathan0x0",
      avatar_url: "https://avatars.githubusercontent.com/u/1?v=4",
    },
  });

  assert.equal(normalized.shortSha, "abc1234");
  assert.equal(normalized.category, "feature");
  assert.equal(normalized.scope, "ui");
  assert.equal(normalized.authorLogin, "Leviathan0x0");
  assert.equal(normalized.authorAvatarUrl, "https://avatars.githubusercontent.com/u/1?v=4");
});

test("getChangelog fetches from GitHub and filters out merge commits", async () => {
  resetChangelogCacheForTests();
  const mockResponse = [
    {
      sha: "1111111111111111111111111111111111111111",
      html_url: "https://github.com/Leviathan0x0/homework-fetcher/commit/1111111",
      commit: {
        message: "Merge pull request #99 from Leviathan0x0/branch",
        author: { name: "Leviathan0x0", date: "2026-11-28T11:00:00Z" },
      },
    },
    {
      sha: "2222222222222222222222222222222222222222",
      html_url: "https://github.com/Leviathan0x0/homework-fetcher/commit/2222222",
      commit: {
        message: "feat(ui): add responsive changelog panel",
        author: { name: "Leviathan0x0", date: "2026-11-28T10:30:00Z" },
      },
      author: { login: "Leviathan0x0" },
    },
  ];

  const payload = await getChangelog({
    force: true,
    fetchImpl: async () => ({
      ok: true,
      json: async () => mockResponse,
    }),
  });

  assert.equal(payload.source, "github");
  assert.equal(payload.latestSha, "2222222222222222222222222222222222222222");
  assert.equal(payload.commits.length, 1);
  assert.equal(payload.commits[0].title, "Add responsive changelog panel");
});

test("getChangelog falls back cleanly when GitHub API errors", async () => {
  resetChangelogCacheForTests();
  const payload = await getChangelog({
    force: true,
    fetchImpl: async () => {
      throw new Error("Network unreachable");
    },
  });

  assert.equal(payload.ok, true);
  assert.ok(payload.commits.length > 0);
  assert.ok(payload.latestSha);
  assert.ok(["git", "snapshot"].includes(payload.source));
});
