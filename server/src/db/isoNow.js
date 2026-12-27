// ============================================================
// File:        isoNow.js
// Path:        server/src/db/isoNow.js
// Project:     Seasonal Entertainment
// Description: The current time as the ISO 8601 text every table column of this site stores
//              (UTC, millisecond precision, "Z" suffix).
// ============================================================

export const isoNow = () => new Date().toISOString();
