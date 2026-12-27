// ============================================================
// File:        callStage.test.js
// Path:        server/test/callStage.test.js
// Project:     Seasonal Entertainment
// Description: Organisers' stage actions (docs/CALLS.md, "The stage"): only organisers and
//              admins invite, remove and mute; an invited member gets exactly the speaker
//              permission, their name and their player figure (taken again with the name when
//              they listen as "A listener"); guests and members muted in the chat are refused,
//              as are people not connected and invitations above the stage cap; removal
//              revokes publishing; mute reaches microphone tracks only; speakers may leave;
//              the call service answers before the database flag changes (a failure leaves
//              both as they were) and two invitations at once cannot both take the last
//              place; every organiser action is audited and rate-limited.
// ============================================================

import { figureCode, randomFigure } from '@seasonal/kit';
import { TrackSource } from 'livekit-server-sdk';
import { afterEach, describe, expect, it } from 'vitest';
import { setSetting } from '../src/settings/store.js';
import { callApp, join, liveCall, organiser } from './helpers/calls.js';
import { sanction } from './helpers/chat.js';
import { registerUser, auditActions } from './helpers/testApp.js';

let t;
let service;
afterEach(() => t.close());

const SPEAKER = {
  canSubscribe: true,
  canPublish: true,
  canPublishData: false,
  canPublishSources: [
    TrackSource.MICROPHONE,
    TrackSource.CAMERA,
    TrackSource.SCREEN_SHARE,
    TrackSource.SCREEN_SHARE_AUDIO,
  ],
};
const LISTENER = {
  canSubscribe: true,
  canPublish: false,
  canPublishData: false,
  canPublishSources: [],
};

// A live call with an organiser and the member "mia" connected as a listener.
async function stage() {
  ({ t, service } = callApp());
  const olga = await organiser(t);
  const call = await liveCall(olga);
  await join(olga, service, call);
  const mia = await registerUser(t, 'mia');
  const listener = await join(mia.agent, service, call);
  return { olga, call, mia, identity: listener.identity };
}
const invite = (agent, call, identity) => agent.post(`/api/calls/${call.id}/stage/${identity}`);

describe('inviting to the stage', () => {
  it('gives exactly the speaker permission and the real name', async () => {
    const { olga, call, mia, identity } = await stage();
    t.db.prepare('UPDATE users SET show_online = 0 WHERE id = ?').run(mia.user.id);
    expect((await invite(olga, call, identity)).status).toBe(200);
    const [kind, who, options] = service.log.at(-1);
    expect([kind, who]).toEqual(['update', identity]);
    // Named on the stage, so their figure too (hidden as a listener, it had none).
    expect(options).toEqual({
      permission: SPEAKER,
      name: 'mia',
      attributes: { figure: figureCode(randomFigure(String(mia.user.id))), hand: '0', handAt: '' },
    });
    // A new token (reload) keeps the stage.
    expect((await join(mia.agent, service, call)).claims.video.canPublish).toBe(true);
    expect(auditActions(t)).toContain('call.invite');
  });

  it('is for organisers and admins only', async () => {
    const { call, mia, identity } = await stage();
    expect((await invite(mia.agent, call, identity)).status).toBe(403);
    expect((await invite(t.client(), call, identity)).status).toBe(401);
    expect(service.log.some(([kind]) => kind === 'update')).toBe(false);
  });

  it('refuses guests, members muted in the chat, people not connected, a full stage', async () => {
    const { olga, call, identity } = await stage();
    const guest = await join(t.client(), service, call);
    expect((await invite(olga, call, guest.identity)).body.error).toBe('guest_listener');

    const ann = await registerUser(t, 'ann');
    const annIn = await join(ann.agent, service, call);
    sanction(t, { kind: 'mute', userId: ann.user.id, until: '2999-01-01', target: 'ann' });
    expect((await invite(olga, call, annIn.identity)).body.error).toBe('sanctioned');

    service.connected.delete(identity);
    expect((await invite(olga, call, identity)).body.error).toBe('not_connected');
    await join((await registerUser(t, 'mia2')).agent, service, call);

    setSetting(t.db, 'calls.maxSpeakers', 1);
    const bob = await registerUser(t, 'bob');
    const bobIn = await join(bob.agent, service, call);
    expect((await invite(olga, call, bobIn.identity)).body.error).toBe('stage_full');
    expect((await olga.post(`/api/calls/${call.id}/stage/p-nobody`)).status).toBe(404);
  });
});

