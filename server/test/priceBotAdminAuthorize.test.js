// ============================================================
// File:        priceBotAdminAuthorize.test.js
// Path:        server/test/priceBotAdminAuthorize.test.js
// Project:     Seasonal Entertainment
// Description: GET /api/price-bot-admin/authorize (bots/adminAuthorizeRoutes.js), as the host's
//              nginx asks it before every request to the price bot's admin page: 204 with
//              X-Acting-User for an admin with 2FA only (an organiser may not, decided 2026-12-06);
//              401 for a guest and a locked account; 403 for a member, an organiser and an admin
//              without 2FA; 404 while PRICE_BOT_ADMIN_EMBEDDED is off. A state change needs the
//              site's Origin and writes one price_bot_admin.change audit entry (method and path,
//              no query, no body); a read writes none. The two bots' switches are independent,
//              and the session answer says whether the page is set up (features.priceBotAdmin).
// ============================================================

import { afterEach, describe, expect, it } from 'vitest';
import { auditActions } from './helpers/chat.js';
import { makeStaff, makeTestApp, registerUser, setRole } from './helpers/testApp.js';

let t;
afterEach(() => t.close());

const TOKEN = 'price-bot-token-the-site-must-never-repeat';

const authorize = (agent, method = 'GET', uri = '/price-bot-admin/admin') =>
  agent
    .get('/api/price-bot-admin/authorize')
    .set('X-Original-Method', method)
    .set('X-Original-URI', uri)
    .set('X-Bot-Admin-Token', TOKEN);

const auditRows = () =>
  t.db.prepare('SELECT actor_name, action, target_type, target_id, after FROM audit_log').all();

function expectClean(res) {
  expect(res.headers['cache-control']).toBe('no-store');
  expect(JSON.stringify(res.headers) + res.text).not.toContain(TOKEN);
}

describe('who is let through', () => {
  it('an admin with 2FA: 204 and X-Acting-User', async () => {
    t = makeTestApp({ priceBotAdminEmbedded: true });
    const { agent } = await makeStaff(t, 'ada', 'admin');
    const res = await authorize(agent);
    expect(res.status).toBe(204);
    expect(res.headers['x-acting-user']).toBe('ada');
    expectClean(res);
  });

  it('an organiser with 2FA: 403, the page is for admins', async () => {
    t = makeTestApp({ priceBotAdminEmbedded: true });
    const { agent } = await makeStaff(t, 'olga', 'organiser');
    const res = await authorize(agent);
    expect(res.status).toBe(403);
    expect(res.headers['x-acting-user']).toBeUndefined();
    expectClean(res);
  });

  it('a member: 403, a guest: 401', async () => {
    t = makeTestApp({ priceBotAdminEmbedded: true });
    const { agent } = await registerUser(t, 'mia');
    expect((await authorize(agent)).status).toBe(403);
    const guest = await authorize(t.client());
    expect(guest.status).toBe(401);
    expectClean(guest);
  });

  it('an admin without 2FA: 403 two_factor_required, nothing audited', async () => {
    t = makeTestApp({ priceBotAdminEmbedded: true });
    const { agent, user } = await registerUser(t, 'otto');
    setRole(t, user.id, 'admin');
    const res = await authorize(agent, 'POST', '/price-bot-admin/api/groups/7');
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('two_factor_required');
    expect(res.headers['x-acting-user']).toBeUndefined();
    expectClean(res);
    expect(auditRows()).toEqual([]);
  });

  it('a locked admin: the session ends, 401', async () => {
    t = makeTestApp({ priceBotAdminEmbedded: true });
    const { agent, user } = await makeStaff(t, 'ada', 'admin');
    t.db.prepare('UPDATE users SET locked = 1 WHERE id = ?').run(user.id);
    expect((await authorize(agent)).status).toBe(401);
  });

  it('off: 404 even for an admin, and the event bot is not affected by this switch', async () => {
    t = makeTestApp({ botAdminEmbedded: true });
    expect(t.config.priceBotAdminEmbedded).toBe(false);
    const { agent } = await makeStaff(t, 'ada', 'admin');
    const res = await authorize(agent);
    expect(res.status).toBe(404);
    expectClean(res);
    const event = await agent.get('/api/bot-admin/authorize').set('X-Original-Method', 'GET');
    expect(event.status).toBe(204);
  });

  it('on, the event bot stays off: its route answers 404', async () => {
    t = makeTestApp({ priceBotAdminEmbedded: true });
    const { agent } = await makeStaff(t, 'ada', 'admin');
    const res = await agent.get('/api/bot-admin/authorize').set('X-Original-Method', 'GET');
    expect(res.status).toBe(404);
  });

  it('without nginx X-Original-Method: refused (fail closed), nothing audited', async () => {
    t = makeTestApp({ priceBotAdminEmbedded: true });
    const { agent } = await makeStaff(t, 'ada', 'admin');
    const res = await agent.get('/api/price-bot-admin/authorize');
    expect(res.status).toBe(403);
    expect(auditRows()).toEqual([]);
  });
});

describe('changes: the Origin rule and the audit log', () => {
  it('a same-origin POST: 204 and one price_bot_admin.change entry, no query, no body', async () => {
    t = makeTestApp({ priceBotAdminEmbedded: true });
    const { agent } = await makeStaff(t, 'ada', 'admin');
    const res = await authorize(agent, 'POST', '/price-bot-admin/api/groups/7?secret=abc#x')
      .set('Content-Type', 'application/json')
      .send({ name: 'body-must-not-be-kept' });
    expect(res.status).toBe(204);
    const rows = auditRows();
    expect(rows).toEqual([
      {
        actor_name: 'ada',
        action: 'price_bot_admin.change',
        target_type: 'price_bot_admin',
        target_id: '/price-bot-admin/api/groups/7',
        after: JSON.stringify({ method: 'POST' }),
      },
    ]);
    const stored = JSON.stringify(rows);
    for (const leak of ['secret', 'abc', 'body-must-not-be-kept', TOKEN]) {
      expect(stored).not.toContain(leak);
    }
  });

  it('reads write nothing; PUT, PATCH and DELETE are audited', async () => {
    t = makeTestApp({ priceBotAdminEmbedded: true });
    const { agent } = await makeStaff(t, 'ada', 'admin');
    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      expect((await authorize(agent, method)).status).toBe(204);
    }
    expect(auditActions(t)).toEqual([]);
    for (const method of ['PUT', 'PATCH', 'DELETE']) {
      expect((await authorize(agent, method)).status).toBe(204);
    }
    expect(auditRows().map((row) => row.action)).toEqual(Array(3).fill('price_bot_admin.change'));
  });

  it('a foreign Origin on a change: 403 cross_origin, nothing audited', async () => {
    t = makeTestApp({ priceBotAdminEmbedded: true });
    const { agent } = await makeStaff(t, 'ada', 'admin');
    const res = await authorize(agent, 'POST').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('cross_origin');
    expect(auditRows()).toEqual([]);
  });
});

describe('the session answer', () => {
  it('says whether the price bot admin page is set up', async () => {
    t = makeTestApp({ priceBotAdminEmbedded: true });
    const on = (await t.client().get('/api/auth/session')).body.features;
    expect(on.priceBotAdmin).toBe(true);
    expect(on.botAdmin).toBe(false);
    t.close();
    t = makeTestApp();
    expect((await t.client().get('/api/auth/session')).body.features.priceBotAdmin).toBe(false);
  });
});
