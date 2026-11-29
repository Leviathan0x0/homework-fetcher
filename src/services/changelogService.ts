import { apiFetch, apiJson } from '../lib/api';
import type { ChangelogPayload } from '../data/changelog';

const CHANGELOG_TIMEOUT_MS = 5000;

export async function fetchChangelog(options?: { force?: boolean }): Promise<ChangelogPayload> {
  const force = Boolean(options?.force);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), CHANGELOG_TIMEOUT_MS);

  try {
    const url = force ? '/api/changelog?refresh=1' : '/api/changelog';
    const res = await apiFetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Changelog request failed (${res.status})`);
    }
    const data = await apiJson<ChangelogPayload>(res);
    if (!data || !Array.isArray(data.commits) || data.commits.length === 0) {
      throw new Error('Empty changelog payload');
    }
    return data;
  } catch {
    const { getFallbackChangelogPayload } = await import('../data/changelog');
    return getFallbackChangelogPayload();
  } finally {
    window.clearTimeout(timer);
  }
}
