import { useCallback, useState } from "react";

/**
 * Explicit load lifecycle for cached-and-revalidate screens.
 *
 * Replaces the repeated `data + isLoading + error` triple. With three
 * loosely-coupled values, callers could not tell "first load, nothing to
 * show" apart from "background refresh over stale rows", and could leave
 * `isLoading && error` set at once. The discriminated union makes the four
 * honest states the only representable ones, and the selectors below give
 * views (and agents) a single place to match on.
 */
export type LoadState<T> =
  | { status: "initial"; data: T; error: null }
  | { status: "loading"; data: T; error: null }
  | { status: "ready"; data: T; error: null }
  | { status: "error"; data: T; error: string };

/** True while the screen has nothing to show yet (full-screen skeleton). */
export function isLoadInitial<T>(state: LoadState<T>): boolean {
  return state.status === "initial";
}

/** True while background-refreshing over cached rows (dim, not skeleton). */
export function isLoadRefreshing<T>(state: LoadState<T>): boolean {
  return state.status === "loading";
}

/** Back-compat boolean: any in-flight load. */
export function isLoadLoading<T>(state: LoadState<T>): boolean {
  return state.status === "initial" || state.status === "loading";
}

function emptyStatus<T>(data: T, isEmpty: (data: T) => boolean): "initial" | "ready" {
  return isEmpty(data) ? "initial" : "ready";
}

export interface UseLoadState<T> {
  state: LoadState<T>;
  /** Mark a fetch in flight: initial when nothing is cached, else revalidating. */
  begin: () => void;
  succeed: (data: T) => void;
  /** Functional local mutation (optimistic update) preserving any status. */
  update: (fn: (prev: T) => T) => void;
  fail: (message: string) => void;
  /** Clear an error back to ready, keeping data (e.g. after a successful submit). */
  clearError: () => void;
  /** Replace cached data (e.g. on a filter/key change) without fetching. */
  reset: (data: T) => void;
}

export function useLoadState<T>(
  initialData: T | (() => T),
  isEmpty: (data: T) => boolean,
): UseLoadState<T> {
  const [state, setState] = useState<LoadState<T>>(() => {
    const data = typeof initialData === "function" ? (initialData as () => T)() : initialData;
    return { status: emptyStatus(data, isEmpty), data, error: null };
  });

  const begin = useCallback(() => {
    setState((prev) => ({
      status: isEmpty(prev.data) ? "initial" : "loading",
      data: prev.data,
      error: null,
    }));
  }, [isEmpty]);

  const succeed = useCallback((data: T) => {
    setState({ status: "ready", data, error: null });
  }, []);

  const update = useCallback((fn: (prev: T) => T) => {
    setState((prev) => ({ status: prev.status, data: fn(prev.data), error: prev.error }) as LoadState<T>);
  }, []);

  const fail = useCallback((message: string) => {
    setState((prev) => ({ status: "error", data: prev.data, error: message }));
  }, []);

  const clearError = useCallback(() => {
    setState((prev) =>
      prev.status === "error" ? { status: "ready", data: prev.data, error: null } : prev,
    );
  }, []);

  const reset = useCallback(
    (data: T) => {
      setState({ status: emptyStatus(data, isEmpty), data, error: null });
    },
    [isEmpty],
  );

  return { state, begin, succeed, update, fail, clearError, reset };
}
