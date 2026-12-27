// ============================================================
// File:        embedGuests.test.js
// Path:        server/test/embedGuests.test.js
// Project:     Seasonal Entertainment
// Description: Guests in the chat embedded on an approved other site (embed/auth.js,
//              guestTokens.js, docs/EMBED.md): writing is off by default and refused; switched
//              on, a guest writes from an approved site and keeps the name through the signed
//              token the answer hands back (a fresh one at every use, lapsing after 30 days
//              unused); a site's own rule beats the global setting, for
//              reading and writing; an unapproved site gets nothing, and a token is good on its
//              own site only and only intact; sanctions and the guest message limit apply as
//              on the site; admins set a site's rules (audited) and /api/embed/check reports them.
// ============================================================

import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { DAY_MS } from '@seasonal-entertainment/shared/time.js';
import { guestTokens } from '../src/embed/guestTokens.js';
import { setSetting } from '../src/settings/store.js';
import { chatApp } from './helpers/chat.js';
import {
  APPROVED_DEFAULTS,
  SITE,
  approveSite,
  checkSite,
  removeSite,
  setSiteRule,
} from './helpers/embed.js';
import { ORIGIN, makeStaff } from './helpers/testApp.js';

let t;
afterEach(() => t?.close());

// A request from the frame on `site`, as the embed sends it: no cookie, the site named, and the
// guest token when it has one.
const frame = (site = SITE, token) => {
  const agent = request.agent(t.app).set('Origin', ORIGIN).set('X-Embed-Origin', site);
  return token ? agent.set('X-Embed-Guest', token) : agent;
};
const say = (agent, body) => agent.post('/api/chat/rooms/general/messages').send({ body });
const read = (agent) => agent.get('/api/chat/rooms/general/messages');

async function approved() {
  t = chatApp();
  return approveSite(t);
}

