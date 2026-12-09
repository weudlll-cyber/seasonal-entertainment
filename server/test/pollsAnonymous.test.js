// ============================================================
// File:        pollsAnonymous.test.js
// Path:        server/test/pollsAnonymous.test.js
// Project:     Seasonal Entertainment
// Description: Anonymous polls (polls/; docs/POLLS.md): an anonymous ballot names nobody and the
//              API never names its link; the first vote stays when the results show after the
//              vote; the vote changes until the end when they show after the end; the links go
//              however a poll ends (its end time, its call); an account deleted before the end
//              takes its anonymous ballot and text along, after the end the ballot stays; and an
//              account's deletion takes its named votes and texts. Split out of polls.test.js
//              (decided 2026-12-09, the 400-line rule for tests).
// ============================================================

import { afterEach, describe, expect, it } from 'vitest';
import { dropEndedLinks } from '../src/polls/store.js';
import { proof } from './helpers/accountKeys.js';
import { liveCall } from './helpers/calls.js';
import {
  CHOICE,
  create,
  later,
  optionIds,
  setup as setupApp,
  shown,
  vote,
} from './helpers/polls.js';
import { registerUser } from './helpers/testApp.js';

let t;
afterEach(() => t?.close());
async function setup() {
  const app = await setupApp();
  ({ t } = app);
  return app;
}

describe('anonymous polls', () => {
  const links = () => t.db.prepare('SELECT COUNT(*) AS n FROM poll_ballot_links').get().n;

  it('name nobody; results after the vote: the first vote stays; switch before the first vote', async () => {
    const { olga, mia } = await setup();
    const poll = await create(olga, { ...CHOICE, anonymous: false });
    expect(
      (await olga.post(`/api/polls/${poll.id}/anonymous`).send({ anonymous: true })).status
    ).toBe(200);
    const [friday, saturday] = optionIds(poll);
    await vote(mia, poll.id, { options: [friday], text: '' });
    expect((await vote(mia, poll.id, { options: [saturday] })).status).toBe(409);
    expect(t.db.prepare('SELECT user_id FROM poll_ballots').all()).toEqual([{ user_id: null }]);
    // Results right after the vote: no link is kept at all.
    expect(links()).toBe(0);
    expect((await shown(olga, poll.id)).results.options[0]).toEqual({ id: friday, count: 1 });
    expect((await shown(mia, poll.id)).myVote).toBeNull();
    const locked = await olga.post(`/api/polls/${poll.id}/anonymous`).send({ anonymous: false });
    expect(locked.status).toBe(409);
  });

  it('results after the end: the vote changes until the end; no answer carries the link', async () => {
    const { olga, mia } = await setup();
    const poll = await create(olga, { ...CHOICE, results: 'after_end', anonymous: true });
    const [friday, saturday] = optionIds(poll);
    const first = await vote(mia, poll.id, { options: [friday] });
    expect(first.body.poll).toMatchObject({ voted: true, canVote: true, myVote: null });
    const changed = await vote(mia, poll.id, { options: [saturday] });
    expect(changed.status).toBe(200);
    expect(links()).toBe(1);
    expect(t.db.prepare('SELECT user_id FROM poll_ballots').all()).toEqual([{ user_id: null }]);
    // Nothing the API answers names the link or a ballot (vote, list, summary, as staff too).
    const answers = [
      first.text,
      changed.text,
      (await mia.get('/api/polls')).text,
      (await olga.get('/api/polls')).text,
      (await mia.get('/api/polls/summary')).text,
    ];
    for (const text of answers) expect(text).not.toMatch(/ballot|link/i);
    await olga.post(`/api/polls/${poll.id}/end`);
    expect(links()).toBe(0);
    expect((await shown(olga, poll.id)).results.options.map((o) => o.count)).toEqual([0, 1, 0]);
  });

  it('the links go however the poll ends: its end time, its call', async () => {
    const { olga, mia, ben } = await setup();
    const timed = await create(olga, {
      ...CHOICE,
      results: 'after_end',
      anonymous: true,
      endsAt: later(60_000),
    });
    await vote(mia, timed.id, { options: optionIds(timed).slice(0, 1) });
    expect(links()).toBe(1);
    // Its end time passes: the polls job's sweep (dropEndedLinks) takes the link.
    dropEndedLinks(t.db, Date.now() + 120_000);
    expect(links()).toBe(0);

    const call = await liveCall(olga, 'Town hall');
    const inCall = await create(olga, {
      ...CHOICE,
      results: 'after_end',
      anonymous: true,
      callId: call.id,
    });
    await vote(ben, inCall.id, { options: optionIds(inCall).slice(0, 1) });
    expect(links()).toBe(1);
    await olga.post(`/api/calls/${call.id}/end`);
    expect(links()).toBe(0);
  });

  it('an account deleted before the end takes its anonymous ballot and text; after, it stays', async () => {
    const { olga } = await setup();
    const { agent: kim } = await registerUser(t, 'kim');
    const { agent: lea } = await registerUser(t, 'lea');
    const open = await create(olga, {
      ...CHOICE,
      results: 'after_end',
      anonymous: true,
      otherText: true,
    });
    const ended = await create(olga, { ...CHOICE, results: 'after_end', anonymous: true });
    await vote(kim, open.id, { text: 'Monday' });
    await vote(lea, ended.id, { options: optionIds(ended).slice(0, 1) });
    await olga.post(`/api/polls/${ended.id}/end`);
    for (const agent of [kim, lea]) {
      expect(
        (await agent.delete('/api/auth/account').send(await proof('correct-horse-1'))).status
      ).toBe(200);
    }
    expect((await shown(olga, open.id)).results).toMatchObject({ textCount: 0, texts: [] });
    expect((await shown(olga, open.id)).votes).toBe(0);
    // Ended before the deletion: the ballot names nobody and stays.
    expect((await shown(olga, ended.id)).votes).toBe(1);
  });
});

describe('an account deletion', () => {
  it("takes the account's votes and texts along; an anonymous ballot stays", async () => {
    const { olga } = await setup();
    const { agent: kim } = await registerUser(t, 'kim');
    const named = await create(olga, { ...CHOICE, otherText: true });
    const anonymous = await create(olga, { ...CHOICE, anonymous: true });
    await vote(kim, named.id, { text: 'Monday' });
    await vote(kim, anonymous.id, { options: [optionIds(anonymous)[0]] });

    expect(
      (await kim.delete('/api/auth/account').send(await proof('correct-horse-1'))).status
    ).toBe(200);
    expect((await shown(olga, named.id)).results.textCount).toBe(0);
    expect((await shown(olga, named.id)).votes).toBe(0);
    expect((await shown(olga, anonymous.id)).votes).toBe(1);
    expect(t.db.prepare('SELECT COUNT(*) AS n FROM poll_voters').get().n).toBe(0);
  });
});
