// ============================================================
// File:        useEmbedTheme.js
// Path:        client/src/embed/useEmbedTheme.js
// Project:     Seasonal Entertainment
// Description: The theme an embedded chat or call is shown in: the host's choice (light or dark)
//              is forced while the page is open, and 'auto' follows the site's own rule (the
//              visitor's choice, else the system setting, as the early script set it). Shared by EmbedChatPage.jsx and
//              EmbedCallPage.jsx (decided 2026-12-16, after the nightly copy check found the
//              same effect in both).
// ============================================================

import { applyTheme, resolveTheme } from '@seasonal/kit';
import { useEffect } from 'react';

export function useEmbedTheme(theme) {
  useEffect(() => {
    if (theme === 'auto') return undefined;
    applyTheme(theme);
    return () => applyTheme(resolveTheme());
  }, [theme]);
}
