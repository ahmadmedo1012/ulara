import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigationType, useSearchParams } from 'react-router-dom';
import type { FilterState } from '../pages/colleges/filter-colleges';

/**
 * useUrlQueryState — two-way binding between the URL search params
 * and the gallery's FilterState.
 *
 * Phase Ω (identity purity): the campus param is retired with the
 * invented campuses — the hook now binds ONLY the search query.
 *
 * Reads are constant-time via useSearchParams().
 * Search edits stay on the same history entry so updating a shareable
 * filter does not reset the scroll position. Typing is debounced 100 ms.
 */

const DEBOUNCE_MS = 100;

export function useUrlQueryState(): {
  state: FilterState;
  setQuery: (q: string) => void;
  clear: () => void;
} {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigation = useNavigationType();
  const { key } = useLocation();
  const urlQuery = searchParams.get('q') ?? '';
  const [liveQuery, setLiveQuery] = useState(urlQuery);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const writes = useRef<string[]>([]);
  const requested = useRef(urlQuery);

  const cancelWrite = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
  }, []);

  useEffect(() => cancelWrite, [cancelWrite]);
  useEffect(() => {
    const acknowledged = navigation === 'REPLACE' ? writes.current.lastIndexOf(urlQuery) : -1;
    if (acknowledged !== -1) {
      // React Router may commit our clear after the reader has started
      // typing again. Acknowledging it must not overwrite the newer edit.
      writes.current.splice(0, acknowledged + 1);
      return;
    }
    writes.current.length = 0;
    requested.current = urlQuery;
    cancelWrite();
    setLiveQuery(urlQuery);
  }, [cancelWrite, key, navigation, urlQuery]);

  const write = useCallback((value: string) => {
    const query = value.trim() ? value : '';
    if (query === requested.current) return;
    requested.current = query;
    writes.current.push(query);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (query) next.set('q', query);
      else next.delete('q');
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const setQuery = useCallback((value: string) => {
    setLiveQuery(value);
    cancelWrite();
    timer.current = setTimeout(() => {
      timer.current = undefined;
      write(value);
    }, DEBOUNCE_MS);
  }, [cancelWrite, write]);

  const clear = useCallback(() => {
    cancelWrite();
    setLiveQuery('');
    write('');
  }, [cancelWrite, write]);

  const state = useMemo<FilterState>(
    () => ({ query: liveQuery }),
    [liveQuery],
  );

  return { state, setQuery, clear };
}
