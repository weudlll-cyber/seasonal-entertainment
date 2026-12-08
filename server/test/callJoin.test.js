// ============================================================
// File:        callJoin.test.js
// Path:        server/test/callJoin.test.js
// Project:     Seasonal Entertainment
// Description: Joining a call (docs/CALLS.md, "Joining"): the issued token's exact grants per
//              role (listener: receive only; organiser: on the stage while it has room), short
//              lifetime, members by account and guests by their chat identity (never able to
//              publish), the player figure as an attribute while the name is shown (none for
//              guests), "A listener" (and no figure) for members who hide their online status,
//              refusals (not live, banned, call full), raising hands (members only), and listenOnly (the
//              call view inside a game): a listener's token for an organiser too.
// ============================================================

import { figureCode, randomFigure } from '@seasonal/kit';
import { afterEach, describe, expect, it } from 'vitest';
import { setSetting } from '../src/settings/store.js';
import { callApp, join, liveCall, newCall, organiser } from './helpers/calls.js';
import { registerUser } from './helpers/testApp.js';

let t;
let service;
afterEach(() => t.close());

const LISTENER_GRANT = {
  roomJoin: true,
  canUpdateOwnMetadata: false,
  canSubscribe: true,
  canPublish: false,
  canPublishData: false,
  canPublishSources: [],
};
const SPEAKER_SOURCES = ['microphone', 'camera', 'screen_share', 'screen_share_audio'];

const ban = (t, kind, { userId = null, guestId = null }) =>
  t.db
    .prepare(
      `INSERT INTO chat_sanctions (kind, user_id, guest_id, target, created_by, created_at)
       VALUES (?, ?, ?, 'x', 'mod', 'now')`
    )
    .run(kind, userId, guestId);

describe('join tokens', () => {
  it('a member listens: receive only, named, hand down, ten minutes', async () => {
    ({ t, service } = callApp());
    const call = await liveCall(await organiser(t));
    const mia = await registerUser(t, 'mia');
    const joined = await join(mia.agent, service, call);
    expect(joined).toMatchObject({ url: 'wss://calls.test', kind: 'member' });
    expect(joined.identity).toMatch(/^p-[0-9a-f]{24}$/);
    const { claims } = joined;
    expect(claims.video).toEqual({ ...LISTENER_GRANT, room: claims.video.room });
    expect(claims.video.room).toMatch(/^call-/);
    expect(claims.sub).toBe(joined.identity);
    expect(claims.name).toBe('mia');
    // The player figure (none saved: the account's random one) for a speaker without camera.
    expect(claims.attributes).toEqual({
      kind: 'member',
      figure: figureCode(randomFigure(String(mia.user.id))),
      hand: '0',
      handAt: '',
    });
    // Ten minutes. The token library reads the clock twice (exp from one reading, nbf from the
    // next), so when a second ticks over between them the difference is 599.
    expect([599, 600]).toContain(claims.exp - claims.nbf);
    // The same member keeps one identity for the call.
    expect((await join(mia.agent, service, call)).identity).toBe(joined.identity);
  });

  it('a guest listens by their chat guest identity and can never publish', async () => {
    ({ t, service } = callApp());
    const call = await liveCall(await organiser(t));
    const guest = t.client();
    const joined = await join(guest, service, call);
    expect(joined.kind).toBe('guest');
    expect(joined.claims.video).toMatchObject(LISTENER_GRANT);
    expect(joined.claims.name).toMatch(/^Guest-/);
    expect(joined.claims.attributes.figure).toBe(''); // no account, no figure: the letter
    expect((await join(guest, service, call)).identity).toBe(joined.identity);
  });

  it('organisers start on the stage, as listeners once it is full', async () => {
    ({ t, service } = callApp());
    const olga = await organiser(t);
    const call = await liveCall(olga);
    const host = await join(olga, service, call);
    expect(host.kind).toBe('host');
    expect(host.claims.video).toMatchObject({
      canPublish: true,
      canPublishData: false,
      canUpdateOwnMetadata: false,
      canPublishSources: SPEAKER_SOURCES,
    });
    setSetting(t.db, 'calls.maxSpeakers', 1);
    const second = await join(await organiser(t, 'otto'), service, call);
    expect(second.claims.video).toMatchObject(LISTENER_GRANT);
  });

  it('listenOnly: an organiser gets a listener token and keeps no stage place', async () => {
    ({ t, service } = callApp());
    const olga = await organiser(t);
    const call = await liveCall(olga);
    const listening = await join(olga, service, call, { listenOnly: true });
    expect(listening.kind).toBe('host');
    expect(listening.claims.video).toEqual({
      ...LISTENER_GRANT,
      room: listening.claims.video.room,
    });
    // Not put on the stage by it: the call page's ordinary join still starts on the stage.
    const onPage = await join(olga, service, call);
    expect(onPage.claims.video).toMatchObject({ canPublish: true });
    // And once on the stage, listenOnly still listens only.
    const again = await join(olga, service, call, { listenOnly: true });
    expect(again.claims.video).toMatchObject(LISTENER_GRANT);
  });

  it('a member who hides their online status listens as "A listener"', async () => {
    ({ t, service } = callApp());
    const call = await liveCall(await organiser(t));
    const shy = await registerUser(t, 'shy');
    t.db.prepare('UPDATE users SET show_online = 0 WHERE id = ?').run(shy.user.id);
    const { claims } = await join(shy.agent, service, call);
    expect(claims.name).toBe('A listener');
    // No figure either: it would name them.
    expect(claims.attributes.figure).toBe('');
  });
});

