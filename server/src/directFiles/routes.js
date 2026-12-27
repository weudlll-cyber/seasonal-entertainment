// ============================================================
// File:        routes.js
// Path:        server/src/directFiles/routes.js
// Project:     Seasonal Entertainment
// Description: Files in direct messages (docs/CHAT.md, "Files in direct messages"). The sender's
//              browser encrypts the file (shared/crypto.js, encryptFile) and uploads only the
//              ciphertext: POST /api/chat/direct/:id/files (raw body), while the "Files in direct
//              messages" setting is on (a voice message, "?voice=1&seconds=N": while "Voice
//              messages in direct messages" is on). The room uploads' limits (site settings,
//              settings/derived.js) apply: per-file size (plus the encryption's few bytes), the
//              daily quota counted together with room uploads, the upload rate limit. The server
//              cannot see the content, so it makes no thumbnails and checks no types. GET
//              /api/chat/direct/files/:fileId serves the ciphertext to the two members of the
//              conversation only (a pending one to its uploader); everyone else gets 404. Reports:
//              the reporter's browser decrypts a shared message's file and uploads that copy (POST
//              .../:id/reports/:reportId/files/:messageId; once per reporter and message, no
//              larger than the stored file); moderators download it (GET
//              /api/chat/direct-reports/:id/files/:messageId, audited, a download only).
// ============================================================

import path from 'node:path';
import express from 'express';
import { MIN_ENCRYPTED_BYTES, encryptedSize } from '@seasonal-entertainment/shared/cryptoFormat.js';
import { MIB } from '@seasonal-entertainment/shared/sizes.js';
import { DAY_MS } from '@seasonal-entertainment/shared/time.js';
import { recordAudit } from '../audit/auditLog.js';
import { partnerHandlers } from '../chat/directPartner.js';
import { allow } from '../http/access.js';
import { rawBody } from '../http/bodies.js';
import { sendError } from '../http/errors.js';
import { makeLimiter } from '../http/rateLimit.js';
import { saveMediaFile } from '../media/files.js';
import { uploadLimits } from '../settings/derived.js';
import { getSetting } from '../settings/store.js';
import { bytesUploadedSince } from '../uploads/store.js';
import { voiceClaim } from '../uploads/voiceClaim.js';
import {
  DIRECT_FOLDER,
  REPORT_FOLDER,
  createDirectFile,
  createReportFile,
  directBytesSince,
  fileOfMessage,
  findDirectFile,
  findReportFile,
  isSharedCopy,
  mayFetchDirectFile,
  reporterSharedFile,
} from './store.js';

// A file sent as a download that no browser renders: the site never shows these itself.
function sendDownload(res, config, file, name) {
  res.set('Cache-Control', 'private, no-store');
  res.set('Content-Security-Policy', "default-src 'none'; sandbox");
  res.attachment(name);
  res.type('application/octet-stream');
  res.sendFile(path.join(config.mediaDir, file));
}

