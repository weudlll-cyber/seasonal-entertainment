// ============================================================
// File:        schema.js
// Path:        server/src/twofa/schema.js
// Project:     Seasonal Entertainment
// Description: Tables of the two-factor area: each account's TOTP secret and its recovery
//              codes (keyed hashes, each usable once). Rows go with the account (ON DELETE
//              CASCADE). migrateTwoFactor() retires the plain SHA-256 codes of before
//              2026-11-22 (decided by the owner 2026-12-25 for every project: the kit's
//              recoveryMatches knows only the keyed hash) and the column that told them apart.
// ============================================================

// enabled_at: NULL while setup is pending (secret shown, first code not yet confirmed).
// last_step:  the last accepted 30-second step; codes for it or earlier are refused (replay).
export const TWO_FACTOR_SCHEMA = `
CREATE TABLE IF NOT EXISTS two_factor (
  user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  secret     TEXT    NOT NULL,
  enabled_at TEXT,
  last_step  INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS recovery_codes (
  id        INTEGER PRIMARY KEY,
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT    NOT NULL,
  used_at   TEXT
);
CREATE INDEX IF NOT EXISTS recovery_codes_by_user ON recovery_codes (user_id);
`;

// A table made while codes had a `scheme` column ('legacy' plain SHA-256, 'hmac' keyed): the
// legacy rows go (no code could be taken by them any more), then the column.
export function migrateTwoFactor(db) {
  const hasScheme = db.pragma('table_info(recovery_codes)').some(({ name }) => name === 'scheme');
  if (!hasScheme) return;
  db.transaction(() => {
    db.prepare("DELETE FROM recovery_codes WHERE scheme = 'legacy'").run();
    db.exec('ALTER TABLE recovery_codes DROP COLUMN scheme');
  })();
}
