// ============================================================
// File:        accountKeys.js
// Path:        server/test/helpers/accountKeys.js
// Project:     Seasonal Entertainment
// Description: Test helper: what a browser sends instead of a password (docs/AUTH.md, "Login
//              key split"), made with the project's one crypto helper (shared/crypto.js).
//              A real browser picks a random salt per account; tests use one fixed salt (and
//              another for password resets), so a whole run needs one Argon2id derivation
//              per password, not one per account: each costs about 64 MiB and noticeable time.
//              Also a member's key pair as the browser makes it (keys/, docs/CHAT.md), and the
//              proof before linking Discord (proveForLink).
// ============================================================

import { deriveAccountKeys, newKeyPair, sealBytes } from '@seasonal-entertainment/shared/crypto.js';

// The password of every test account unless a test says another (registerUser's default).
export const PASSWORD = 'correct-horse-1';
const TEST_SALT = 'dGVzdC1zYWx0LTE2Ynl0ZQ==';
const RESET_SALT = 'cmVzZXQtc2FsdC0xNmJ5dA==';
const derived = new Map();

// { salt, authKey, wrapKey } for this password (and salt).
export async function keysFor(password, salt = TEST_SALT) {
  const key = `${password}\n${salt}`;
  if (!derived.has(key)) derived.set(key, deriveAccountKeys(password, salt));
  return { salt, ...(await derived.get(key)) };
}

// The registration body a browser sends.
export async function registration(username, password, extra = {}) {
  const { salt, authKey } = await keysFor(password);
  return {
    username,
    email: `${username}@example.org`,
    salt,
    authKey,
    ageConfirmed: true,
    ...extra,
  };
}

// Logs an agent in the way the browser does (the account's salt, the auth key derived with it).
export async function logIn(agent, username, password) {
  const { authKey } = await keysFor(password);
  return agent.post('/api/auth/login').send({ username, authKey });
}

// "The current password" for routes that ask for it again (2FA setup and disable).
export async function proof(password) {
  const { authKey } = await keysFor(password);
  return { authKey };
}

// What the account page does before "Link Discord" (POST /api/auth/discord/link): proves the
// password, so the session may start one link (docs/AUTH.md, "Discord").
export async function proveForLink(agent, password = PASSWORD) {
  const res = await agent.post('/api/auth/discord/link').send(await proof(password));
  if (res.status !== 200) throw new Error(`link proof failed: ${res.status} ${res.text}`);
}

// The body of an own password change: the current password proven by its auth key, the new
// one as a new salt and auth key.
export async function passwordChange(current, next, newSalt = 'bmV3LXNhbHQtLTE2Ynl0ZQ==') {
  const { authKey: currentAuthKey } = await keysFor(current);
  const { authKey: newAuthKey } = await keysFor(next, newSalt);
  return { currentAuthKey, newSalt, newAuthKey };
}

// A new password as an admin's browser sends it for a reset: a new salt (not the one the
// account was registered with) and the auth key derived with it.
export async function newPasswordBody(password) {
  const { salt, authKey } = await keysFor(password, RESET_SALT);
  return { salt, authKey };
}

// A key pair as the browser makes it: the private key sealed with the password's wrapping key.
// Returns { publicKey, privateKey, sealedPrivateKey } plus the authKey the keys routes ask for.
export async function browserKeyPair(password, salt = TEST_SALT) {
  const { authKey, wrapKey } = await keysFor(password, salt);
  const { publicKey, privateKey } = await newKeyPair();
  return { publicKey, privateKey, sealedPrivateKey: await sealBytes(privateKey, wrapKey), authKey };
}
