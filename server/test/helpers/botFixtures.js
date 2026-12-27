// ============================================================
// File:        botFixtures.js
// Path:        server/test/helpers/botFixtures.js
// Project:     Seasonal Entertainment
// Description: Test helper: when the bot fixtures' "now" is and which week their events fall in
//              (src/bots/fixtures.js builds them from a given now), and the events URL of a week.
// ============================================================

export const FIXTURE_NOW = Date.parse('2026-10-21T12:34:00Z'); // a Wednesday
export const FIXTURE_MONDAY = Date.parse('2026-10-19T00:00:00Z'); // the Monday of that week
export const WEEK_MS = 7 * 24 * 60 * 60_000;

// The events read for the week starting `from` (default: the fixtures' week).
export const weekUrl = (from = FIXTURE_MONDAY) =>
  `/api/bot-events?from=${from}&to=${from + WEEK_MS}`;
