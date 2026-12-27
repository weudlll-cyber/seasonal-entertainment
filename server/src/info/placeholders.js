// ============================================================
// File:        placeholders.js
// Path:        server/src/info/placeholders.js
// Project:     Seasonal Entertainment
// Description: Where an info page names a number an admin can change, it writes a placeholder,
//              {{setting.key}}, and the server fills in the configured value when it serves the
//              page (decided 2026-12-27): "90 days", "1 day". Only the day settings listed in
//              PAGE_DAY_SETTINGS are filled in; any other {{…}} stays as written. The stored
//              page and the admin editor keep the placeholder.
// ============================================================

import { getSetting } from '../settings/store.js';

// The settings (in days) a page may name: how long chat messages are kept, and how long an unused
// session lasts.
export const PAGE_DAY_SETTINGS = ['chat.retentionDays', 'accounts.sessionIdleDays'];

const PLACEHOLDER = /\{\{([\w.]+)\}\}/g;

export const daysText = (days) => `${days} ${days === 1 ? 'day' : 'days'}`;

export function fillPlaceholders(db, body) {
  return body.replace(PLACEHOLDER, (written, key) =>
    PAGE_DAY_SETTINGS.includes(key) ? daysText(getSetting(db, key)) : written
  );
}
