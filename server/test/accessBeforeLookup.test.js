// ============================================================
// File:        accessBeforeLookup.test.js
// Path:        server/test/accessBeforeLookup.test.js
// Project:     Seasonal Entertainment
// Description: Guards that authorisation runs before any id lookup: a caller who may not use
//              a route gets the same answer for an existing and a missing id, so ids cannot be
//              probed: five routes with seeded ids compared existing against missing, then every
//              member, organiser and admin route with a parameter (walked from the app's route
//              table, helpers/routeTable.js) must refuse each unauthorised caller first. Also
//              fails if any router loads ids with router.param, which runs before the route's
//              allow() guard.
// ============================================================

import { afterEach, describe, expect, it } from 'vitest';
import { seedGames } from '../src/games/seed.js';
import { seedInfoPages } from '../src/info/seed.js';
import { chatApp, post } from './helpers/chat.js';
import { apiRoutes } from './helpers/routeTable.js';
import { registerUser, setRole } from './helpers/testApp.js';

let t;
afterEach(() => t?.close());

const firstId = (table) => t.db.prepare(`SELECT MIN(id) AS id FROM ${table}`).get().id;

describe('an unauthorised caller cannot tell which ids exist', () => {
  it('guest, member and organiser without 2FA: same status for existing and missing ids', async () => {
    t = chatApp();
    seedInfoPages(t.db);
    seedGames(t.db);
    const { agent: member, user } = await registerUser(t, 'mia');
    const { agent: owen, user: owenUser } = await registerUser(t, 'owen');
    setRole(t, owenUser.id, 'organiser'); // without 2FA
    const { message } = (await post(member, 'general', 'hi')).body;
    const routes = [
      ['post', '/api/admin/users/:id/role', user.id],
      ['post', '/api/chat/messages/:id/hide', message.id],
      ['put', '/api/admin/info/:id', firstId('info_pages')],
      ['put', '/api/admin/games/:id', firstId('games')],
      ['put', '/api/admin/chat/rooms/:id', firstId('chat_rooms')],
    ];
    for (const caller of [t.client(), member, owen]) {
      for (const [method, path, existing] of routes) {
        const call = (id) => caller[method](path.replace(':id', id)).send({});
        const [found, missing] = [await call(existing), await call(999999)];
        expect(found.status, path).not.toBe(404);
        expect(found.status, path).toBe(missing.status);
        expect(found.body, path).toEqual(missing.body);
      }
    }
  });

  it('every route with an id parameter refuses before looking the id up', async () => {
    t = chatApp();
    const { agent: member } = await registerUser(t, 'mia');
    const { agent: owen, user: owenUser } = await registerUser(t, 'owen');
    setRole(t, owenUser.id, 'organiser'); // without 2FA
    // What each caller is told first, by the route's level; a lookup that ran first would say 404.
    const refusals = {
      member: { guest: [401, 'not_authenticated'] },
      organiser: {
        guest: [401, 'not_authenticated'],
        member: [403, 'forbidden'],
        organiser: [403, 'two_factor_required'],
      },
      admin: {
        guest: [401, 'not_authenticated'],
        member: [403, 'forbidden'],
        organiser: [403, 'forbidden'],
      },
    };
    const callers = { guest: t.client(), member, organiser: owen };
    const withIds = apiRoutes(t.app).filter((route) => route.params.length);
    expect(withIds.filter((route) => !route.level).map((route) => route.path)).toEqual([]);
    const routes = withIds.filter((route) => refusals[route.level]);
    expect(routes.length).toBeGreaterThan(40);
    for (const { method, path, level } of routes) {
      const url = path.replace(/:\w+/g, '999999');
      for (const [who, [status, error]] of Object.entries(refusals[level])) {
        const res = await callers[who][method](url).send({});
        expect([res.status, res.body.error], `${who} ${method} ${path}`).toEqual([status, error]);
      }
    }
  });

  it('no router loads ids with router.param (it runs before allow())', () => {
    t = chatApp();
    const withParams = [];
    const walk = (stack) => {
      for (const layer of stack) {
        if (!layer.handle?.stack) continue;
        if (Object.keys(layer.handle.params ?? {}).length) withParams.push(layer.matchers);
        walk(layer.handle.stack);
      }
    };
    walk(t.app.router.stack);
    expect(withParams).toEqual([]);
  });
});