describe('refusals', () => {
  it('only live calls can be joined', async () => {
    ({ t, service } = callApp());
    const olga = await organiser(t);
    const scheduled = await newCall(olga);
    expect((await t.client().post(`/api/calls/${scheduled.id}/join`)).status).toBe(409);
    await olga.post(`/api/calls/${scheduled.id}/end`);
    const ended = await t.client().post(`/api/calls/${scheduled.id}/join`);
    expect([ended.status, ended.body.error]).toEqual([410, 'call_ended']);
  });

  it('members and guests banned in the chat cannot join', async () => {
    ({ t, service } = callApp());
    const call = await liveCall(await organiser(t));
    const mia = await registerUser(t, 'mia');
    ban(t, 'ban', { userId: mia.user.id });
    expect((await mia.agent.post(`/api/calls/${call.id}/join`)).body.error).toBe('banned');
    const guest = t.client();
    const joined = await join(guest, service, call);
    const guestId = t.db
      .prepare('SELECT guest_id FROM call_participants WHERE identity = ?')
      .get(joined.identity).guest_id;
    ban(t, 'ban', { guestId });
    expect((await guest.post(`/api/calls/${call.id}/join`)).status).toBe(403);
    // A chat mute does not keep anyone from listening.
    const ann = await registerUser(t, 'ann');
    ban(t, 'mute', { userId: ann.user.id });
    expect((await join(ann.agent, service, call)).kind).toBe('member');
  });

  it('is refused when the call is full, except for someone already in it', async () => {
    ({ t, service } = callApp());
    const call = await liveCall(await organiser(t));
    setSetting(t.db, 'calls.maxParticipants', 2);
    const mia = await registerUser(t, 'mia');
    await join(mia.agent, service, call);
    await join(t.client(), service, call);
    const third = await t.client().post(`/api/calls/${call.id}/join`);
    expect([third.status, third.body.error]).toEqual([403, 'call_full']);
    expect((await mia.agent.post(`/api/calls/${call.id}/join`)).status).toBe(200);
  });
});

describe('raising a hand', () => {
  it('members raise and lower it; the call service gets it as attributes', async () => {
    ({ t, service } = callApp());
    const call = await liveCall(await organiser(t));
    const mia = await registerUser(t, 'mia');
    const { identity } = await join(mia.agent, service, call);
    expect((await mia.agent.post(`/api/calls/${call.id}/hand`).send({ raised: true })).status).toBe(
      200
    );
    const [, who, { attributes }] = service.log.at(-1);
    expect(who).toBe(identity);
    expect(attributes.hand).toBe('1');
    expect(Date.parse(attributes.handAt)).not.toBeNaN();
    // A new token after a reload still carries the raised hand.
    expect((await join(mia.agent, service, call)).claims.attributes.hand).toBe('1');
    await mia.agent.post(`/api/calls/${call.id}/hand`).send({ raised: false });
    expect(service.log.at(-1)[2].attributes).toEqual({ hand: '0', handAt: '' });
  });

  it('guests cannot; members must have joined; speakers need no hand', async () => {
    ({ t, service } = callApp());
    const olga = await organiser(t);
    const call = await liveCall(olga);
    const guest = t.client();
    await join(guest, service, call);
    expect((await guest.post(`/api/calls/${call.id}/hand`).send({ raised: true })).status).toBe(
      401
    );
    const mia = await registerUser(t, 'mia');
    const early = await mia.agent.post(`/api/calls/${call.id}/hand`).send({ raised: true });
    expect([early.status, early.body.error]).toEqual([409, 'not_joined']);
    await join(olga, service, call);
    expect((await olga.post(`/api/calls/${call.id}/hand`).send({ raised: true })).status).toBe(409);
  });
});

describe('the shared view while the member is in the call already', () => {
  const asView = { listenOnly: true, shared: true };

  it('answers 409 in_call_elsewhere without a token, until the member has left', async () => {
    ({ t, service } = callApp());
    const olga = await organiser(t);
    const call = await liveCall(olga);
    const mia = (await registerUser(t, 'mia')).agent;
    // Not in the call yet: the view gets a listener's token like any view.
    expect((await join(mia, service, call, asView)).claims.video.canPublish).toBe(false);
    service.connected.clear();
    // Now on the call page.
    const page = await join(mia, service, call);
    const refused = await join(mia, service, call, asView);
    expect(refused.status).toBe(409);
    expect(refused.body.error).toBe('in_call_elsewhere');
    expect(refused.body.token).toBeUndefined();
    expect([...service.connected.keys()]).toEqual([page.identity]);
    // The organiser's view is refused the same way while on the stage.
    await join(olga, service, call);
    expect((await join(olga, service, call, asView)).status).toBe(409);
    service.connected.delete(page.identity);
    expect((await join(mia, service, call, asView)).identity).toBe(page.identity);
  });

  it('concerns the shared view of members only', async () => {
    ({ t, service } = callApp());
    const call = await liveCall(await organiser(t));
    const mia = (await registerUser(t, 'mia')).agent;
    await join(mia, service, call);
    // The view of one named call joins as before.
    expect((await join(mia, service, call, { listenOnly: true })).claims).toBeTruthy();
    const guest = t.client();
    await join(guest, service, call);
    expect((await join(guest, service, call, asView)).claims).toBeTruthy();
  });

  it('counts a waiting view against its account, not the address', async () => {
    ({ t, service } = callApp({ rateLimits: { callJoin: { windowMs: 60_000, max: 3 } } }));
    const call = await liveCall(await organiser(t));
    const mia = (await registerUser(t, 'mia')).agent;
    const ben = (await registerUser(t, 'ben')).agent;
    await join(mia, service, call); // the address's first
    for (let i = 0; i < 3; i += 1) {
      expect((await join(mia, service, call, asView)).status).toBe(409);
    }
    expect((await join(mia, service, call, asView)).status).toBe(429);
    expect((await join(ben, service, call)).claims).toBeTruthy();
  });
});
