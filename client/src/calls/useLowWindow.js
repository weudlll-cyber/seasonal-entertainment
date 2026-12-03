// ============================================================
// File:        useLowWindow.js
// Path:        client/src/calls/useLowWindow.js
// Project:     Seasonal Entertainment
// Description: Whether the window is very low: 640 px or less (decided 2026-12-03). The call page's
//              "Games with sign-up open" box starts collapsed then (OpenGamesBox.jsx). A media
//              query, so it follows a resize or a turned phone; the same limit as the one in
//              callOpenGames.css.
// ============================================================

import { useSyncExternalStore } from 'react';

export const LOW_WINDOW_QUERY = '(max-height: 640px)';

// Absent in some environments (tests without a stub): then the window counts as not low.
const media = () => window.matchMedia?.(LOW_WINDOW_QUERY);

function subscribe(changed) {
  const query = media();
  query?.addEventListener('change', changed);
  return () => query?.removeEventListener('change', changed);
}

export function useLowWindow() {
  return useSyncExternalStore(subscribe, () => Boolean(media()?.matches));
}
