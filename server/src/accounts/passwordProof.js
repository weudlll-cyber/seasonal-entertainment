// ============================================================
// File:        passwordProof.js
// Path:        server/src/accounts/passwordProof.js
// Project:     Seasonal Entertainment
// Description: "Enter your password again" on the server: the signed-in account proves its
//              current password with the auth key the browser derived from it (docs/AUTH.md).
//              Used wherever an action needs more than the session: own password change, 2FA
//              setup and disable, creating or replacing the account's keys, deleting the account.
//              provesPasswordAndFactor adds the second factor for the two actions that ask for
//              both (turning 2FA off, deleting the account).
// ============================================================

import { acceptSecondFactor, isTwoFactorEnabled } from '../twofa/store.js';
import { verifyPassword } from './passwords.js';
import { findPasswordHash } from './userStore.js';

export function provesPassword(db, config, userId, authKey) {
  return verifyPassword(authKey, findPasswordHash(db, userId), config.bcryptCost);
}

// The password, then the code or recovery code (`factor`: twofa/routes.js secondFactor of the
// body). The code is checked only after the password, so a wrong password never uses up a code.
// With 2FA off no code is asked for when `onlyIfOn` is set (deleting the account); without it
// the proof fails then (turning 2FA off, which needs it on).
export async function provesPasswordAndFactor(
  db,
  config,
  userId,
  authKey,
  factor,
  { onlyIfOn = false } = {}
) {
  if (!(await provesPassword(db, config, userId, authKey))) return false;
  if (onlyIfOn && !isTwoFactorEnabled(db, userId)) return true;
  return acceptSecondFactor(db, config, userId, factor);
}
