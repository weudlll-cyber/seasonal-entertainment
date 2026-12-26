// ============================================================
// File:        middleware.js
// Path:        server/src/calls/middleware.js
// Project:     Seasonal Entertainment
// Description: Route steps shared by the call routes, each placed after allow(...): calls
//              configured at all, load the call (:id; a team-only call is "no such call" for
//              anyone outside the team, team.js), the call is live, load a participant
//              (:identity) or the asking member's own participant row, and the per-account
//              rate limits for call actions (perUser) and for the organisers' management
//              (perManager). recordingSteps wraps them for the recording routes
//              (recordingRoutes.js, chapterRoutes.js, recordingPreviewRoutes.js).
// ============================================================

import { recordAudit } from '../audit/auditLog.js';
import { allow } from '../http/access.js';
import { sendError } from '../http/errors.js';
import { loadById } from '../http/loadById.js';
import { makeLimiter } from '../http/rateLimit.js';
import { findParticipant, findParticipantOfUser } from './participants.js';
import { findRecording } from './recordings.js';
import { findCall } from './store.js';
import { canSeeCall } from './team.js';

export function callSteps(db, config, service) {
  // Every call route loads its call here, so the team-only rule (team.js) holds for all of
  // them: the answer is the one for a call that does not exist.
  const find = loadById((id) => findCall(db, id), 'call', 'call');
  return {
    configured: (_req, res, next) =>
      service ? next() : sendError(res, 503, 'calls_not_configured', 'Calls are not set up.'),
    loadCall: (req, res, next) =>
      find(req, res, () =>
        canSeeCall(req, req.call) ? next() : sendError(res, 404, 'not_found', 'No such call.')
      ),
    live: (req, res, next) => {
      if (req.call.status === 'live') return next();
      return req.call.status === 'ended'
        ? sendError(res, 410, 'call_ended', 'This call has ended.')
        : sendError(res, 409, 'not_started', 'This call has not started yet.');
    },
    // req.target: the participant :identity names (organiser actions).
    loadTarget: (req, res, next) => {
      req.target = findParticipant(db, req.call.id, req.params.identity);
      return req.target ? next() : sendError(res, 404, 'not_found', 'No such participant.');
    },
    // req.me: the asking member in this call (they must have joined).
    loadMe: (req, res, next) => {
      req.me = findParticipantOfUser(db, req.call.id, req.user.id);
      return req.me ? next() : sendError(res, 409, 'not_joined', 'Join the call first.');
    },
    perUser: makeLimiter(config.rateLimits.callAction, {
      keyGenerator: (req) => `user:${req.user.id}`,
    }),
    // The organisers' management actions (create, start, end, share, link an event).
    perManager: makeLimiter(config.rateLimits.callManage, {
      keyGenerator: (req) => `user:${req.user.id}`,
    }),
  };
}

// The checks the recording routes share: recording set up (enabled), an organiser's action on a
// call (manage), one finished recording of the call (loadRecording, :rid) and the audit entry
// (after: what changed, the call's title by default).
export function recordingSteps(db, config, service) {
  const steps = callSteps(db, config, service);
  const recording = config.calls?.recording ?? null;
  const enabled = (_req, res, next) =>
    recording ? next() : sendError(res, 404, 'recording_off', 'Recording is not set up.');
  const audit = (req, action, call, after = { title: call.title }) =>
    recordAudit(db, req.user, { action, targetType: 'call', targetId: call.id, after });
  const manage = [allow('organiser'), steps.configured, enabled, steps.loadCall, steps.perUser];
  const loadRecording = (req, res, next) => {
    const found = findRecording(db, req.call.id, Number.parseInt(req.params.rid, 10));
    if (!found?.stoppedAt) return sendError(res, 404, 'not_found', 'No such recording.');
    req.recording = found;
    next();
  };
  return { steps, recording, enabled, audit, manage, loadRecording };
}
