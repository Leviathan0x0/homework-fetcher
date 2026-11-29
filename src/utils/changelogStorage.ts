export const CHANGELOG_DISMISSED_SHA_KEY = 'mmss_changelog_dismissed_sha';

export function getDismissedChangelogSha(): string | null {
  try {
    const value = localStorage.getItem(CHANGELOG_DISMISSED_SHA_KEY);
    return value && value.trim() ? value.trim() : null;
  } catch {
    return null;
  }
}

export function setDismissedChangelogSha(sha: string): void {
  if (!sha || !sha.trim()) return;
  try {
    localStorage.setItem(CHANGELOG_DISMISSED_SHA_KEY, sha.trim());
  } catch {
    // Ignore storage errors (private browsing / quota).
  }
}

export function hasUnseenChangelogUpdate(latestSha: string | null | undefined): boolean {
  const normalized = typeof latestSha === 'string' ? latestSha.trim() : '';
  if (!normalized) return false;
  return getDismissedChangelogSha() !== normalized;
}