describe('guests writing on another site', () => {
  it('is off by default: reading works, writing is refused', async () => {
    await approved();
    expect((await read(frame())).status).toBe(200);
    const refused = await say(frame(), 'hello');
    expect([refused.status, refused.body.error]).toEqual([403, 'embed_guests_write_off']);
  });

  it('switched on, a guest writes and keeps the name through the token', async () => {
    await approved();
    setSetting(t.db, 'embed.guestsWrite', true);
    const first = await say(frame(), 'hello from the game');
    expect(first.status).toBe(201);
    const token = first.headers['x-embed-guest'];
    expect(token).toBeTruthy();
    const name = first.body.message.author;
    expect(name).toMatch(/^Guest-/);
    const second = await say(frame(SITE, token), 'still me');
    expect(second.body.message.author).toBe(name);
    expect(second.headers['x-embed-guest']).toBeTruthy(); // a fresh token at every use
    // Without the token it is another guest; with a damaged one too.
    expect((await say(frame(), 'someone else')).body.message.author).not.toBe(name);
    // One character inside the signature, always a different one: the last base64url character
    // carries only padding bits in part, so changing the end could leave the signature intact.
    const at = token.length - 10;
    const damaged = `${token.slice(0, at)}${token[at] === 'A' ? 'B' : 'A'}${token.slice(at + 1)}`;
    expect((await say(frame(SITE, damaged), 'forged')).body.message.author).not.toBe(name);
  });

  it('a token lapses after 30 days unused; every use hands back a fresh one', async () => {
    await approved();
    setSetting(t.db, 'embed.guestsWrite', true);
    const first = await say(frame(), 'hello');
    const name = first.body.message.author;
    const guest = t.db.prepare('SELECT id, name FROM chat_guests WHERE name = ?').get(name);
    const tokens = guestTokens(t.config.sessionSecret);
    const aged = (days) => tokens.sign(guest, SITE, Date.now() - days * DAY_MS);
    // 29 days old: still the guest, and the answer carries a token that is new again.
    const used = await say(frame(SITE, aged(29)), 'back');
    expect(used.body.message.author).toBe(name);
    expect(tokens.verify(used.headers['x-embed-guest'], SITE)).toEqual(guest);
    // 31 days old: refused, the name is not the guest's any more, and a new guest is made.
    const late = await say(frame(SITE, aged(31)), 'too late');
    expect(late.body.message.author).not.toBe(name);
  });

  it("in the frame the token's guest counts, never a cookie's from this site", async () => {
    await approved();
    setSetting(t.db, 'embed.guestsWrite', true);
    const browser = t.client(); // the same browser: a guest name in its cookie session here
    const here = (await say(browser, 'on the site')).body.message.author;
    const framed = await say(browser.set('X-Embed-Origin', SITE), 'in the frame');
    expect(framed.body.message.author).not.toBe(here);
  });

  it("a site's own rule beats the global setting, for writing and reading", async () => {
    await approved();
    const rule = (name, value) => setSiteRule(t, name, value);
    setSetting(t.db, 'embed.guestsWrite', true);
    await rule('guestsWrite', 'off');
    expect((await say(frame(), 'no')).status).toBe(403);
    setSetting(t.db, 'embed.guestsWrite', false);
    await rule('guestsWrite', 'on');
    expect((await say(frame(), 'yes')).status).toBe(201);
    await rule('guestsRead', 'off');
    const closed = await read(frame());
    expect([closed.status, closed.body.error]).toEqual([403, 'embed_guests_off']);
    await rule('guestsRead', 'inherit'); // the global rule again: on
    expect((await read(frame())).status).toBe(200);
  });

  it('an unapproved site gets nothing; a token is good on its own site only', async () => {
    await approved();
    await approveSite(t, 'https://other.example');
    setSetting(t.db, 'embed.guestsWrite', true);
    for (const res of [
      await read(frame('https://evil.example')),
      await say(frame('https://evil.example'), 'x'),
    ]) {
      expect([res.status, res.body.error]).toEqual([403, 'origin_not_allowed']);
    }
    const first = await say(frame(), 'on the game');
    const token = first.headers['x-embed-guest'];
    const elsewhere = await say(frame('https://other.example', token), 'on the other');
    expect(elsewhere.body.message.author).not.toBe(first.body.message.author);
  });

  it('sanctions and the guest message limit apply as on the site', async () => {
    await approved();
    setSetting(t.db, 'embed.guestsWrite', true);
    const first = await say(frame(), 'spam');
    const token = first.headers['x-embed-guest'];
    const { agent: olga } = await makeStaff(t, 'olga', 'organiser');
    await olga.post(`/api/chat/messages/${first.body.message.id}/mute`).send({ minutes: 10 });
    const muted = await say(frame(SITE, token), 'more spam');
    expect([muted.status, muted.body.error]).toEqual([403, 'muted']);

    setSetting(t.db, 'chat.guestMessages', 1);
    const other = await say(frame(), 'one');
    expect(other.status).toBe(201);
    expect((await say(frame(SITE, other.headers['x-embed-guest']), 'two')).status).toBe(429);
  });

  it('only guest routes: a guest in a frame reaches nothing else', async () => {
    await approved();
    expect((await frame().get('/api/chat/unread')).body.error).toBe('embed_not_allowed');
    expect((await frame().get('/api/auth/session')).status).toBe(200);
  });
});

describe("admins set a site's rules", () => {
  it('per rule: inherit, on or off, audited; /api/embed/check reports what holds', async () => {
    const admin = await approved();
    const check = () => checkSite(t);
    expect(await check()).toEqual(APPROVED_DEFAULTS);
    const set = (rule, value) => setSiteRule(t, rule, value);
    expect((await set('guestsWrite', 'maybe')).status).toBe(400);
    expect((await set('nonsense', 'on')).status).toBe(400);
    const changed = await set('guestsWrite', 'on');
    expect(changed.body.rules[SITE]).toEqual({
      guestsRead: 'inherit',
      guestsWrite: 'on',
      uploads: 'inherit',
      images: 'inherit',
    });
    expect((await check()).guestsWrite).toBe(true);
    const audit = t.db
      .prepare("SELECT before, after FROM audit_log WHERE action = 'embed.rule_change'")
      .get();
    expect([JSON.parse(audit.before), JSON.parse(audit.after)]).toEqual([
      { guestsWrite: 'inherit' },
      { guestsWrite: 'on' },
    ]);
    // A removed site's rules go with it; added again, it inherits.
    await removeSite(t);
    await approveSite(t);
    expect((await admin.get('/api/admin/embed-origins')).body.rules[SITE].guestsWrite).toBe(
      'inherit'
    );
  });

  it('for admins only', async () => {
    await approved();
    const { agent: olga } = await makeStaff(t, 'olga', 'organiser');
    const put = await olga
      .put('/api/admin/embed-origins/rules')
      .send({ origin: SITE, rule: 'guestsWrite', value: 'on' });
    expect(put.status).toBe(403);
  });
});