describe('the call service and the database stay together', () => {
  const onStage = (call, identity) =>
    Boolean(
      t.db
        .prepare('SELECT on_stage FROM call_participants WHERE call_id = ? AND identity = ?')
        .get(call.id, identity)?.on_stage
    );

  it('two organisers inviting at once fill the last place only once', async () => {
    const { olga, call, identity } = await stage();
    // The organiser already speaks: one place is left.
    setSetting(t.db, 'calls.maxSpeakers', 2);
    const bobIn = await join((await registerUser(t, 'bob')).agent, service, call);
    const answers = await Promise.all([
      invite(olga, call, identity),
      invite(olga, call, bobIn.identity),
    ]);
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409]);
    expect([identity, bobIn.identity].filter((who) => onStage(call, who))).toHaveLength(1);
  });

  it('a call service that fails leaves the flag as it was, for invite and removal', async () => {
    const { olga, call, identity } = await stage();
    const update = service.updateParticipant;
    service.updateParticipant = async () => {
      throw new Error('call service down');
    };
    expect((await invite(olga, call, identity)).status).toBe(500);
    expect(onStage(call, identity)).toBe(false);
    // The failed invitation holds no place: the next one passes.
    service.updateParticipant = update;
    expect((await invite(olga, call, identity)).status).toBe(200);
    service.updateParticipant = async () => {
      throw new Error('call service down');
    };
    expect((await olga.delete(`/api/calls/${call.id}/stage/${identity}`)).status).toBe(500);
    expect(onStage(call, identity)).toBe(true);
  });
});

describe('leaving the stage and muting', () => {
  it('removal revokes publishing; a speaker may leave by themselves', async () => {
    const { olga, call, mia, identity } = await stage();
    await invite(olga, call, identity);
    expect((await olga.delete(`/api/calls/${call.id}/stage/${identity}`)).status).toBe(200);
    const miaFigure = figureCode(randomFigure(String(mia.user.id)));
    expect(service.log.at(-1)).toEqual([
      'update',
      identity,
      { permission: LISTENER, name: 'mia', attributes: { figure: miaFigure } },
    ]);
    expect((await join(mia.agent, service, call)).claims.video.canPublish).toBe(false);
    expect(auditActions(t)).toContain('call.unstage');
    expect((await olga.delete(`/api/calls/${call.id}/stage/${identity}`)).status).toBe(409);

    await invite(olga, call, identity);
    expect((await mia.agent.post(`/api/calls/${call.id}/leave-stage`)).status).toBe(200);
    expect(service.log.at(-1)[2].permission).toEqual(LISTENER);
    expect((await mia.agent.post(`/api/calls/${call.id}/leave-stage`)).status).toBe(409);

    // Hiding their online status, back to listening they are "A listener": the figure goes too.
    t.db.prepare('UPDATE users SET show_online = 0 WHERE id = ?').run(mia.user.id);
    await invite(olga, call, identity);
    await olga.delete(`/api/calls/${call.id}/stage/${identity}`);
    expect(service.log.at(-1)[2]).toMatchObject({
      name: 'A listener',
      attributes: { figure: '' },
    });
  });

  it('mute reaches the speaker microphone tracks only, by organisers only', async () => {
    const { olga, call, mia, identity } = await stage();
    await invite(olga, call, identity);
    service.connected.get(identity).tracks = [
      { sid: 'TR_mic', source: TrackSource.MICROPHONE, muted: false },
      { sid: 'TR_cam', source: TrackSource.CAMERA, muted: false },
      { sid: 'TR_screen_audio', source: TrackSource.SCREEN_SHARE_AUDIO, muted: false },
    ];
    expect((await mia.agent.post(`/api/calls/${call.id}/mute/${identity}`)).status).toBe(403);
    const res = await olga.post(`/api/calls/${call.id}/mute/${identity}`);
    expect(res.body.muted).toBe(1);
    expect(service.log.filter(([kind]) => kind === 'mute')).toEqual([['mute', identity, 'TR_mic']]);
    expect(auditActions(t)).toContain('call.mute');
  });

  it('organiser actions are rate-limited per account', async () => {
    ({ t, service } = callApp({ rateLimits: { callAction: { windowMs: 60_000, max: 1 } } }));
    const olga = await organiser(t);
    const call = await liveCall(olga);
    const mia = await join((await registerUser(t, 'mia')).agent, service, call);
    expect((await invite(olga, call, mia.identity)).status).toBe(200);
    expect((await olga.post(`/api/calls/${call.id}/mute/${mia.identity}`)).status).toBe(429);
  });
});
