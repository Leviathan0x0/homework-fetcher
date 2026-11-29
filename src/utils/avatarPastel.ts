/** Deterministic pastel tint for an avatar fallback, keyed by its seed. */
const PASTELS = [
  { bg: 'bg-rose-200 dark:bg-rose-900/70', text: 'text-rose-800 dark:text-rose-200' },
  { bg: 'bg-orange-200 dark:bg-orange-900/70', text: 'text-orange-800 dark:text-orange-200' },
  { bg: 'bg-amber-200 dark:bg-amber-900/70', text: 'text-amber-900 dark:text-amber-200' },
  { bg: 'bg-lime-200 dark:bg-lime-900/70', text: 'text-lime-800 dark:text-lime-200' },
  { bg: 'bg-emerald-200 dark:bg-emerald-900/70', text: 'text-emerald-800 dark:text-emerald-200' },
  { bg: 'bg-teal-200 dark:bg-teal-900/70', text: 'text-teal-800 dark:text-teal-200' },
  { bg: 'bg-sky-200 dark:bg-sky-900/70', text: 'text-sky-800 dark:text-sky-200' },
  { bg: 'bg-indigo-200 dark:bg-indigo-900/70', text: 'text-indigo-800 dark:text-indigo-200' },
  { bg: 'bg-violet-200 dark:bg-violet-900/70', text: 'text-violet-800 dark:text-violet-200' },
  { bg: 'bg-fuchsia-200 dark:bg-fuchsia-900/70', text: 'text-fuchsia-800 dark:text-fuchsia-200' },
  { bg: 'bg-pink-200 dark:bg-pink-900/70', text: 'text-pink-800 dark:text-pink-200' },
] as const;

export function avatarPastel(seed?: string | null): { bg: string; text: string } {
  const value = String(seed ?? '');
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return PASTELS[Math.abs(hash) % PASTELS.length];
}
