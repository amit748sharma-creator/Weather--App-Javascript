import { useEffect, useState, useCallback } from 'react';
import { api, ApiError } from './api';

const cache = new Map<string, { at: number; data: unknown }>();
const TTL = 60_000;

/** Fetches JSON with a small in-memory cache, abort-on-unmount and reload(). */
export function useApi<T>(path: string | null, opts: { keepPrevious?: boolean } = {}) {
  const cached = path ? cache.get(path) : undefined;
  const [state, setState] = useState<{ data: T | null; error: ApiError | null; loading: boolean; key: string | null }>({
    data: cached && Date.now() - cached.at < TTL ? (cached.data as T) : null, error: null, loading: !!path && !cached, key: path,
  });
  const [nonce, setNonce] = useState(0);

  if (state.key !== path) {
    const c = path ? cache.get(path) : undefined;
    const fresh = c && Date.now() - c.at < TTL ? (c.data as T) : null;
    // keepPrevious: show the last result (dimmed) while the next one loads, e.g. when filters change.
    setState({ data: fresh ?? (opts.keepPrevious ? state.data : null), error: null, loading: !!path && !fresh, key: path });
  }

  useEffect(() => {
    if (!path) return;
    const ctrl = new AbortController();
    api<T>(path, { signal: ctrl.signal })
      .then((data) => { cache.set(path, { at: Date.now(), data }); setState({ data, error: null, loading: false, key: path }); })
      .catch((e) => { if ((e as Error).name !== 'AbortError') setState((s) => ({ ...s, error: e instanceof ApiError ? e : new ApiError(0, String(e)), loading: false })); });
    return () => ctrl.abort();
  }, [path, nonce]);

  const reload = useCallback(() => { if (path) cache.delete(path); setNonce((n) => n + 1); }, [path]);
  return { ...state, reload };
}

export function clearApiCache() { cache.clear(); }
