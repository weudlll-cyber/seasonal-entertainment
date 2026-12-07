// ============================================================
// File:        moderationRoutes.js
// Path:        server/src/chat/moderationRoutes.js
// Project:     Seasonal Entertainment
// Description: Chat moderation (organisers and admins, with 2FA): hide a message (gone for
//              everyone else at once), mute its author for a time, ban its author, list
//              reported messages and active sanctions, mark reports reviewed (the message
//              stays), lift a sanction; a hidden message is unpinned at once (pins.js has
//              pinning, with the same rights). Staff cannot be muted
//              or banned. Every action writes one audit entry. Also the admin room editor, with
//              the Discord steps that open a room (stepIds; docs/CHAT.md, "Rooms for Discord
//              steps"); a saved room re-checks the rooms of every open connection at once.
// ============================================================

import express from 'express';
import { roleAtLeast } from '@seasonal-entertainment/shared/accountRules.js';
import { ROOM_ACCESS } from '@seasonal-entertainment/shared/chatRules.js';
import { findUserById } from '../accounts/userStore.js';
import { recordAudit } from '../audit/auditLog.js';
import { findStep } from '../discord/stepStore.js';
import { allow } from '../http/access.js';
import { loadById } from '../http/loadById.js';
import { sendError } from '../http/errors.js';
import { required, validBody } from '../http/validate.js';
import { findMessage, hideMessage, listReported } from './messages.js';
import {
  addSanction,
  findRoom,
  liftSanction,
  listActiveSanctions,
  markReportsReviewed,
  listRooms,
  saveRoom,
} from './store.js';

const MUTE_MINUTES = [10, 60, 1440];

export function chatModerationRoutes(db, hub) {
  const router = express.Router();
  const audit = (req, action, targetType, targetId, before, after) =>
    recordAudit(db, req.user, { action, targetType, targetId, before, after });

  // Loaded after allow(): who may not use these routes cannot probe which ids exist.
  const loadMessage = loadById((id) => findMessage(db, id), 'message', 'message');

  router.post('/messages/:id/hide', allow('organiser'), loadMessage, (req, res) => {
    if (!req.message.hiddenAt) {
      const wasPinned = hideMessage(db, req.message.id, req.user.username);
      audit(
        req,
        'chat.hide',
        'chat_message',
        req.message.id,
        { author: req.message.author },
        { hidden: true }
      );
      hub.broadcast(req.message.roomId, { type: 'hidden', id: req.message.id });
      // Its pin went with it (pins.js): the pin bars drop it too.
      if (wasPinned) hub.broadcast(req.message.roomId, { type: 'unpinned', id: req.message.id });
      // A hidden message no longer counts as unread for anyone.
      hub.notifyReaders(findRoom(db, req.message.roomId), { type: 'activity' });
    }
    res.json({ ok: true });
  });

  // Mute (with minutes) or ban the author of a message. Organisers and admins are exempt.
  const sanction = (kind) => (req, res) => {
    const input = validBody(
      req,
      res,
      kind === 'mute'
        ? {
            minutes: (v) =>
              MUTE_MINUTES.includes(v)
                ? null
                : `Minutes must be one of ${MUTE_MINUTES.join(', ')}.`,
          }
        : {}
    );
    if (!input) return;
    const author = req.message.authorUserId && findUserById(db, req.message.authorUserId);
    if (author && roleAtLeast(author.role, 'organiser')) {
      return sendError(
        res,
        409,
        'staff_exempt',
        'Organisers and admins cannot be muted or banned.'
      );
    }
    const id = addSanction(db, {
      kind,
      message: req.message,
      minutes: input.minutes,
      moderator: req.user.username,
    });
    audit(req, `chat.${kind}`, 'chat_sanction', id, null, {
      target: req.message.author,
      minutes: input.minutes ?? null,
    });
    res.json({ ok: true });
  };
  router.post('/messages/:id/mute', allow('organiser'), loadMessage, sanction('mute'));
  router.post('/messages/:id/ban', allow('organiser'), loadMessage, sanction('ban'));

  // Reports looked at, message kept: off the list, and its preview shows to everyone again.
  router.post('/messages/:id/reviewed', allow('organiser'), loadMessage, (req, res) => {
    const reviewed = markReportsReviewed(db, req.message.id);
    if (reviewed === 0)
      return sendError(res, 404, 'not_found', 'No open reports for this message.');
    audit(req, 'chat.report_review', 'chat_message', req.message.id, { reports: reviewed }, null);
    const { preview } = findMessage(db, req.message.id);
    if (preview)
      hub.broadcast(req.message.roomId, { type: 'preview', id: req.message.id, preview });
    res.json({ ok: true });
  });

  router.get('/reports', allow('organiser'), (_req, res) => {
    res.json({ ok: true, messages: listReported(db) });
  });

  router.get('/sanctions', allow('organiser'), (_req, res) => {
    res.json({ ok: true, sanctions: listActiveSanctions(db) });
  });

  router.post('/sanctions/:sanctionId/lift', allow('organiser'), (req, res) => {
    const id = Number(req.params.sanctionId);
    if (!Number.isInteger(id) || !liftSanction(db, id)) {
      return sendError(res, 404, 'not_found', 'No such active sanction.');
    }
    audit(req, 'chat.lift', 'chat_sanction', id, null, { lifted: true });
    res.json({ ok: true });
  });

  return router;
}