// { member: router for /api/chat/direct, moderator: router for /api/chat/direct-reports }.
export function directFileRoutes(db, config) {
  const member = express.Router();
  const moderator = express.Router();
  const perMember = makeLimiter(config.rateLimits.chatUpload, {
    keyGenerator: (req) => `user:${req.user.id}`,
  });
  // Built per request: the size limit is a setting (limitOf reads it at the request).
  const raw = (limitOf) => (req, res, next) => rawBody(limitOf())(req, res, next);
  const maxBytes = () => uploadLimits(db).maxBytes;
  // A voice message has its own switch (decided 2026-12-02). The server sees only ciphertext,
  // so "?voice=1&seconds=N" is the sender's word: the switch and the length setting hold for
  // whoever says it, and the file limits hold for every file (voiceClaim.js).
  const filesOn = (req, res, next) => {
    if (req.query.voice === '1') {
      return getSetting(db, 'chat.voiceDirect')
        ? next()
        : sendError(res, 403, 'voice_off', 'Voice messages are switched off at the moment.');
    }
    return getSetting(db, 'chat.directFiles')
      ? next()
      : sendError(
          res,
          403,
          'files_off',
          'Files in direct messages are switched off at the moment.'
        );
  };
  const fileId = (req) => Number.parseInt(req.params.fileId, 10);

  // One daily quota for room and direct uploads.
  const overQuota = (userId, adding) => {
    const since = new Date(Date.now() - DAY_MS).toISOString();
    return (
      bytesUploadedSince(db, userId, since) + directBytesSince(db, userId, since) + adding >
      uploadLimits(db).dailyBytes
    );
  };

  member.post(
    '/:id/files',
    allow('member'),
    filesOn,
    ...partnerHandlers(db),
    perMember,
    raw(() => encryptedSize(maxBytes())),
    (req, res) => {
      if (
        typeof req.body === 'string' ||
        Array.isArray(req.body) ||
        !Buffer.isBuffer(req.body) ||
        req.body.length < MIN_ENCRYPTED_BYTES
      ) {
        return sendError(res, 400, 'invalid_file', 'This is not an encrypted file.');
      }
      const voice = voiceClaim(db, req.query);
      if (voice?.error) {
        return sendError(res, voice.error.status, voice.error.code, voice.error.message);
      }
      if (overQuota(req.user.id, req.body.length)) {
        const mb = Math.round(uploadLimits(db).dailyBytes / MIB);
        return sendError(res, 429, 'upload_quota', `Upload limit reached: ${mb} MB per 24 hours.`);
      }
      const file = saveMediaFile(config, req.body, 'bin', DIRECT_FOLDER);
      const id = createDirectFile(db, {
        uploaderId: req.user.id,
        partnerId: req.partner.id,
        file,
        bytes: req.body.length,
      });
      res.status(201).json({ ok: true, file: { id } });
    }
  );

  // Not one of the two members, or no such file: the same plain 404.
  member.get('/files/:fileId', allow('member'), (req, res) => {
    const file = findDirectFile(db, fileId(req));
    if (!mayFetchDirectFile(file, req.user.id)) {
      return sendError(res, 404, 'not_found', 'No such file.');
    }
    sendDownload(res, config, file.file, 'encrypted.bin');
  });

  // The reporter's decrypted copy of a shared message's file: once per reporter and message,
  // whatever the report, and never larger than the stored file (decrypted is a little smaller).
  // Not counted against the daily upload quota (decided 2026-10-23): a copy of a file already
  // counted when its sender uploaded it, so a full quota never blocks a report. The two limits
  // keep it from being a way around that quota (security check 2026-11-04): before, every new
  // report allowed another upload of any size.
  member.post(
    '/:id/reports/:reportId/files/:messageId',
    allow('member'),
    ...partnerHandlers(db),
    perMember,
    raw(maxBytes),
    (req, res) => {
      const reportId = Number.parseInt(req.params.reportId, 10);
      const messageId = Number.parseInt(req.params.messageId, 10);
      const shared = isSharedCopy(db, {
        reportId,
        reporterId: req.user.id,
        partnerId: req.partner.id,
        messageId,
      });
      const name = String(req.query.name ?? '').slice(0, config.uploads.nameMax);
      const original = shared && fileOfMessage(db, messageId);
      if (
        !original ||
        !name ||
        typeof req.body === 'string' ||
        Array.isArray(req.body) ||
        !Buffer.isBuffer(req.body)
      ) {
        return sendError(res, 404, 'not_found', 'No such shared message with a file.');
      }
      if (reporterSharedFile(db, req.user.id, messageId)) {
        return sendError(res, 409, 'already_shared', 'This file was shared already.');
      }
      if (req.body.length > original.bytes) {
        return sendError(res, 413, 'too_large', 'This is larger than the file that was sent.');
      }
      const file = saveMediaFile(config, req.body, 'bin', REPORT_FOLDER);
      createReportFile(db, { reportId, messageId, name, file, bytes: req.body.length });
      res.status(201).json({ ok: true });
    }
  );

  // Every download of a shared file is audited, as every view of shared copies is.
  moderator.get('/:id/files/:messageId', allow('organiser'), (req, res) => {
    const reportId = Number.parseInt(req.params.id, 10);
    const found = findReportFile(db, reportId, Number.parseInt(req.params.messageId, 10));
    if (!found) return sendError(res, 404, 'not_found', 'No such file.');
    recordAudit(db, req.user, {
      action: 'chat.direct_report_file_view',
      targetType: 'direct_report',
      targetId: reportId,
      before: null,
      after: { file: found.name },
    });
    sendDownload(res, config, found.file, found.name);
  });

  return { member, moderator };
}
