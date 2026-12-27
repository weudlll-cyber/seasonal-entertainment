// ============================================================
// File:        chatPins.test.js
// Path:        server/test/chatPins.test.js
// Project:     Seasonal Entertainment
// Description: Guards pinned room messages (chat/pins.js, docs/CHAT.md "Pinned messages"):
//              only organisers and admins with 2FA pin and unpin (audited); every reader lists
//              a room's pins, the newest pin first; a hidden message loses its pin; a message
//              deleted with its account or room takes its pin along; the retention keeps a
//              pinned old message and deletes it after the unpin; the page around a message
//              (?around=) respects who may see it.
// ============================================================

import { afterEach, describe, expect, it } from 'vitest';
import { deleteChatData } from '../src/chat/accountData.js';
import { deleteExpiredChat } from '../src/chat/retention.js';
import { deleteRoomData } from '../src/chat/roomDeletion.js';
import { auditActions, bodies, chatApp, post } from './helpers/chat.js';
import { makeStaff, registerUser, setRole } from './helpers/testApp.js';
import { DAY_MS } from '@seasonal-entertainment/shared/time.js';

let t;
afterEach(() => t?.close());

const pinsOf = async (agent, room) =>
  (await agent.get(`/api/chat/rooms/${room}/pins`)).body.pins.map((p) => p.message.body);
const pinRows = () => t.db.prepare('SELECT COUNT(*) AS n FROM chat_pins').get().n;

describe('pinning', () => {
  it('members and guests cannot pin or unpin; organisers need 2FA', async () => {
    t = chatApp();
    const { agent: member, user } = await registerUser(t, 'mia');
    const { message } = (await post(member, 'general', 'hi')).body;
    for (const action of ['pin', 'unpin']) {
      expect((await member.post(`/api/chat/messages/${message.id}/${action}`)).status).toBe(403);
      expect((await t.client().post(`/api/chat/messages/${message.id}/${action}`)).status).toBe(
        401
      );
    }
    setRole(t, user.id, 'organiser');
    const no2fa = await member.post(`/api/chat/messages/${message.id}/pin`);
    expect(no2fa.body.error).toBe('two_factor_required');
    expect(pinRows()).toBe(0);
    expect(auditActions(t)).toEqual([]);
  });

  it('organisers and admins pin and unpin; everyone reads the pins, newest pin first', async () => {
    t = chatApp();
    const { agent: member } = await registerUser(t, 'mia');
    const { agent: organiser } = await makeStaff(t, 'olga', 'organiser');
    const { agent: admin } = await makeStaff(t, 'ada', 'admin');
    const first = (await post(member, 'general', 'first')).body.message;
    const second = (await post(member, 'general', 'second')).body.message;
    expect((await organiser.post(`/api/chat/messages/${first.id}/pin`)).status).toBe(200);
    // Later than the first pin, so it lists first.
    t.db.prepare("UPDATE chat_pins SET pinned_at = '2000-01-01T00:00:00.000Z'").run();
    expect((await admin.post(`/api/chat/messages/${second.id}/pin`)).status).toBe(200);
    // Pinning twice changes nothing.
    await admin.post(`/api/chat/messages/${second.id}/pin`);
    expect(await pinsOf(t.client(), 'general')).toEqual(['second', 'first']);
    const listed = (await member.get('/api/chat/rooms/general/messages')).body.messages;
    expect(listed.map((m) => m.pinned)).toEqual([true, true]);

    expect((await admin.post(`/api/chat/messages/${first.id}/unpin`)).status).toBe(200);
    expect(await pinsOf(member, 'general')).toEqual(['second']);
    expect(auditActions(t)).toEqual(['chat.pin', 'chat.pin', 'chat.unpin']);
  });

  it('a room the reader may not read has no pins for them', async () => {
    t = chatApp();
    const { agent: member } = await registerUser(t, 'mia');
    const { agent: organiser } = await makeStaff(t, 'olga', 'organiser');
    const { message } = (await post(organiser, 'organisers', 'secret')).body;
    await organiser.post(`/api/chat/messages/${message.id}/pin`);
    expect((await member.get('/api/chat/rooms/organisers/pins')).status).toBe(404);
    expect(await pinsOf(organiser, 'organisers')).toEqual(['secret']);
  });

  it('a hidden message loses its pin and cannot be pinned again', async () => {
    t = chatApp();
    const { agent: member } = await registerUser(t, 'mia');
    const { agent: organiser } = await makeStaff(t, 'olga', 'organiser');
    const { message } = (await post(member, 'general', 'rude')).body;
    await organiser.post(`/api/chat/messages/${message.id}/pin`);
    await organiser.post(`/api/chat/messages/${message.id}/hide`);
    expect(pinRows()).toBe(0);
    expect(await pinsOf(organiser, 'general')).toEqual([]);
    const again = await organiser.post(`/api/chat/messages/${message.id}/pin`);
    expect(again.status).toBe(409);
  });

  it('a message deleted with its account or its room takes its pin along', async () => {
    t = chatApp();
    const { agent: member, user } = await registerUser(t, 'mia');
    const { agent: organiser } = await makeStaff(t, 'olga', 'organiser');
    const { message } = (await post(member, 'general', 'mine')).body;
    const staffPost = (await post(organiser, 'announcements', 'news')).body.message;
    await organiser.post(`/api/chat/messages/${message.id}/pin`);
    await organiser.post(`/api/chat/messages/${staffPost.id}/pin`);
    t.db.transaction(() => deleteChatData(t.db, user.id))();
    expect(pinRows()).toBe(1);
    const room = t.db.prepare("SELECT id FROM chat_rooms WHERE slug = 'announcements'").get();
    t.db.transaction(() => deleteRoomData(t.db, room.id))();
    expect(pinRows()).toBe(0);
  });
});

