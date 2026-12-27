// ============================================================
// File:        noticeKey.js
// Path:        client/src/calls/noticeKey.js
// Project:     Seasonal Entertainment
// Description: The browser-storage key of a call notice's dismissal (CallNotices.jsx,
//              docs/CALLS.md "Reminders"): `se.callNotice.<call>.<kind>`; the prefix is what the
//              other tabs' storage events are matched against.
// ============================================================

export const NOTICE_PREFIX = 'se.callNotice.';

export const noticeKey = (notice) => `${NOTICE_PREFIX}${notice.call.id}.${notice.kind}`;
