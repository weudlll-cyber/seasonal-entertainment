// ============================================================
// File:        schema.js
// Path:        server/src/chat/schema.js
// Project:     Seasonal Entertainment
// Description: Chat tables: rooms (who may read/write; guests write only where guest_writable
//              is set; an unlisted room — a call's chat — shows only where a panel names it;
//              a closed room is read-only for everyone), messages (author is an account, a
//              guest or the site itself, author_system; hidden by moderators),
//              reports, sanctions (mute with an end, ban without) and guest names (unique while
//              held; released by the retention job). A message is text, or a sticker / GIF
//              from the media library (media/schema.js), optionally with a link preview
//              (previews/schema.js); a report counts until a moderator marks it reviewed.
//              Members' favourite rooms and favourite members (gone with the account).
//              Direct messages between members: only ciphertext, nonce and who/which keys
//              (end-to-end encrypted, docs/CHAT.md). How far each member has read, per room
//              and per direct conversation (chat_reads: the unread counters), and the rooms a
//              member muted (left out of the room total). @mentions per room message and
//              mentioned member.
//              Pinned room messages (chat_pins: one per message, kept past the retention while
//              pinned; gone with their message, so with its account or room).
//              Reports of a private conversation: the reason, and only when the reporter chose
//              to share them, copies of the selected messages as the reporter provided them.
//              migrateChat() brings older databases up, the race room's new slug included.
// ============================================================

import { addMissingColumns } from '../db/addColumns.js';

export const CHAT_SCHEMA = `
CREATE TABLE IF NOT EXISTS chat_rooms (
  id           INTEGER PRIMARY KEY,
  slug         TEXT    NOT NULL UNIQUE,
  name         TEXT    NOT NULL,
  read_access  TEXT    NOT NULL CHECK (read_access IN ('everyone', 'members', 'organisers')),
  write_access TEXT    NOT NULL CHECK (write_access IN ('everyone', 'members', 'organisers')),
  guest_writable INTEGER NOT NULL DEFAULT 0 CHECK (guest_writable IN (0, 1)),
  position     INTEGER NOT NULL DEFAULT 0,
  listed       INTEGER NOT NULL DEFAULT 1 CHECK (listed IN (0, 1)),
  closed       INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0, 1))
);
CREATE TABLE IF NOT EXISTS chat_guests (
  id        TEXT PRIMARY KEY,
  name      TEXT NOT NULL UNIQUE,
  last_seen TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS chat_messages (
  id             INTEGER PRIMARY KEY,
  room_id        INTEGER NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  author_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  author_guest   TEXT,
  author_name    TEXT    NOT NULL,
  -- 1: the site itself wrote it (the weekly recap, recap/); no account or guest behind it.
  author_system  INTEGER NOT NULL DEFAULT 0 CHECK (author_system IN (0, 1)),
  kind           TEXT    NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'sticker', 'gif')),
  body           TEXT    NOT NULL,
  media_item_id  INTEGER REFERENCES media_items(id) ON DELETE SET NULL,
  preview_id     INTEGER REFERENCES link_previews(id) ON DELETE SET NULL,
  created_at     TEXT    NOT NULL,
  hidden_at      TEXT,
  hidden_by      TEXT
);
CREATE INDEX IF NOT EXISTS chat_messages_by_room ON chat_messages (room_id, id);
CREATE INDEX IF NOT EXISTS chat_messages_by_age ON chat_messages (created_at);
CREATE TABLE IF NOT EXISTS chat_reports (
  id         INTEGER PRIMARY KEY,
  message_id INTEGER NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
  reporter   TEXT    NOT NULL,
  created_at TEXT    NOT NULL,
  reviewed_at TEXT,
  UNIQUE (message_id, reporter)
);
CREATE TABLE IF NOT EXISTS chat_sanctions (
  id         INTEGER PRIMARY KEY,
  kind       TEXT    NOT NULL CHECK (kind IN ('mute', 'ban')),
  user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
  guest_id   TEXT,
  target     TEXT    NOT NULL,
  until      TEXT,
  created_by TEXT    NOT NULL,
  created_at TEXT    NOT NULL,
  lifted_at  TEXT
);
CREATE TABLE IF NOT EXISTS chat_favourite_rooms (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  room_id    INTEGER NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  created_at TEXT    NOT NULL,
  PRIMARY KEY (user_id, room_id)
);
CREATE TABLE IF NOT EXISTS chat_favourite_users (
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  favourite_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   TEXT    NOT NULL,
  PRIMARY KEY (user_id, favourite_id),
  CHECK (user_id <> favourite_id)
);
CREATE TABLE IF NOT EXISTS direct_messages (
  id               INTEGER PRIMARY KEY,
  sender_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_key_id    INTEGER NOT NULL REFERENCES user_keys(id) ON DELETE CASCADE,
  recipient_key_id INTEGER NOT NULL REFERENCES user_keys(id) ON DELETE CASCADE,
  nonce            TEXT    NOT NULL,
  ciphertext       TEXT    NOT NULL,
  created_at       TEXT    NOT NULL,
  CHECK (sender_id <> recipient_id)
);
CREATE INDEX IF NOT EXISTS direct_by_sender ON direct_messages (sender_id, recipient_id, id);
CREATE INDEX IF NOT EXISTS direct_by_recipient ON direct_messages (recipient_id, sender_id, id);
CREATE INDEX IF NOT EXISTS direct_by_age ON direct_messages (created_at);
CREATE TABLE IF NOT EXISTS chat_mentions (
  message_id INTEGER NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (message_id, user_id)
);
-- A pinned room message (moderationRoutes' rights; pins.js). pinned_by: the moderator's account,
-- cleared when it is deleted. The room is stored too, so a room's pins are one index read.
CREATE TABLE IF NOT EXISTS chat_pins (
  message_id INTEGER PRIMARY KEY REFERENCES chat_messages(id) ON DELETE CASCADE,
  room_id    INTEGER NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  pinned_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  pinned_at  TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS chat_pins_by_room ON chat_pins (room_id, pinned_at);
CREATE TABLE IF NOT EXISTS chat_room_mutes (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  room_id    INTEGER NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  created_at TEXT    NOT NULL,
  PRIMARY KEY (user_id, room_id)
);
CREATE TABLE IF NOT EXISTS chat_reads (
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope        TEXT    NOT NULL CHECK (scope IN ('room', 'direct')),
  target_id    INTEGER NOT NULL,
  last_read_id INTEGER NOT NULL,
  PRIMARY KEY (user_id, scope, target_id)
);
CREATE TABLE IF NOT EXISTS direct_reports (
  id                  INTEGER PRIMARY KEY,
  reporter_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  partner_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reported_message_id INTEGER NOT NULL,
  reason              TEXT    NOT NULL,
  created_at          TEXT    NOT NULL,
  reviewed_at         TEXT,
  reviewed_by         TEXT
);
CREATE TABLE IF NOT EXISTS direct_report_copies (
  id            INTEGER PRIMARY KEY,
  report_id     INTEGER NOT NULL REFERENCES direct_reports(id) ON DELETE CASCADE,
  message_id    INTEGER NOT NULL,
  author_name   TEXT    NOT NULL,
  text          TEXT    NOT NULL,
  media_item_id INTEGER,
  sent_at       TEXT    NOT NULL
);
`;

