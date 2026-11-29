const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const path = require("node:path");
const { REPO_URL, FALLBACK_COMMITS } = require("./fallbackCommits");

const execFileAsync = promisify(execFile);

const GITHUB_OWNER = "Leviathan0x0";
const GITHUB_REPO = "homework-fetcher";
const GITHUB_BRANCH = "main";
const COMMIT_LIMIT = 25;
const CACHE_TTL_MS = 5 * 60 * 1000;
const REFRESH_COOLDOWN_MS = 15 * 1000;
const FETCH_TIMEOUT_MS = 4000;

let cachedPayload = null;
let cachedAt = 0;
let lastForcedAt = 0;
let inFlightFetch = null;

/**
 * Normalizes a Conventional Commit type/scope into a UI category.
 */
function classifyCommit(rawType, scope, title) {
  const type = String(rawType || "").toLowerCase();
  const normalizedScope = String(scope || "").toLowerCase();
  const lowerTitle = String(title || "").toLowerCase();

  if (normalizedScope === "security" || lowerTitle.includes("security")) {
    return "security";
  }
  if (type === "perf") return "performance";
  if (type === "fix") return "fix";
  if (type === "feat") return "feature";
  return "improvement";
}

/**
 * Parses a raw git commit message into a clean title, category, scope, PR number, and bullet highlights.
 */
