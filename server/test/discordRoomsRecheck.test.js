// ============================================================
// File:        discordRoomsRecheck.test.js
// Path:        server/test/discordRoomsRecheck.test.js
// Project:     Seasonal Entertainment
// Description: Admin changes to who may read a room for Discord steps reach open chat sockets
//              at once (chat/hub.js recheckAllRooms; docs/CHAT.md, "Rooms for Discord steps"):
//              a room's step rule, a step's role id and the ladder order. A member who lost the
//              room is told "not_allowed" and gets no more of its messages; every connected
//              member hears "access" and finds a room they gained in their list.
// ============================================================

import { afterEach, describe, expect, it } from 'vitest';
import { post } from './helpers/chat.js';
import {
  closeSockets,
  cookieOf,
  listeningChat,
  liveSocket,
  stopServer,
} from './helpers/chatSocket.js';
import { DISCORD_TEST } from './helpers/fakeDiscord.js';
import {
  FARMER_SILVER,
  GOLDEN,
  SILVER,
  linkDiscord,
  mapRoleIds,
  mapStep,
  seedTestSteps,
  stepId,
  whalesRoom,
} from './helpers/steps.js';
import { makeStaff, registerUser } from './helpers/testApp.js';

let t;
let server;
afterEach(async () => {
  await closeSockets();
  await stopServer(server);
  server = null;
  t?.close();
});

// Whales opens from Golden (Holder) or Farmer Silver. Bert (Golden) and Cleo (Silver) are
// connected, Bert reading Whales.
async function setup() {
  let url;
  ({ t, server, url } = await listeningChat({ discord: DISCORD_TEST }));
  await seedTestSteps(t.db);
  mapRoleIds(t.db);
  const { agent: admin } = await makeStaff(t, 'boss', 'admin');
  const room = whalesRoom(t.db);
  const created = await admin.post('/api/admin/chat/rooms').send(room);
  expect(created.status).toBe(201);
  const people = {};
  for (const [name, roles] of [
    ['bert', [GOLDEN]],
    ['cleo', [SILVER]],
    ['dora', [FARMER_SILVER]],
  ]) {
    people[name] = await registerUser(t, name);
    linkDiscord(t.db, people[name].user.id, roles);
    people[name].socket = liveSocket(url, { cookie: cookieOf(people[name].agent) });
    await people[name].socket.opened;
  }
  expect((await people.bert.socket.subscribe('whales')).type).toBe('subscribed');
  return { admin, people, room, roomId: created.body.room.id };
}

const roomSlugs = async (agent) =>
  (await agent.get('/api/chat/rooms')).body.rooms.map((r) => r.slug);

// Bert lost Whales: told so at once, and its messages no longer reach him.
async function expectLost(people) {
  expect(await people.bert.socket.next('error')).toMatchObject({
    error: 'not_allowed',
    room: 'whales',
  });
  expect(await people.bert.socket.next('access')).toBeTruthy();
  expect((await post(people.dora.agent, 'whales', 'after')).status).toBe(201);
  // The witness: a later message in the open room, which reaches him and so proves the order
  // of his pushes.
  const { socket } = people.bert;
  socket.ws.send(JSON.stringify({ type: 'subscribe', room: 'general' }));
  await socket.until((e) => e.type === 'subscribed' && e.room === 'general');
  const witness = (await post(people.dora.agent, 'general', 'witness')).body.message;
  await socket.until((e) => e.message?.id === witness.id);
  expect(socket.events.filter((e) => e.type === 'message')).toHaveLength(1);
}

// Cleo gained Whales: her page hears "access", and the reloaded list has it.
async function expectGained(people) {
  expect(await people.cleo.socket.next('access')).toBeTruthy();
  expect(await roomSlugs(people.cleo.agent)).toContain('whales');
  expect((await people.cleo.socket.subscribe('whales')).type).toBe('subscribed');
}

describe('admin changes reach open connections at once', () => {
  it('a room rule: lost and gained', async () => {
    const { admin, people, room, roomId } = await setup();
    expect(await roomSlugs(people.cleo.agent)).not.toContain('whales');
    const res = await admin
      .put(`/api/admin/chat/rooms/${roomId}`)
      .send({ ...room, stepIds: [stepId(t.db, 'Silver'), stepId(t.db, 'Farmer Silver')] });
    expect(res.status).toBe(200);
    await expectGained(people);
    // Golden is above Silver: Bert keeps it.
    expect(people.bert.socket.events.some((e) => e.type === 'error')).toBe(false);
    await admin
      .put(`/api/admin/chat/rooms/${roomId}`)
      .send({ ...room, stepIds: [stepId(t.db, 'Farmer Silver')] });
    await expectLost(people);
  });

  it("a step's role id: lost and gained", async () => {
    const { admin, people } = await setup();
    // Cleo's role becomes Golden; Bert's role id now belongs to no step.
    mapStep(t.db, 'Silver', null);
    const res = await admin
      .put(`/api/admin/discord/steps/${stepId(t.db, 'Golden')}`)
      .send({ name: 'Golden', roleId: SILVER });
    expect(res.status).toBe(200);
    await expectLost(people);
    await expectGained(people);
  });

  it('the ladder order: gained', async () => {
    const { admin, people } = await setup();
    const ids = t.db
      .prepare("SELECT id FROM discord_steps WHERE ladder = 'holder' ORDER BY position")
      .all()
      .map((r) => r.id);
    // Silver moves to the top of the Holder ladder, above Golden.
    const silver = stepId(t.db, 'Silver');
    const order = [...ids.filter((id) => id !== silver), silver];
    const res = await admin.post('/api/admin/discord/ladders/holder/order').send({ ids: order });
    expect(res.status).toBe(200);
    await expectGained(people);
  });
});
