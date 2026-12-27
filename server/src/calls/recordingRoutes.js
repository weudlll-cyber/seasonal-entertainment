// ============================================================
// File:        recordingRoutes.js
// Path:        server/src/calls/recordingRoutes.js
// Project:     Seasonal Entertainment
// Description: Call recording (docs/CALLS.md, "Recording", decided 2026-10-22), on only when
//              recording is configured (config.calls.recording); starting one also needs the
//              "Recording allowed" setting (stopping and deleting never do). Organisers and
//              admins start and stop the recording of a live call (one at a time; audited); the
//              room's metadata then says a recording runs (roomState.js), which every client
//              shows: "starting" until the egress reports it active, then "active"
//              (recordingStart.js watches it; a start that does not come is dropped). Stopping is
//              allowed while it starts. Ending the call stops it (endCall.js). The recordings of a call are listed, and played
//              (with range requests, so a player can seek), for the same audience as the call
//              itself; organisers and admins delete one (file and row, and its preview image's
//              files through mountChat's chat.images, recordingPreview.js). A start the recording
//              service does not answer (timeout, unavailable) is 503 recording_unavailable, not a
//              server error. Nothing is deleted
//              automatically. The archive lists every finished recording with its call and
//              chapters (GET /api/calls/recordings), and one of them for its share page
//              (GET /api/calls/recordings/:rid, recordingShare.js); the chapter routes are
//              chapterRoutes.js, the preview image's recordingPreviewRoutes.js.
// ============================================================

import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import { allow } from '../http/access.js';
import { sendError } from '../http/errors.js';
import { queryId } from '../http/validate.js';
import { getSetting } from '../settings/store.js';
import { recordingSteps } from './middleware.js';
import {
  activeRecording,
  deleteRecordingRow,
  findListedRecording,
  listAllRecordings,
  listRecordings,
} from './recordings.js';
import { previewFiles } from './recordingPreview.js';
import { publishRoomState } from './roomState.js';
import { isTeam } from './team.js';
import { startCallRecording, stopCallRecording } from './recordingStart.js';
import { serviceDidNotAnswer } from './service.js';

export function callRecordingRoutes(db, config, service, chat) {
  const router = express.Router();
  const { steps, recording, enabled, audit, manage, loadRecording } = recordingSteps(
    db,
    config,
    service
  );
  // The egress writes into it: it must exist before the first recording.
  if (recording) mkdirSync(recording.dir, { recursive: true });

  // The archive (/calls/recordings): every finished recording, with its call; the same
  // audience as the calls (everyone). canManage: the chapters can be edited.
  router.get('/recordings', allow('public'), steps.configured, (req, res) => {
    const list = recording ? listAllRecordings(db, recording.dir, { team: isTeam(req) }) : [];
    res.json({ ok: true, canManage: isTeam(req), recordings: list });
  });

  // One finished recording with its call (the share page, /recordings/:id; recordingShare.js).
  // One of a team-only call is "no such recording" for everyone outside the team (team.js).
  router.get('/recordings/:rid', allow('public'), steps.configured, (req, res) => {
    const found =
      recording &&
      findListedRecording(db, queryId(req.params.rid) ?? 0, recording.dir, {
        team: isTeam(req),
      });
    if (!found) return sendError(res, 404, 'not_found', 'No such recording.');
    res.json({ ok: true, canManage: isTeam(req), recording: found });
  });

  router.post('/:id/recording/start', ...manage, steps.live, async (req, res) => {
    if (!getSetting(db, 'calls.recording')) {
      return sendError(
        res,
        403,
        'recording_not_allowed',
        'Recording is switched off at the moment.'
      );
    }
    if (activeRecording(db, req.call.id)) {
      return sendError(res, 409, 'recording_running', 'This call is being recorded already.');
    }
    try {
      // Starting until the egress reports it active (recordingStart.js).
      await startCallRecording(db, service, req.call, req.user.username);
    } catch (error) {
      // An egress that declines the job (no free CPU, docs/CALLS.md, "Recording") or is down
      // never answers: tell the organiser, keep the log short; nothing was stored yet.
      if (!serviceDidNotAnswer(error)) throw error;
      console.error(`[calls] recording of call ${req.call.id} not started: ${error.message}`);
      return sendError(
        res,
        503,
        'recording_unavailable',
        'The recording service did not answer. Try again in a minute.'
      );
    }
    audit(req, 'call.recording_start', req.call);
    res.json({ ok: true });
  });

  router.post('/:id/recording/stop', ...manage, async (req, res) => {
    if (!(await stopCallRecording(db, service, req.call))) {
      return sendError(res, 409, 'not_recording', 'This call is not being recorded.');
    }
    await publishRoomState(db, service, req.call);
    audit(req, 'call.recording_stop', req.call);
    res.json({ ok: true });
  });

  // The same audience as the call itself (calls are shown to everyone).
  router.get('/:id/recordings', allow('public'), steps.configured, steps.loadCall, (req, res) => {
    const list = recording ? listRecordings(db, req.call.id, recording.dir) : [];
    res.json({ ok: true, recordings: list });
  });

  router.get(
    '/:id/recordings/:rid/video',
    allow('public'),
    steps.configured,
    enabled,
    steps.loadCall,
    loadRecording,
    (req, res) => {
      res.set('Cache-Control', 'private, no-store');
      res.type('video/mp4');
      // sendFile answers range requests: a player can seek without loading the whole file.
      res.sendFile(path.join(recording.dir, req.recording.file), (err) => {
        if (err && !res.headersSent) sendError(res, 404, 'not_found', 'The file is missing.');
      });
    }
  );

  router.delete('/:id/recordings/:rid', ...manage, loadRecording, (req, res) => {
    rmSync(path.join(recording.dir, req.recording.file), { force: true });
    deleteRecordingRow(db, req.recording.id);
    // Its chosen preview image goes with it (the row named its files), through the chat
    // area's own removal: the media files are the chat's (chatBoundary.test.js).
    chat.images.removeAll(previewFiles(req.recording));
    audit(req, 'call.recording_delete', req.call);
    res.json({ ok: true });
  });

  return router;
}
