// ============================================================
// File:        useEmbedTheme.js
// Path:        client/src/embed/useEmbedTheme.js
// Project:     Seasonal Entertainment
// Description: The theme an embedded chat or call is shown in: the host's choice (light or dark)
//              is forced while the page is open, and 'auto' follows the site's own rule (the
//              visitor's choice, else the system setting). Shared by EmbedChatPage.jsx and
//              EmbedCallPage.jsx (decided 2026-12-16, after the nightly copy check found the
//              same effect in both).
// ============================================================

import { useEffect } from 'react';
import { useTheme } from '../theme/ThemeContext.jsx';

export function useEmbedTheme(theme) {
  const { force } = useTheme();
  useEffect(() => {
    force(theme === 'auto' ? null : theme);
    return () => force(null);
  }, [theme, force]);
}
