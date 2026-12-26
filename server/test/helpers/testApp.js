// ============================================================
// File:        testApp.js
// Path:        server/test/helpers/testApp.js
// Project:     Seasonal Entertainment
// Description: Test helper: an app on its own temporary database (deleted by close()), with
//              fast bcrypt, no background timers and rate limits high enough not to interfere
//              unless a test lowers them, and no real internet for link previews. client()
//              returns a cookie-keeping agent that sends the site's Origin, as a browser would.
//              auditActions / auditRows: the audit log written so far.
//              builtClient: a temporary built-client folder of one index.html; PRODUCTION_ENV: a
//              valid production environment for readConfig.
// ============================================================

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { readConfig } from '../../src/config.js';
import { openDatabase } from '../../src/db/database.js';
import { sealSecret } from '../../src/twofa/secretBox.js';
import { PASSWORD, registration } from './accountKeys.js';

export const ORIGIN = 'http://se.test';
// The tests' SECRET_ENCRYPTION_KEY (32 bytes as base64), so no development-key warning.
export const TEST_SECRET_KEY = Buffer.from('a-test-key-for-2fa-secrets-32-by').toString('base64');
// The tests' RECOVERY_CODE_KEY, likewise (32 bytes as base64).
export const TEST_RECOVERY_CODE_KEY = Buffer.from('a-test-key-for-recovery-codes-32').toString(
  'base64'
);
// A valid production environment (what readConfig reads); a test changes or removes a key to
// see a refusal.
export const PRODUCTION_ENV = {
  NODE_ENV: 'production',
  SESSION_SECRET: 'x'.repeat(32),
  SECRET_ENCRYPTION_KEY: TEST_SECRET_KEY,
  RECOVERY_CODE_KEY: TEST_RECOVERY_CODE_KEY,
  TRUST_PROXY: '1',
  PUBLIC_ORIGIN: 'https://se.example',
};
const ROOMY = { windowMs: 60_000, max: 1000 };
// Tests never reach the real internet: without a pretend one, every lookup fails.
const OFFLINE = {
  resolve: async () => {
    throw new Error('no network in tests');
  },
  connect: () => {
    throw new Error('no network in tests');
  },
};

// previewNetwork: the pretend internet for link previews (helpers/previewNet.js);
// botImageNetwork: the same for the event bot's images (offline unless a test hands one in);
// gameStatusNetwork: the same for the games' sign-up status URLs (openRounds);
// callService: a stand-in call service (helpers/calls.js); without one, calls are off;
// discordFetch: the pretend Discord (helpers/fakeDiscord.js), with overrides.discord its config.
export function makeTestApp(
  overrides = {},
  { previewNetwork, botImageNetwork, gameStatusNetwork, callService = null, discordFetch } = {}
) {
  const dir = mkdtempSync(path.join(tmpdir(), 'se-test-'));
  const base = readConfig({
    SESSION_SECRET: 'test-secret',
    BCRYPT_COST: '4',
    SECRET_ENCRYPTION_KEY: TEST_SECRET_KEY,
    RECOVERY_CODE_KEY: TEST_RECOVERY_CODE_KEY,
  });
  const config = {
    ...base,
    databasePath: path.join(dir, 'test.db'),
    mediaDir: path.join(dir, 'media'),
    deletionJournal: path.join(dir, 'account-deletions.jsonl'),
    clientDist: path.join(dir, 'no-client'),
    publicOrigin: ORIGIN,
    backgroundJobs: false,
    ...overrides,
    // Every limiter roomy (derived from the real list, so new ones are covered too).
    rateLimits: {
      ...Object.fromEntries(Object.keys(base.rateLimits).map((name) => [name, ROOMY])),
      ...overrides.rateLimits,
    },
    chat: { ...base.chat, rate: { member: ROOMY, guest: ROOMY }, ...overrides.chat },
    linkPreviews: { ...base.linkPreviews, ...overrides.linkPreviews },
    bots: { ...base.bots, ...overrides.bots },
    uploads: { ...base.uploads, ...overrides.uploads },
  };
  const db = openDatabase(config.databasePath);
  const app = createApp({
    buildInfo: { version: '9.9.9', commit: 'abc123def456' },
    config,
    db,
    previewNetwork: previewNetwork ?? OFFLINE,
    botImageNetwork: botImageNetwork ?? OFFLINE,
    gameStatusNetwork: gameStatusNetwork ?? OFFLINE,
    callService,
    discordFetch: discordFetch ?? (() => Promise.reject(new Error('no Discord in tests'))),
  });
  return {
    app,
    db,
    config,
    client: () => request.agent(app).set('Origin', ORIGIN),
    close() {
      db.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

// A new temporary folder holding a built client of one index.html, for clientDist; the caller
// deletes it.
export function builtClient(html = '<!doctype html><title>shell</title>') {
  const dir = mkdtempSync(path.join(tmpdir(), 'se-client-'));
  writeFileSync(path.join(dir, 'index.html'), html);
  return dir;
}

// Registers an account through the real route, as a browser does (accountKeys.js); returns the
// logged-in agent and the user.
export async function registerUser(t, name = 'anna', password = PASSWORD) {
  const agent = t.client();
  const res = await agent.post('/api/auth/register').send(await registration(name, password));
  if (res.status !== 201) throw new Error(`register ${name} failed: ${res.status} ${res.text}`);
  return { agent, user: res.body.user, password };
}

// The audit log's actions so far, oldest first.
export const auditActions = (t) =>
  t.db
    .prepare('SELECT action FROM audit_log ORDER BY id')
    .all()
    .map((r) => r.action);

// The audit log's rows, oldest first: columns is the SELECT list, where an optional condition
// (test text, never input).
export const auditRows = (t, columns, where = '1') =>
  t.db.prepare(`SELECT ${columns} FROM audit_log WHERE ${where} ORDER BY id`).all();

// Gives an existing account a role directly in the database.
export function setRole(t, userId, role) {
  t.db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, userId);
}

// The TOTP secret of every makeStaff() account, for tests that need its codes.
export const STAFF_TOTP_SECRET = 'JBSWY3DPEHPK3PXP';

// A staff account that passes the 2FA gate: registered, given the role, 2FA marked enabled
// (its secret stored encrypted, as the setup stores it).
export async function makeStaff(t, name, role) {
  const account = await registerUser(t, name);
  setRole(t, account.user.id, role);
  t.db
    .prepare("INSERT INTO two_factor (user_id, secret, enabled_at) VALUES (?, ?, 'now')")
    .run(account.user.id, await sealSecret(STAFF_TOTP_SECRET, t.config.secretKey));
  return account;
}
