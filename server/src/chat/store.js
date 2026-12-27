// ============================================================
// File:        store.js
// Path:        server/src/chat/store.js
// Project:     Seasonal Entertainment
// Description: Data access for the chat: rooms (with the Discord steps that open a room, if
//              any: stepRule, docs/CHAT.md "Rooms for Discord steps"), guest names (unique while
//              held), reports and sanctions. Messages: messages.js.
// ============================================================

import { randomBytes } from 'node:crypto';
import { GUEST_PREFIX } from '@seasonal-entertainment/shared/chatRules.js';
import { base32Encode } from '../twofa/totp.js';
import { isoNow } from '../db/isoNow.js';

// stepRule: the steps that open the room ([{ id, ladder, position }]; empty: no rule), read
// with the step order as it is now, so reordering the steps moves the rule along.
const ROOM_COLUMNS = `id, slug, name, read_access AS readAccess, write_access AS writeAccess,
  guest_writable AS guestWritable, position, listed, closed,
  (SELECT json_group_array(json_object('id', s.id, 'ladder', s.ladder, 'position', s.position))
     FROM room_step_rules rr JOIN discord_steps s ON s.id = rr.step_id
     WHERE rr.room_id = chat_rooms.id) AS stepRule`;

const toRoom = (row) =>
  row && {
    ...row,
    guestWritable: row.guestWritable === 1,
    listed: row.listed === 1,
    closed: row.closed === 1,
    stepRule: JSON.parse(row.stepRule),
  };

// --- rooms ---------------------------------------------------------------------------
// The listed rooms (room lists, unread counters, the admin's room editor); include: the slug
// of one unlisted room to add (a call's chat, for the panel that shows it).
export function listRooms(db, { include = null } = {}) {
  return db
    .prepare(
      `SELECT ${ROOM_COLUMNS} FROM chat_rooms WHERE listed = 1 OR slug = ? ORDER BY position, id`
    )
    .all(include)
    .map(toRoom);
}

// An unlisted room for another area (a call's chat, calls/): created hidden from the room
// lists; closeRoom() makes it read-only for everyone (messages stay, normal retention).
export function createUnlistedRoom(db, room) {
  const created = saveRoom(db, room);
  db.prepare('UPDATE chat_rooms SET listed = 0 WHERE id = ?').run(created.id);
  return findRoom(db, created.id);
}

export function closeRoom(db, id) {
  db.prepare('UPDATE chat_rooms SET closed = 1 WHERE id = ?').run(id);
}

// A team-only call's room (organisers' level, calls/team.js) once the call is opened to
// everyone: read and write for everyone, guests writing where they may in General.
export function openRoomToEveryone(db, id, guestWritable) {
  db.prepare(
    `UPDATE chat_rooms SET read_access = 'everyone', write_access = 'everyone', guest_writable = ?
     WHERE id = ?`
  ).run(guestWritable ? 1 : 0, id);
}

export function findRoomBySlug(db, slug) {
  return toRoom(db.prepare(`SELECT ${ROOM_COLUMNS} FROM chat_rooms WHERE slug = ?`).get(slug));
}

export function findRoom(db, id) {
  return toRoom(db.prepare(`SELECT ${ROOM_COLUMNS} FROM chat_rooms WHERE id = ?`).get(id));
}

// room.stepIds (optional): the steps that open the room, at most one per ladder (checked by the
// route); given, it replaces the rule, [] removes it.
export function saveRoom(db, room, id) {
  return db.transaction(() => {
    const saved = saveRoomRow(db, room, id);
    if (room.stepIds) {
      db.prepare('DELETE FROM room_step_rules WHERE room_id = ?').run(saved.id);
      const insert = db.prepare('INSERT INTO room_step_rules (room_id, step_id) VALUES (?, ?)');
      for (const stepId of room.stepIds) insert.run(saved.id, stepId);
    }
    return findRoom(db, saved.id);
  })();
}

