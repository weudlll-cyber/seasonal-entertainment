// ============================================================
// File:        botAdmin.js
// Path:        server/test/helpers/botAdmin.js
// Project:     Seasonal Entertainment
// Description: Helpers shared by the two bot admin authorize tests (botAdminAuthorize.test.js,
//              priceBotAdminAuthorize.test.js): nginx's subrequest, the check that an answer is
//              never cached and repeats nothing the request sent, and the audit rows.
// ============================================================

import { expect } from 'vitest';

// nginx's subrequest to /api/<route>/authorize: the browser's headers plus the original method
// and URI, and the bot's token header the site must never repeat.
export const nginxAuthorize =
  (route, token, defaultUri) =>
  (agent, method = 'GET', uri = defaultUri) =>
    agent
      .get(`/api/${route}/authorize`)
      .set('X-Original-Method', method)
      .set('X-Original-URI', uri)
      .set('X-Bot-Admin-Token', token);

// Every answer: never cached, and nothing of the request in it (no header, no value).
export function expectCleanAnswer(res, token) {
  expect(res.headers['cache-control']).toBe('no-store');
  expect(res.headers['x-bot-admin-token']).toBeUndefined();
  const all = JSON.stringify(res.headers) + res.text;
  expect(all).not.toContain(token);
  expect(all).not.toContain('X-Original');
}

export const botAuditRows = (t) =>
  t.db
    .prepare('SELECT actor_name, action, target_type, target_id, before, after FROM audit_log')
    .all();