describe('retention and pins', () => {
  it('keeps a pinned old message while pinned and deletes it after the unpin', async () => {
    t = chatApp();
    const { agent: member } = await registerUser(t, 'mia');
    const { agent: organiser } = await makeStaff(t, 'olga', 'organiser');
    const { message: old } = (await post(member, 'general', 'old pinned')).body;
    const { message: other } = (await post(member, 'general', 'old plain')).body;
    const longAgo = new Date(Date.now() - 91 * DAY_MS).toISOString();
    t.db
      .prepare('UPDATE chat_messages SET created_at = ? WHERE id IN (?, ?)')
      .run(longAgo, old.id, other.id);
    await organiser.post(`/api/chat/messages/${old.id}/pin`);
    expect(deleteExpiredChat(t.db, 90)).toBe(1);
    expect(await bodies(member, 'general')).toEqual(['old pinned']);
    await organiser.post(`/api/chat/messages/${old.id}/unpin`);
    expect(deleteExpiredChat(t.db, 90)).toBe(1);
    expect(await bodies(member, 'general')).toEqual([]);
  });
});

describe('the page around a message', () => {
  it('gives the messages around it, and says whether it reaches the newest', async () => {
    t = chatApp();
    const { agent: member } = await registerUser(t, 'mia');
    const room = t.db.prepare("SELECT id FROM chat_rooms WHERE slug = 'general'").get();
    const add = t.db.prepare(
      `INSERT INTO chat_messages (room_id, author_name, body, created_at)
       VALUES (?, 'mia', ?, '2026-12-01T00:00:00.000Z')`
    );
    const ids = [];
    for (let i = 0; i < 300; i += 1) ids.push(Number(add.run(room.id, `m${i}`).lastInsertRowid));

    const page = (await member.get(`/api/chat/rooms/general/messages?around=${ids[100]}`)).body;
    expect(page.messages.length).toBe(101);
    expect(page.messages[0].body).toBe('m50');
    expect(page.messages.at(-1).body).toBe('m150');
    expect(page.newest).toBe(false);
    const end = (await member.get(`/api/chat/rooms/general/messages?around=${ids[280]}`)).body;
    expect(end.messages.at(-1).body).toBe('m299');
    expect(end.newest).toBe(true);
  });

  it('refuses a hidden message (but not to moderators) and a message of another room', async () => {
    t = chatApp();
    const { agent: member } = await registerUser(t, 'mia');
    const { agent: organiser } = await makeStaff(t, 'olga', 'organiser');
    const { message } = (await post(member, 'general', 'rude')).body;
    const { message: secret } = (await post(organiser, 'organisers', 'secret')).body;
    await organiser.post(`/api/chat/messages/${message.id}/hide`);
    const around = (agent, room, id) => agent.get(`/api/chat/rooms/${room}/messages?around=${id}`);
    expect((await around(member, 'general', message.id)).status).toBe(404);
    expect((await around(organiser, 'general', message.id)).status).toBe(200);
    // The organisers' message, asked for through a room the member may read.
    expect((await around(member, 'general', secret.id)).status).toBe(404);
    expect((await around(member, 'organisers', secret.id)).status).toBe(404);
  });
});
