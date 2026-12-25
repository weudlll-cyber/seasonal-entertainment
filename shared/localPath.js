// ============================================================
// File:        localPath.js
// Path:        shared/localPath.js
// Project:     Seasonal Entertainment
// Description: Where a page may send a visitor after a login (?next=) or a notification click:
//              only a path on this site (printable ASCII, one leading slash, no backslash).
//              The server's Discord flow (server/src/discord/routes.js) and the browser's login
//              and registration pages (client/src/session/nextPage.js) use this one rule.
// ============================================================

// A path starting with one "/", printable ASCII only (\x21-\x7e: no space, tab, newline or other
// control character, no non-ASCII), no backslash anywhere: "//evil.example", "/\evil.example"
// (which browsers read as "//evil.example"), "https://..." and "/<tab>/evil.example" (the URL
// parser drops the tab and reads "//evil.example") would leave the site. The same rule as the
// kit's isLocalPath (src/localPath.ts, audit 2026-11-22), which the kit does not export yet.
// Every real value is ASCII: usernames and info slugs are, and browsers percent-encode a
// location.
const LOCAL_PATH = /^\/(?![/\\])[\x21-\x5b\x5d-\x7e]*$/;

// value when it is such a path, else fallback.
export const localPathOr = (value, fallback) =>
  typeof value === 'string' && LOCAL_PATH.test(value) ? value : fallback;
