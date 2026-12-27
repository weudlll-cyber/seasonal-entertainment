// ============================================================
// File:        useIconsOnly.js
// Path:        client/src/app/useIconsOnly.js
// Project:     Seasonal Entertainment
// Description: Whether the sidebar shows icons only (SidebarIcons.css, set as data-icons by
//              Sidebar.jsx): the call page's collapsed rail from 760px (the shell's one
//              breakpoint), and every other page from 760px up to, not including, 75rem of window
//              width (decided 2026-12-10). One answer for both, so one block of rules hides the
//              labels and shrinks the badges. The two limits are also typed in SidebarRail.css and
//              SidebarCompact.css (CSS cannot read a constant); sidebarIcons.test.jsx fails when
//              one is changed without the other.
// ============================================================

import { useMediaQuery } from './useMediaQuery.js';

export const DESKTOP_QUERY = '(min-width: 760px)';
export const COMPACT_QUERY = '(min-width: 760px) and (width < 75rem)';

// rail: the call page's icon rail; expanded: the rail slid open over the page.
export function useIconsOnly(rail, expanded) {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const compact = useMediaQuery(COMPACT_QUERY);
  return rail ? desktop && !expanded : compact;
}