// Columns added after a table was first created; CREATE IF NOT EXISTS skips them.
const ADDED_COLUMNS = [
  ['chat_rooms', 'listed', 'INTEGER NOT NULL DEFAULT 1 CHECK (listed IN (0, 1))'],
  ['chat_rooms', 'closed', 'INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0, 1))'],
  [
    'chat_rooms',
    'guest_writable',
    'INTEGER NOT NULL DEFAULT 0 CHECK (guest_writable IN (0, 1))',
    // Rooms everyone could write in until then (General) stay guest-writable.
    `UPDATE chat_rooms SET guest_writable = 1
     WHERE read_access = 'everyone' AND write_access = 'everyone'`,
  ],
  [
    'chat_messages',
    'kind',
    "TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'sticker', 'gif'))",
  ],
  ['chat_messages', 'media_item_id', 'INTEGER REFERENCES media_items(id) ON DELETE SET NULL'],
  ['chat_messages', 'preview_id', 'INTEGER REFERENCES link_previews(id) ON DELETE SET NULL'],
  ['chat_reports', 'reviewed_at', 'TEXT'],
  ['chat_messages', 'author_system', 'INTEGER NOT NULL DEFAULT 0 CHECK (author_system IN (0, 1))'],
];

export function migrateChat(db) {
  addMissingColumns(db, ADDED_COLUMNS);
  // Replaced by chat_reads (2026-10-18) before it was ever released; never held real data.
  db.exec('DROP TABLE IF EXISTS direct_reads');
  // The seeded "Seasonal Race" room became the race game's room, whose slug is the game's
  // (decided 2026-11-11). Only the slug changes: messages, rules and everything else hang on
  // the room's id. Once: afterwards no room has the old slug, and a "race" room already there
  // is never touched.
  db.exec(`UPDATE chat_rooms SET slug = 'race'
           WHERE slug = 'seasonal-race' AND NOT EXISTS (SELECT 1 FROM chat_rooms WHERE slug = 'race')`);
}
