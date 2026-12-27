// ============================================================
// File:        useMediaQuery.js
// Path:        client/src/app/useMediaQuery.js
// Project:     Seasonal Entertainment
// Description: Whether a media query matches now, following a resize or a turned phone (a media
//              query list's "change"). Absent in some environments (tests without a stub): then
//              nothing matches.
// ============================================================

import { useCallback, useSyncExternalStore } from 'react';

// query: a media query string, e.g. '(max-width: 999.98px)'.
export function useMediaQuery(query) {
  const subscribe = useCallback(
    (changed) => {
      const media = window.matchMedia?.(query);
      media?.addEventListener('change', changed);
      return () => media?.removeEventListener('change', changed);
    },
    [query]
  );
  return useSyncExternalStore(subscribe, () => Boolean(window.matchMedia?.(query)?.matches));
}
