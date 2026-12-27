// ============================================================
// File:        chatRooms.test.js
// Path:        server/test/chatRooms.test.js
// Project:     Seasonal Entertainment
// Description: Guards the chat room editor (admins only, audited) and the guest-writable flag:
//              guests write only in rooms explicitly marked so, new rooms are not.
// ============================================================

import { afterEach, describe, expect, it } from 'vitest';
import { chatApp, post } from './helpers/chat.js';
import { makeStaff, registerUser, auditActions } from './helpers/testApp.js';

let t;
afterEach(() => t?.close());

describe('room editor', () => {
  it('admins add and edit rooms (audited); others cannot', async () => {
    t = chatApp();
    const { agent: organiser } = await makeStaff(t, 'olga', 'organiser');
    const { agent: admin } = await makeStaff(t, 'ada', 'admin');
    const room = { slug: 'quiz', name: 'Quiz', readAccess: 'members', writeAccess: 'members' };
    expect((await organiser.post('/api/admin/chat/rooms').send(room)).status).toBe(403);
    const created = await admin.post('/api/admin/chat/rooms').send(room);
    expect(created.status).toBe(201);
    await admin
      .put(`/api/admin/chat/rooms/${created.body.room.id}`)
      .send({ ...room, readAccess: 'everyone' });
    expect(auditActions(t)).toEqual(['chat.room_create', 'chat.room_edit']);
    expect((await t.client().get('/api/chat/rooms')).body.rooms.map((r) => r.slug)).toContain(
      'quiz'
    );
  });

  // Write access "everyone" alone does not let guests in: the room must say so explicitly.
  it('guests write only in rooms marked guest-writable; new rooms are not', async () => {
    t = chatApp();
    const { agent: admin } = await makeStaff(t, 'ada', 'admin');
    const { agent: member } = await registerUser(t, 'mia');
    const open = { slug: 'lobby', name: 'Lobby', readAccess: 'everyone', writeAccess: 'everyone' };
    const created = (await admin.post('/api/admin/chat/rooms').send(open)).body.room;
    expect(created.guestWritable).toBe(false);
    expect((await post(t.client(), 'lobby', 'hi')).status).toBe(403);
    expect((await post(member, 'lobby', 'hi')).status).toBe(201);
    const guestRooms = (await t.client().get('/api/chat/rooms')).body.rooms;
    expect(guestRooms.find((r) => r.slug === 'lobby').canWrite).toBe(false);

    const edit = (room) => admin.put(`/api/admin/chat/rooms/${created.id}`).send(room);
    expect((await edit({ ...open, writeAccess: 'members', guestWritable: true })).status).toBe(400);
    expect((await edit({ ...open, guestWritable: true })).body.room.guestWritable).toBe(true);
    expect((await post(t.client(), 'lobby', 'hi')).status).toBe(201);
  });
});
