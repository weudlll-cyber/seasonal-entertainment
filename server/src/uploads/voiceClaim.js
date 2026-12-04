// ============================================================
// File:        voiceClaim.js
// Path:        server/src/uploads/voiceClaim.js
// Project:     Seasonal Entertainment
// Description: What an upload says about being a voice message (decided 2026-12-02): "?voice=1"
//              and its length in seconds ("&seconds="), the same for a room's upload and for a
//              direct message's encrypted file, whose content the server cannot see. The
//              length may not pass the "Longest voice message" setting, the number the recorder
//              stops at (a little slack covers the recorder's own clock). This is a guard, not
//              the limit: a recording the client stopped within the setting is always accepted.
// ============================================================

import { voiceMaxSeconds } from '../settings/derived.js';

// The recorder's clock and the server's setting are not the same instrument.
const SLACK_SECONDS = 2;

// query: the request's query. Returns null for an upload that says nothing about voice, else
// { seconds } or { error: { status, code, message } }.
export function voiceClaim(db, query) {
  if (query.voice !== '1') return null;
  const seconds = Number(query.seconds);
  if (!Number.isInteger(seconds) || seconds < 1) {
    return { error: { status: 400, code: 'invalid_file', message: 'The length is missing.' } };
  }
  if (seconds > voiceMaxSeconds(db) + SLACK_SECONDS) {
    return {
      error: {
        status: 400,
        code: 'voice_too_long',
        message: `A voice message may be at most ${voiceMaxSeconds(db) / 60} minutes long.`,
      },
    };
  }
  return { seconds };
}
