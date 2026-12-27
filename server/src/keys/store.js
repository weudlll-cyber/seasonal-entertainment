// ============================================================
// File:        store.js
// Path:        server/src/keys/store.js
// Project:     Seasonal Entertainment
// Description: Data access for members' keys: the current key (public key, sealed private key,
//              optional recovery seal), a new key pair (first one or "start over": a new id,
//              the recovery seal gone), re-sealing the same private key (password change,
//              recovered access), the recovery seal itself, and the member's sealed safety marks
//              (one blob, replaced as a whole; a new key pair deletes it). Only sealed values are
//              stored.
// ============================================================

import { isoNow } from '../db/isoNow.js';

// { keyId, publicKey, sealedPrivateKey, recovery: { salt, sealed } | null } or null.
export function currentKey(db, userId) {
  const row = db
    .prepare(
      `SELECT s.key_id AS keyId, k.public_key AS publicKey, s.sealed_private AS sealedPrivateKey,
              s.recovery_salt AS recoverySalt, s.recovery_sealed AS recoverySealed
       FROM user_secret_keys s JOIN user_keys k ON k.id = s.key_id WHERE s.user_id = ?`
    )
    .get(userId);
  if (!row) return null;
  const { recoverySalt, recoverySealed, ...key } = row;
  return {
    ...key,
    recovery: recoverySealed ? { salt: recoverySalt, sealed: recoverySealed } : null,
  };
}

// A new key pair becomes the current one: a new key id, no recovery seal (the old code would
// open the old private key only). Returns the new key id.
export function storeNewKey(db, userId, publicKey, sealedPrivateKey) {
  return db.transaction(() => {
    const keyId = Number(
      db
        .prepare('INSERT INTO user_keys (user_id, public_key, created_at) VALUES (?, ?, ?)')
        .run(userId, publicKey, isoNow()).lastInsertRowid
    );
    // The marks were sealed with the old private key: they could not be opened any more.
    db.prepare('DELETE FROM user_safety_marks WHERE user_id = ?').run(userId);
    db.prepare(
      `INSERT INTO user_secret_keys (user_id, key_id, sealed_private) VALUES (?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET key_id = excluded.key_id,
         sealed_private = excluded.sealed_private, recovery_salt = NULL, recovery_sealed = NULL`
    ).run(userId, keyId, sealedPrivateKey);
    return keyId;
  })();
}

// The id of the member's current key, or null without one.
export function currentKeyId(db, userId) {
  return (
    db.prepare('SELECT key_id AS k FROM user_secret_keys WHERE user_id = ?').get(userId)?.k ?? null
  );
}

// Public keys by key id, for the ids given: { [keyId]: publicKey }.
export function publicKeysById(db, ids) {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return {};
  const rows = db
    .prepare(
      `SELECT id, public_key AS publicKey FROM user_keys WHERE id IN (${unique.map(() => '?').join(',')})`
    )
    .all(...unique);
  return Object.fromEntries(rows.map((r) => [r.id, r.publicKey]));
}

// The same private key, sealed again with a new wrapping key. false without a key.
export function resealKey(db, userId, sealedPrivateKey) {
  return (
    db
      .prepare('UPDATE user_secret_keys SET sealed_private = ? WHERE user_id = ?')
      .run(sealedPrivateKey, userId).changes === 1
  );
}

// recovery: { salt, sealed }, or null to remove it. false without a key.
export function setRecovery(db, userId, recovery) {
  return (
    db
      .prepare(
        'UPDATE user_secret_keys SET recovery_salt = ?, recovery_sealed = ? WHERE user_id = ?'
      )
      .run(recovery?.salt ?? null, recovery?.sealed ?? null, userId).changes === 1
  );
}

// The member's sealed safety marks, or null when none were stored.
export function sealedMarks(db, userId) {
  return (
    db.prepare('SELECT sealed FROM user_safety_marks WHERE user_id = ?').get(userId)?.sealed ?? null
  );
}

// Replaces the member's sealed marks.
export function storeSealedMarks(db, userId, sealed) {
  db.prepare(
    `INSERT INTO user_safety_marks (user_id, sealed, updated_at) VALUES (?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET sealed = excluded.sealed, updated_at = excluded.updated_at`
  ).run(userId, sealed, isoNow());
}