// /api/admin/chat/rooms (admins only): list, add and edit rooms, including guest-writable.
const ROOM_FIELDS = {
  slug: (v) =>
    typeof v === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v) && v.length <= 40
      ? null
      : 'Slug must be lowercase letters and digits joined by "-".',
  name: required('Name', 40),
  readAccess: (v) =>
    ROOM_ACCESS.includes(v) ? null : `Read access must be one of: ${ROOM_ACCESS.join(', ')}.`,
  writeAccess: (v) =>
    ROOM_ACCESS.includes(v) ? null : `Write access must be one of: ${ROOM_ACCESS.join(', ')}.`,
  // Optional; a room is not guest-writable unless this says so.
  guestWritable: (v) =>
    v === undefined || typeof v === 'boolean' ? null : 'Guests may write must be true or false.',
  // Optional: the Discord steps that open the room (docs/CHAT.md, "Rooms for Discord steps"),
  // ids of steps, at most one per ladder (checked in save); [] removes the rule, absent keeps it.
  stepIds: (v) =>
    v === undefined || (Array.isArray(v) && v.length <= 3 && v.every(Number.isInteger))
      ? null
      : 'Steps must be a list of at most three step ids.',
};

// The steps a rule names must exist, one per ladder at most: an error message, or null.
function stepRuleProblem(db, stepIds) {
  const steps = stepIds.map((id) => findStep(db, id));
  if (steps.some((s) => !s)) return 'No such step.';
  const ladders = steps.map((s) => s.ladder);
  return new Set(ladders).size === ladders.length ? null : 'At most one step per ladder.';
}

// hub: a saved room (its access or step rule) re-checks every open socket's rooms at once.
export function adminChatRoomRoutes(db, hub) {
  const router = express.Router();
  const audit = (req, action, id, before, after) =>
    recordAudit(db, req.user, { action, targetType: 'chat_room', targetId: id, before, after });
  const save = (req, res, id) => {
    const input = validBody(req, res, ROOM_FIELDS);
    if (!input) return;
    input.guestWritable = input.guestWritable === true;
    const ruleProblem = input.stepIds && stepRuleProblem(db, input.stepIds);
    if (ruleProblem) return sendError(res, 400, 'invalid_input', ruleProblem);
    // A room for steps is for accounts only: guests have no steps.
    if (input.stepIds?.length && input.guestWritable) {
      return sendError(
        res,
        400,
        'invalid_input',
        'Guests cannot write in a room for Discord steps.'
      );
    }
    // Guests can only write where everyone may read and write.
    if (
      input.guestWritable &&
      (input.readAccess !== 'everyone' || input.writeAccess !== 'everyone')
    ) {
      return sendError(
        res,
        400,
        'invalid_input',
        'Guests may write only in a room everyone may read and write.'
      );
    }
    try {
      const before = id === undefined ? null : findRoom(db, id);
      const room = saveRoom(db, input, id);
      audit(req, id === undefined ? 'chat.room_create' : 'chat.room_edit', room.id, before, input);
      hub.recheckAllRooms();
      res.status(id === undefined ? 201 : 200).json({ ok: true, room });
    } catch (err) {
      if (err.code !== 'SQLITE_CONSTRAINT_UNIQUE') throw err;
      sendError(res, 409, 'slug_taken', 'Another room has this slug.');
    }
  };

  router.get('/', allow('admin'), (_req, res) => res.json({ ok: true, rooms: listRooms(db) }));
  router.post('/', allow('admin'), (req, res) => save(req, res));
  router.put(
    '/:id',
    allow('admin'),
    loadById((id) => findRoom(db, id), 'room', 'room'),
    (req, res) => save(req, res, req.room.id)
  );
  return router;
}