function saveRoomRow(db, room, id) {
  const values = [
    room.slug,
    room.name,
    room.readAccess,
    room.writeAccess,
    room.guestWritable ? 1 : 0,
  ];
  if (id === undefined) {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO chat_rooms (slug, name, read_access, write_access, guest_writable, position)
         VALUES (?, ?, ?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM chat_rooms))`
      )
      .run(...values);
    return findRoom(db, Number(lastInsertRowid));
  }
  db.prepare(
    `UPDATE chat_rooms SET slug = ?, name = ?, read_access = ?, write_access = ?, guest_writable = ?
     WHERE id = ?`
  ).run(...values, id);
  return findRoom(db, id);
}

// --- guests --------------------------------------------------------------------------
// Six base32 characters (a-z, 2-7): about a billion names, so running out is impossible in
// practice while names are released after 30 days unused and new ones are limited per IP.
const randomGuestSuffix = () => base32Encode(randomBytes(4)).slice(0, 6).toLowerCase();

// A name nobody holds right now: retried until the UNIQUE constraint accepts it. null if
// every try collided (the route answers 503, never 500).
export function assignGuestName(db, random = randomGuestSuffix) {
  const id = randomBytes(16).toString('hex');
  const insert = db.prepare(
    'INSERT OR IGNORE INTO chat_guests (id, name, last_seen) VALUES (?, ?, ?)'
  );
  for (let attempt = 0; attempt < 50; attempt++) {
    const name = `${GUEST_PREFIX}${random()}`;
    if (insert.run(id, name, isoNow()).changes === 1) return { id, name };
  }
  return null;
}

// true while the guest still holds the name (it is released after 30 days unused).
export function touchGuest(db, guestId) {
  return (
    db.prepare('UPDATE chat_guests SET last_seen = ? WHERE id = ?').run(isoNow(), guestId).changes >
    0
  );
}

// --- reports -------------------------------------------------------------------------
// One report per reporter and message; reporting again changes nothing.
export function reportMessage(db, messageId, reporter) {
  db.prepare(
    'INSERT OR IGNORE INTO chat_reports (message_id, reporter, created_at) VALUES (?, ?, ?)'
  ).run(messageId, reporter, isoNow());
}

// --- sanctions -----------------------------------------------------------------------
// The sanction (mute or ban) that currently stops this viewer from writing, if any.
export function activeSanction(db, { user, guest }) {
  if (!user && !guest) return null;
  return db
    .prepare(
      `SELECT kind, until FROM chat_sanctions
       WHERE lifted_at IS NULL AND (until IS NULL OR until > ?)
         AND ${user ? 'user_id = ?' : 'guest_id = ?'}
       ORDER BY until IS NULL DESC, until DESC LIMIT 1`
    )
    .get(isoNow(), user ? user.id : guest.id);
}

// target: the message author, as stored on the message.
export function addSanction(db, { kind, message, minutes, moderator }) {
  const until = kind === 'mute' ? new Date(Date.now() + minutes * 60_000).toISOString() : null;
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO chat_sanctions (kind, user_id, guest_id, target, until, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      kind,
      message.authorUserId,
      message.authorGuest,
      message.author,
      until,
      moderator,
      isoNow()
    );
  return Number(lastInsertRowid);
}

// A moderator looked at the reports and kept the message: they stop counting.
export function markReportsReviewed(db, messageId) {
  return db
    .prepare('UPDATE chat_reports SET reviewed_at = ? WHERE message_id = ? AND reviewed_at IS NULL')
    .run(isoNow(), messageId).changes;
}

export function listActiveSanctions(db) {
  return db
    .prepare(
      `SELECT id, kind, target, until, created_by AS createdBy, created_at AS createdAt
       FROM chat_sanctions WHERE lifted_at IS NULL AND (until IS NULL OR until > ?)
       ORDER BY id DESC`
    )
    .all(isoNow());
}

export function liftSanction(db, id) {
  return (
    db
      .prepare('UPDATE chat_sanctions SET lifted_at = ? WHERE id = ? AND lifted_at IS NULL')
      .run(isoNow(), id).changes === 1
  );
}