function parseCommitMessage(rawMessage) {
  const lines = String(rawMessage || "")
    .replace(/\r\n/g, "\n")
    .split("\n");

  const rawTitle = (lines[0] || "Update").trim();
  const bodyLines = lines.slice(1);

  const prMatch = rawTitle.match(/\s*\(#(\d+)\)\s*$/);
  const prNumber = prMatch ? Number(prMatch[1]) : null;
  const withoutPr = prMatch ? rawTitle.slice(0, prMatch.index).trim() : rawTitle;

  const conventionalMatch = withoutPr.match(/^([a-zA-Z]+)(?:\(([^)]+)\))?!?:\s*(.+)$/);
  const rawType = conventionalMatch ? conventionalMatch[1].toLowerCase() : null;
  const scope = conventionalMatch && conventionalMatch[2] ? conventionalMatch[2].trim() : null;
  const cleanTitleRaw = conventionalMatch ? conventionalMatch[3].trim() : withoutPr;
  const title = cleanTitleRaw
    ? cleanTitleRaw.charAt(0).toUpperCase() + cleanTitleRaw.slice(1)
    : "Project update";

  const category = classifyCommit(rawType, scope, cleanTitleRaw);

  const highlights = [];
  for (const line of bodyLines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^(co-authored-by|signed-off-by|reviewed-by):/i.test(trimmed)) continue;
    if (/^-{3,}$/.test(trimmed)) continue;
    if (/^#{1,3}\s+/.test(trimmed)) continue;

    // Keep bullet points and concise summary sentences; skip verbose diagnostic tables/URLs.
    if (/^[-*]\s+/.test(trimmed)) {
      const cleaned = trimmed.replace(/^[-*]\s+/, "").trim();
      if (cleaned && !/^(feat|fix|perf|chore)\b.*:$/i.test(cleaned)) {
        highlights.push(cleaned);
      }
    } else if (highlights.length < 4 && trimmed.length <= 180) {
      highlights.push(trimmed);
    }
    if (highlights.length >= 6) break;
  }

  return {
    title,
    rawTitle,
    category,
    scope,
    prNumber,
    highlights,
  };
}

function normalizeCommitRecord({
  sha,
  message,
  authorName,
  authorLogin,
  authorAvatarUrl,
  date,
  url,
}) {
  const parsed = parseCommitMessage(message);
  return {
    sha: String(sha || ""),
    shortSha: String(sha || "").slice(0, 7),
    title: parsed.title,
    rawTitle: parsed.rawTitle,
    category: parsed.category,
    scope: parsed.scope,
    prNumber: parsed.prNumber,
    highlights: parsed.highlights,
    authorName: authorName || authorLogin || "Contributor",
    authorLogin: authorLogin || null,
    authorAvatarUrl: authorAvatarUrl || null,
    date: date || new Date().toISOString(),
    url: url || `${REPO_URL}/commit/${sha}`,
  };
}

function normalizeGitHubApiItem(item) {
  const commit = item?.commit || {};
  const author = commit.author || commit.committer || {};
  const ghAuthor = item?.author || item?.committer || {};
  return normalizeCommitRecord({
    sha: item?.sha,
    message: commit.message,
    authorName: author.name || ghAuthor.login,
    authorLogin: ghAuthor.login || null,
    authorAvatarUrl: ghAuthor.avatar_url || null,
    date: author.date || commit.committer?.date,
    url: item?.html_url,
  });
}

async function fetchFromGitHub(fetchImpl = fetch) {
  const endpoint = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/commits?sha=${GITHUB_BRANCH}&per_page=${COMMIT_LIMIT}`;
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "homework-fetcher-changelog",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetchImpl(endpoint, {
      headers,
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`GitHub API responded with ${response.status}`);
    }
    const items = await response.json();
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error("GitHub API returned an empty commit list");
    }
    const commits = items
      .filter((item) => item && item.sha && item.commit?.message)
      .filter((item) => !/^Merge (branch|pull request)\b/i.test(item.commit.message))
      .map(normalizeGitHubApiItem);

    if (commits.length === 0) {
      throw new Error("No non-merge commits returned by GitHub");
    }

    return {
      ok: true,
      repoUrl: REPO_URL,
      branch: GITHUB_BRANCH,
      latestSha: commits[0].sha,
      source: "github",
      fetchedAt: new Date().toISOString(),
      commits,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function readFromLocalGit() {
  const repoRoot = path.resolve(__dirname, "../..");
  const recordSep = "\x1e";
  const fieldSep = "\x1f";
  const format = `%H${fieldSep}%an${fieldSep}%aI${fieldSep}%B${recordSep}`;

  const { stdout } = await execFileAsync(
    "git",
    ["log", "origin/main", `-n`, String(COMMIT_LIMIT), "--no-merges", `--format=${format}`],
    { cwd: repoRoot, timeout: 2500, maxBuffer: 1024 * 1024 }
  );

  const commits = stdout
    .split(recordSep)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [sha, authorName, date, ...messageParts] = entry.split(fieldSep);
      const message = messageParts.join(fieldSep).trim();
      return normalizeCommitRecord({
        sha,
        message,
        authorName,
        authorLogin: authorName === "usehoplite[bot]" ? "usehoplite[bot]" : "Leviathan0x0",
        date,
        url: `${REPO_URL}/commit/${sha}`,
      });
    })
    .filter((c) => Boolean(c.sha));

  if (commits.length === 0) {
    throw new Error("No local git commits found");
  }

  return {
    ok: true,
    repoUrl: REPO_URL,
    branch: GITHUB_BRANCH,
    latestSha: commits[0].sha,
    source: "git",
    fetchedAt: new Date().toISOString(),
    commits,
  };
}

function getFallbackChangelog() {
  const commits = FALLBACK_COMMITS.map(normalizeCommitRecord);
  return {
    ok: true,
    repoUrl: REPO_URL,
    branch: GITHUB_BRANCH,
    latestSha: commits[0]?.sha || "",
    source: "snapshot",
    fetchedAt: new Date().toISOString(),
    commits,
  };
}

/**
 * Returns recent GitHub commits with in-memory caching, coalescing, and offline fallback.
 */
async function getChangelog({ force = false, fetchImpl } = {}) {
  const now = Date.now();

  if (!force && cachedPayload && now - cachedAt < CACHE_TTL_MS) {
    return cachedPayload;
  }

  if (force && cachedPayload && now - lastForcedAt < REFRESH_COOLDOWN_MS) {
    return cachedPayload;
  }

  if (inFlightFetch && !fetchImpl) {
    return inFlightFetch;
  }

  const run = (async () => {
    if (force) lastForcedAt = Date.now();
    try {
      const payload = await fetchFromGitHub(fetchImpl);
      cachedPayload = payload;
      cachedAt = Date.now();
      return payload;
    } catch {
      if (cachedPayload) return cachedPayload;
      try {
        const gitPayload = await readFromLocalGit();
        cachedPayload = gitPayload;
        cachedAt = Date.now();
        return gitPayload;
      } catch {
        return getFallbackChangelog();
      }
    } finally {
      if (!fetchImpl) inFlightFetch = null;
    }
  })();

  if (!fetchImpl) inFlightFetch = run;
  return run;
}

function resetChangelogCacheForTests() {
  cachedPayload = null;
  cachedAt = 0;
  lastForcedAt = 0;
  inFlightFetch = null;
}

module.exports = {
  REPO_URL,
  parseCommitMessage,
  normalizeCommitRecord,
  normalizeGitHubApiItem,
  getFallbackChangelog,
  getChangelog,
  resetChangelogCacheForTests,
};
