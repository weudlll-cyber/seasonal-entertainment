// ============================================================
// File:        chat.js
// Path:        server/test/helpers/chat.js
// Project:     Seasonal Entertainment
// Description: Chat test helpers: an app with the seeded rooms, posting, reading a room's
//              message texts, the audit log written so far, and a stored chat sanction.
// ============================================================

import { seedChatRooms } from '../../src/chat/seed.js';
import { makeTestApp } from './testApp.js';

export function chatApp(overrides, options) {
  const t = makeTestApp(overrides, options);
  seedChatRooms(t.db);
  return t;
}

export const post = (agent, room, body) =>
  agent.post(`/api/chat/rooms/${room}/messages`).send({ body });

export const bodies = async (agent, room) =>
  (await agent.get(`/api/chat/rooms/${room}/messages`)).body.messages.map((m) => m.body);

export const auditActions = (t) =>
  t.db
    .prepare('SELECT action FROM audit_log ORDER BY id')
    .all()
    .map((r) => r.action);

// The audit log's rows, oldest first: columns is the SELECT list, where an optional condition
// (test text, never input).
export const auditRows = (t, columns, where = '1') =>
  t.db.prepare(`SELECT ${columns} FROM audit_log WHERE ${where} ORDER BY id`).all();

// A chat sanction of `kind` ('mute' or 'ban') against an account or a guest, as a moderator's
// action would have stored it; until: an ISO time, or null for no end.
export function sanction(
  t,
  { kind, userId = null, guestId = null, until = null, target = 'x', createdAt = 'now' }
) {
  t.db
    .prepare(
      `INSERT INTO chat_sanctions (kind, user_id, guest_id, target, until, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, 'mod', ?)`
    )
    .run(kind, userId, guestId, target, until, createdAt);
}
