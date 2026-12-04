// ============================================================
// File:        messages.js
// Path:        server/src/chat/messages.js
// Project:     Seasonal Entertainment
// Description: Data access for chat messages: text, sticker or GIF (a library item by id),
//              or an uploaded file, visible or hidden, with an optional link preview; the
//              site's own messages (isSystem, sender "Seasonal Entertainment"); and the
//              reported-messages
//              list. A sticker/GIF whose item or pack is now inactive or deleted comes back with
//              media: null ("media removed"). A message with reports nobody has reviewed yet
//              shows its preview to moderators only.
// ============================================================

import { mediaUrl } from '../media/files.js';
import { attachUpload } from '../uploads/store.js';
import { fileView } from '../uploads/view.js';

const now = () => new Date().toISOString();

// authorId: the author's account id (null for guests), for the name menu (favourites).
// authorRole: 'admin' or 'organiser' when the author's account has that role now (the staff
// badge, docs/CHAT.md), from the accounts table, never from what a client sent; else null.
const MESSAGE_COLUMNS = `m.id, r.slug AS room, m.author_name AS author,
  m.author_user_id AS authorId, (m.author_guest IS NOT NULL) AS isGuest,
  CASE WHEN a.role IN ('admin', 'organiser') THEN a.role END AS authorRole,
  m.author_system AS isSystem, m.kind, m.body, m.poll_id AS pollId, m.created_at AS createdAt,
  m.hidden_at AS hiddenAt, m.hidden_by AS hiddenBy,
  i.file AS mediaFile, i.alt AS mediaAlt, i.credit AS mediaCredit, i.width AS mediaWidth,
  i.height AS mediaHeight,
  lp.url AS previewUrl, lp.title AS previewTitle, lp.description AS previewDescription,
  lp.site_name AS previewSite, lp.image_file AS previewImage, lp.image_width AS previewWidth,
  lp.image_height AS previewHeight,
  u.id AS uploadId, u.kind AS uploadKind, u.name AS uploadName, u.bytes AS uploadBytes,
  u.file AS uploadFile, u.width AS uploadWidth, u.height AS uploadHeight,
  u.duration_s AS uploadSeconds,
  EXISTS (SELECT 1 FROM chat_reports c WHERE c.message_id = m.id AND c.reviewed_at IS NULL)
    AS reported`;
// Only an item that is active and in an active pack still shows.
const MESSAGE_FROM = `chat_messages m JOIN chat_rooms r ON r.id = m.room_id
  LEFT JOIN users a ON a.id = m.author_user_id
  LEFT JOIN media_items i ON i.id = m.media_item_id AND i.active = 1
    AND EXISTS (SELECT 1 FROM media_packs p WHERE p.id = i.pack_id AND p.active = 1)
  LEFT JOIN link_previews lp ON lp.id = m.preview_id AND lp.ok = 1
  LEFT JOIN chat_uploads u ON u.message_id = m.id`;

function mediaOf(row) {
  if (row.kind === 'text' || !row.mediaFile) return null;
  const { mediaAlt: alt, mediaCredit: credit, mediaWidth: width, mediaHeight: height } = row;
  return { url: mediaUrl(row.mediaFile), alt, credit, width, height };
}

function previewOf(row) {
  if (!row.previewUrl) return null;
  const image = row.previewImage
    ? { url: mediaUrl(row.previewImage), width: row.previewWidth, height: row.previewHeight }
    : null;
  return {
    url: row.previewUrl,
    title: row.previewTitle,
    description: row.previewDescription,
    siteName: row.previewSite,
    image,
  };
}

// The message's uploaded file: null without one, { removed: true } after moderation.
function fileOf(row) {
  if (!row.uploadId) return null;
  return fileView({
    id: row.uploadId,
    kind: row.uploadKind,
    name: row.uploadName,
    bytes: row.uploadBytes,
    file: row.uploadFile,
    width: row.uploadWidth,
    height: row.uploadHeight,
    seconds: row.uploadSeconds,
  });
}

