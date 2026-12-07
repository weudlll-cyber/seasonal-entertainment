// ============================================================
// File:        pins.js
// Path:        server/src/chat/pins.js
// Project:     Seasonal Entertainment
// Description: Pinned room messages (docs/CHAT.md, "Pinned messages"): organisers and admins
//              with 2FA, the room's moderators (moderationRoutes.js), pin and unpin a message;
//              everyone who may read the room lists its pins, the newest pin first. Several
//              pins per room, one per message. A hidden message cannot be pinned, and hiding
//              one unpins it (messages.js hideMessage). Pin and unpin are audited and pushed
//              live to the room's readers ("pinned" with the message, "unpinned" with its id).
//              A pinned message outlives the chat retention until it is unpinned (retention.js).
// ============================================================

import express from 'express';
import { recordAudit } from '../audit/auditLog.js';
import { allow } from '../http/access.js';
import { loadById } from '../http/loadById.js';
import { sendError } from '../http/errors.js';
import { withAuthorSteps } from './authorSteps.js';
import { withMentions } from './mentions.js';
import { findMessage, listPinned } from './messages.js';
import { roomLoader } from './roomLoader.js';
import { chatViewer, isModerator } from './viewer.js';

const now = () => new Date().toISOString();

// Pins as readers get them: each message with its author's steps and its mentions.
function readable(db, pins) {
  const messages = withAuthorSteps(
    db,
    withMentions(
      db,
      pins.map((p) => p.message)
    )
  );
  return pins.map((pin, i) => ({ ...pin, message: messages[i] }));
}

export function chatPinRoutes(db, hub) {
  const router = express.Router();
  const audit = (req, action) =>
    recordAudit(db, req.user, {
      action,
      targetType: 'chat_message',
      targetId: req.message.id,
      before: null,
      after: { author: req.message.author },
    });
  // Loaded after allow(), as in moderationRoutes.js: no probing which ids exist.
  const loadMessage = loadById((id) => findMessage(db, id), 'message', 'message');

  router.get('/rooms/:slug/pins', allow('public'), roomLoader(db), (req, res) => {
    const moderator = isModerator(chatViewer(req));
    res.json({ ok: true, pins: readable(db, listPinned(db, req.room, { moderator })) });
  });

  router.post('/messages/:id/pin', allow('organiser'), loadMessage, (req, res) => {
    if (req.message.hiddenAt) {
      return sendError(res, 409, 'hidden', 'A hidden message cannot be pinned.');
    }
    const pinnedAt = now();
    const added = db
      .prepare(
        `INSERT OR IGNORE INTO chat_pins (message_id, room_id, pinned_by, pinned_at)
         VALUES (?, ?, ?, ?)`
      )
      .run(req.message.id, req.message.roomId, req.user.id, pinnedAt).changes;
    if (added) {
      audit(req, 'chat.pin');
      // Internal ids stay on the server, as in routes.js; every reader gets the same copy.
      const { roomId, authorUserId, authorGuest, ...message } = findMessage(db, req.message.id);
      const [pin] = readable(db, [{ id: message.id, pinnedAt, message }]);
      hub.broadcast(roomId, { type: 'pinned', pin });
    }
    res.json({ ok: true });
  });

  // Always possible; unpinning a message that is not pinned changes nothing.
  router.post('/messages/:id/unpin', allow('organiser'), loadMessage, (req, res) => {
    const removed = db.prepare('DELETE FROM chat_pins WHERE message_id = ?').run(req.message.id);
    if (removed.changes) {
      audit(req, 'chat.unpin');
      hub.broadcast(req.message.roomId, { type: 'unpinned', id: req.message.id });
    }
    res.json({ ok: true });
  });

  return router;
}
