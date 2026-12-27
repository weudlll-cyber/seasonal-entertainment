// ============================================================
// File:        useNarrowWindow.js
// Path:        client/src/calls/useNarrowWindow.js
// Project:     Seasonal Entertainment
// Description: Whether the window is narrow: under 1000 px wide, the call page's own narrow
//              breakpoint (callPage.css: one column, the chat a drawer). The call page's
//              "Games with sign-up open" box is one collapsed line then (OpenGamesBox.jsx; decided
//              2026-12-03), and always open on every wider window, whatever its height. A media
//              query, so it follows a resize or a turned phone; the same limit as callPage.css and
//              callOpenGames.css (narrowWindowCss.test.js keeps the three in step).
// ============================================================

import { useSyncExternalStore } from 'react';

export const NARROW_WINDOW_QUERY = '(max-width: 999.98px)';

// Absent in some environments (tests without a stub): then the window counts as wide.
const media = () => window.matchMedia?.(NARROW_WINDOW_QUERY);

function subscribe(changed) {
  const query = media();
  query?.addEventListener('change', changed);
  return () => query?.removeEventListener('change', changed);
}

export function useNarrowWindow() {
  return useSyncExternalStore(subscribe, () => Boolean(media()?.matches));
}