// moderator: sees previews of reported messages (marked previewHeld); others do not.
function toMessage(row, moderator) {
  if (!row) return row;
  const message = {};
  for (const [key, value] of Object.entries(row)) {
    if (!/^(media|preview|upload)[A-Z]/.test(key) && key !== 'reported') message[key] = value;
  }
  const preview = previewOf(row);
  const held = preview !== null && row.reported === 1;
  return {
    ...message,
    isGuest: row.isGuest === 1,
    isSystem: row.isSystem === 1,
    media: mediaOf(row),
    file: fileOf(row),
    preview: held && !moderator ? null : preview,
    ...(moderator && held && { previewHeld: true }),
  };
}

// input: { kind: 'text' | 'sticker' | 'gif', body (may be empty with an attachment), itemId,
// uploadId, pollId (a poll's card in the room, polls/routes.js) }. The upload is attached in
// the same write: if it was taken meanwhile, nothing is stored and this throws.
export function addMessage(
  db,
  room,
  { user, guest },
  { kind, body = '', itemId = null, uploadId = null, pollId = null }
) {
  return db.transaction(() => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO chat_messages (room_id, author_user_id, author_guest, author_name, kind, body,
           media_item_id, created_at, poll_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        room.id,
        user?.id ?? null,
        guest?.id ?? null,
        user?.username ?? guest.name,
        kind,
        body,
        itemId,
        now(),
        pollId
      );
    const id = Number(lastInsertRowid);
    if (uploadId !== null && !attachUpload(db, uploadId, user.id, id)) {
      throw new Error('the upload is no longer available');
    }
    return findMessage(db, id);
  })();
}

// The name the site's own messages carry (no username can have a space, so no account can
// take it).
export const SYSTEM_SENDER = 'Seasonal Entertainment';

// A text message from the site itself (the weekly recap): no account and no guest behind it,
// so nobody can log in as its sender; marked author_system.
export function addSystemMessage(db, room, body) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO chat_messages (room_id, author_name, author_system, kind, body, created_at)
       VALUES (?, ?, 1, 'text', ?, ?)`
    )
    .run(room.id, SYSTEM_SENDER, body, now());
  return findMessage(db, Number(lastInsertRowid));
}

// As every reader sees it, plus the internal ids the server needs.
export function findMessage(db, id) {
  return toMessage(
    db
      .prepare(
        `SELECT ${MESSAGE_COLUMNS}, m.room_id AS roomId, m.author_user_id AS authorUserId,
                m.author_guest AS authorGuest
         FROM ${MESSAGE_FROM} WHERE m.id = ?`
      )
      .get(id),
    false
  );
}

// The room's newest `limit` messages, oldest first. afterId: only messages newer than that id,
// the oldest of them first — a reader catching up after its live connection (re)subscribed.
// Moderators also get hidden messages and the previews held back from reported ones.
export function listMessages(db, room, { moderator = false, limit = 100, afterId } = {}) {
  const visible = 'm.room_id = ? AND (? OR m.hidden_at IS NULL)';
  const params = [room.id, moderator ? 1 : 0];
  const sql =
    afterId === undefined
      ? `SELECT * FROM (SELECT ${MESSAGE_COLUMNS} FROM ${MESSAGE_FROM}
           WHERE ${visible} ORDER BY m.id DESC LIMIT ?) ORDER BY id`
      : `SELECT ${MESSAGE_COLUMNS} FROM ${MESSAGE_FROM}
           WHERE ${visible} AND m.id > ? ORDER BY m.id LIMIT ?`;
  if (afterId !== undefined) params.push(afterId);
  return db
    .prepare(sql)
    .all(...params, limit)
    .map((row) => toMessage(row, moderator));
}

export function hideMessage(db, id, moderator) {
  db.prepare('UPDATE chat_messages SET hidden_at = ?, hidden_by = ? WHERE id = ?').run(
    now(),
    moderator,
    id
  );
}

// Visible messages with reports nobody has reviewed yet (for moderators).
export function listReported(db) {
  return db
    .prepare(
      `SELECT ${MESSAGE_COLUMNS}, COUNT(c.id) AS reports
       FROM ${MESSAGE_FROM} JOIN chat_reports c ON c.message_id = m.id AND c.reviewed_at IS NULL
       WHERE m.hidden_at IS NULL GROUP BY m.id ORDER BY MAX(c.id) DESC`
    )
    .all()
    .map((row) => toMessage(row, true));
}
