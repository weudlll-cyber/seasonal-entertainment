// ============================================================
// File:        profileFigure.test.js
// Path:        server/test/profileFigure.test.js
// Project:     Seasonal Entertainment
// Description: Guards the player figure (profiles/figure.js; docs/AUTH.md, "Member profiles";
//              decided 2026-12-07): GET and PUT /api/profile/figure for members only (a guest
//              gets 401), one's own only (a user id in the body changes nothing), a foreign
//              Origin refused; a code the kit does not read is refused (400) and nothing is
//              stored; a saved code comes back in its canonical form. A member who never chose
//              one is drawn as randomFigure(their id) with nothing stored. The figure reaches
//              the session answer, the games' authorize answer (X-Acting-User-Figure: stored,
//              else random), room messages (authorFigure: stored or null), a direct
//              conversation's partner, the member's profile page and, while their name is
//              shown, their call attributes (callStage.test.js, callJoin.test.js); it goes with
//              the account.
// ============================================================

import { figureCode, parseFigure, randomFigure } from '@seasonal/kit';
import { afterEach, describe, expect, it } from 'vitest';
import { post } from './helpers/chat.js';
import { GAMES, gamesApp } from './helpers/embeddedGames.js';
import { makeStaff, registerUser } from './helpers/testApp.js';
import { seedChatRooms } from '../src/chat/seed.js';

let t;
afterEach(() => t?.close());

// The figure apps: the games switched on (authorize) and the chat rooms seeded.
const figureApp = () => {
  t = gamesApp();
  seedChatRooms(t.db);
  return t;
};
const randomOf = (id) => figureCode(randomFigure(String(id)));
// A chosen figure that differs from anyone's random one in these tests.
const CHOSEN = figureCode(randomFigure('a chosen figure'));
const stored = (id) =>
  t.db.prepare('SELECT figure FROM member_profiles WHERE user_id = ?').get(id)?.figure ?? null;
const putFigure = (agent, body) => agent.put('/api/profile/figure').send(body);
const authorizeFigure = async (agent) =>
  (await agent.get(`/api/games/${GAMES[0]}/authorize`).set('X-Original-Method', 'GET')).headers[
    'x-acting-user-figure'
  ];

describe('one own figure', () => {
  it('members only: a guest gets 401 on reading and saving', async () => {
    figureApp();
    expect((await t.client().get('/api/profile/figure')).status).toBe(401);
    expect((await putFigure(t.client(), { figure: CHOSEN })).status).toBe(401);
  });

  it('never chosen: the random figure of the account id, nothing stored', async () => {
    figureApp();
    const { agent, user } = await registerUser(t, 'mia');
    const { body } = await agent.get('/api/profile/figure');
    expect(body).toEqual({ ok: true, figure: randomOf(user.id), chosen: false });
    expect(stored(user.id)).toBeNull();
    expect((await agent.get('/api/auth/session')).body.user.figure).toBe(randomOf(user.id));
  });

  it('saves one own figure only: a user id in the body changes nothing', async () => {
    figureApp();
    const { agent, user: mia } = await registerUser(t, 'mia');
    const { agent: tomAgent, user: tom } = await registerUser(t, 'tom');
    const res = await putFigure(agent, { figure: CHOSEN, userId: tom.id });
    expect(res.status).toBe(200);
    expect(res.body.figure).toBe(CHOSEN);
    expect(stored(mia.id)).toBe(CHOSEN);
    expect(stored(tom.id)).toBeNull();
    expect((await agent.get('/api/profile/figure')).body).toEqual({
      ok: true,
      figure: CHOSEN,
      chosen: true,
    });
    expect((await tomAgent.get('/api/profile/figure')).body.figure).toBe(randomOf(tom.id));
    // Their profile pages show the same: the saved one, the random one.
    expect((await tomAgent.get('/api/members/mia')).body.profile.figure).toBe(CHOSEN);
    expect((await agent.get('/api/members/tom')).body.profile.figure).toBe(randomOf(tom.id));
  });

  it('a foreign Origin is refused and nothing is stored', async () => {
    figureApp();
    const { agent, user } = await registerUser(t, 'mia');
    const res = await putFigure(agent, { figure: CHOSEN }).set('Origin', 'https://example.org');
    expect(res.status).toBe(403);
    expect(stored(user.id)).toBeNull();
  });

  it('refuses what the kit does not read as a figure (400), storing nothing', async () => {
    figureApp();
    const { agent, user } = await registerUser(t, 'mia');
    const wrong = [
      undefined,
      42,
      '',
      'zz',
      `${CHOSEN}0`,
      `<svg onload="x">${CHOSEN}</svg>`,
      CHOSEN.toUpperCase().replace(/^./, '!'),
    ];
    for (const figure of wrong) {
      expect(parseFigure(figure)).toBeUndefined();
      const res = await putFigure(agent, { figure });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('invalid_input');
    }
    expect(stored(user.id)).toBeNull();
  });
});

describe('where the figure goes', () => {
  it('X-Acting-User-Figure: the stored code, else the random one', async () => {
    figureApp();
    const { agent, user } = await registerUser(t, 'mia');
    expect(await authorizeFigure(agent)).toBe(randomOf(user.id));
    await putFigure(agent, { figure: CHOSEN });
    expect(await authorizeFigure(agent)).toBe(CHOSEN);
    // A guest gets no figure.
    expect(await authorizeFigure(t.client())).toBeUndefined();
  });

  it('room messages carry the stored code or null; a direct partner the shown one', async () => {
    figureApp();
    const { agent: mia, user: miaUser } = await registerUser(t, 'mia');
    const { agent: tom, user: tomUser } = await registerUser(t, 'tom');
    await putFigure(mia, { figure: CHOSEN });
    await post(mia, 'general', 'hello');
    await post(tom, 'general', 'hi');
    const { messages } = (await tom.get('/api/chat/rooms/general/messages')).body;
    const byAuthor = Object.fromEntries(messages.map((m) => [m.author, m.authorFigure]));
    expect(byAuthor).toEqual({ mia: CHOSEN, tom: null });
    const partner = async (agent, id) => (await agent.get(`/api/chat/direct/${id}`)).body.partner;
    expect((await partner(tom, miaUser.id)).figure).toBe(CHOSEN);
    expect((await partner(mia, tomUser.id)).figure).toBe(randomOf(tomUser.id));
  });

  it('goes with the account', async () => {
    figureApp();
    const { agent, user } = await registerUser(t, 'mia');
    const { agent: admin } = await makeStaff(t, 'ada', 'admin');
    await putFigure(agent, { figure: CHOSEN });
    expect((await admin.delete(`/api/admin/users/${user.id}`)).status).toBe(200);
    expect(stored(user.id)).toBeNull();
    expect(t.db.prepare('SELECT COUNT(*) AS n FROM member_profiles').get().n).toBe(0);
  });
});
