// ============================================================
// File:        schema.js
// Path:        server/src/calls/schema.js
// Project:     Seasonal Entertainment
// Description: Community calls (docs/CALLS.md): title, optional description and planned time,
//              status (scheduled, live, ended), who created it, when it started and ended, its chat
//              room (an unlisted chat room, read-only once the call ends), the name of its room on
//              the call service, who is in the spotlight (spotlight.js) and since when a live
//              call's room has been missing on the call service (staleCalls.js), and the event bot
//              occurrence it is linked to (eventLink.js: its id and start), whether it is
//              recorded from its start (record_from_start) and when its last recording failed to
//              start (recordingStart.js). Recordings (recordings.js): one row
//              per recording of a call, its file in the recordings folder, whether it was started
//              with the call (from_start), while starting (no active_at yet), running and after, its
//              length once read from the file, and its chosen preview image (recordingPreview.js:
//              the files in the media folder, their type and when it was chosen); deleted by an
//              organiser, or with its whole call by an admin (deleteCall.js: every table here goes
//              with the call row, by cascade). Its chapter marks (chapters.js: a time and a title, set by organisers and
//              admins; a new table, so CREATE TABLE IF NOT EXISTS adds it to an older database,
//              SE-NIGHT-6), gone with the recording. Participants: one per call and person
//              (participants.js). Reminders: a member's "Remind me on this site" with when each
//              notice was delivered (reminders.js; a new table, so CREATE TABLE IF NOT EXISTS adds
//              it to an older database, SE-HOME-LIVE-1). migrateCalls() brings an older calls table
//              up (columns that came later: the spotlight, SE-CALLS-2; room_missing_since,
//              SE-NIGHT-2; the bot occurrence link and a recording's length, SE-NIGHT-5; when a
//              recording became active, a failed start and recording from the start,
//              2026-11-07; a recording's preview image, 2026-11-14; shared with the games,
//              shared.js, 2026-11-26; team_only, team.js, 2026-12-04: set when the call is made,
//              cleared only by "Open to everyone") and makes the index that allows only one
//              shared call.
// ============================================================

import { addMissingColumns } from '../db/addColumns.js';

export const CALLS_SCHEMA = `
CREATE TABLE IF NOT EXISTS calls (
  id            INTEGER PRIMARY KEY,
  title         TEXT    NOT NULL,
  description   TEXT    NOT NULL DEFAULT '',
  status        TEXT    NOT NULL DEFAULT 'scheduled'
                CHECK (status IN ('scheduled', 'live', 'ended')),
  scheduled_for TEXT,
  created_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at    TEXT    NOT NULL,
  started_at    TEXT,
  ended_at      TEXT,
  chat_room_id  INTEGER REFERENCES chat_rooms(id) ON DELETE SET NULL,
  room_name     TEXT    NOT NULL UNIQUE,
  spotlight_identity TEXT,
  spotlight_by  TEXT CHECK (spotlight_by IN ('organiser', 'self', 'share')),
  room_missing_since TEXT,
  bot_occurrence_id    INTEGER,
  bot_occurrence_start INTEGER,
  recording_failed_at  TEXT,
  record_from_start    INTEGER NOT NULL DEFAULT 0 CHECK (record_from_start IN (0, 1)),
  shared_with_games    INTEGER NOT NULL DEFAULT 0 CHECK (shared_with_games IN (0, 1)),
  team_only            INTEGER NOT NULL DEFAULT 0 CHECK (team_only IN (0, 1))
);
CREATE INDEX IF NOT EXISTS calls_by_status ON calls (status);
CREATE TABLE IF NOT EXISTS call_participants (
  call_id        INTEGER NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
  identity       TEXT    NOT NULL,
  user_id        INTEGER REFERENCES users(id) ON DELETE CASCADE,
  guest_id       TEXT,
  hand_raised_at TEXT,
  on_stage       INTEGER NOT NULL DEFAULT 0 CHECK (on_stage IN (0, 1)),
  PRIMARY KEY (call_id, identity),
  CHECK ((user_id IS NULL) != (guest_id IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS call_participants_user
  ON call_participants (call_id, user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS call_participants_guest
  ON call_participants (call_id, guest_id) WHERE guest_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS call_reminders (
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  call_id      INTEGER NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
  created_at   TEXT    NOT NULL,
  soon_sent_at TEXT,
  live_sent_at TEXT,
  PRIMARY KEY (user_id, call_id)
);
CREATE INDEX IF NOT EXISTS call_reminders_by_call ON call_reminders (call_id);
CREATE TABLE IF NOT EXISTS call_recordings (
  id         INTEGER PRIMARY KEY,
  call_id    INTEGER NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
  egress_id  TEXT    NOT NULL,
  file       TEXT    NOT NULL,
  started_at TEXT    NOT NULL,
  stopped_at TEXT,
  started_by TEXT    NOT NULL,
  seconds    INTEGER,
  active_at  TEXT,
  from_start INTEGER NOT NULL DEFAULT 0 CHECK (from_start IN (0, 1)),
  preview_file  TEXT,
  preview_thumb TEXT,
  preview_mime  TEXT,
  preview_at    TEXT
);
CREATE INDEX IF NOT EXISTS call_recordings_by_call ON call_recordings (call_id);
CREATE TABLE IF NOT EXISTS call_recording_chapters (
  id           INTEGER PRIMARY KEY,
  recording_id INTEGER NOT NULL REFERENCES call_recordings(id) ON DELETE CASCADE,
  at_seconds   INTEGER NOT NULL CHECK (at_seconds >= 0),
  title        TEXT    NOT NULL,
  created_by   TEXT    NOT NULL,
  created_at   TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS call_recording_chapters_by_recording
  ON call_recording_chapters (recording_id, at_seconds);
`;

// CREATE TABLE IF NOT EXISTS skips a table that exists already: a calls table made before the
// spotlight existed (a development database, 2026-10-18) gets its later columns here.
export function migrateCalls(db) {
  addMissingColumns(db, [
    ['calls', 'spotlight_identity', 'TEXT'],
    ['calls', 'spotlight_by', "TEXT CHECK (spotlight_by IN ('organiser', 'self', 'share'))"],
    ['calls', 'room_missing_since', 'TEXT'],
    ['calls', 'bot_occurrence_id', 'INTEGER'],
    ['calls', 'bot_occurrence_start', 'INTEGER'],
    ['call_recordings', 'seconds', 'INTEGER'],
    ['calls', 'recording_failed_at', 'TEXT'],
    ['call_recordings', 'active_at', 'TEXT'],
    [
      'calls',
      'record_from_start',
      'INTEGER NOT NULL DEFAULT 0 CHECK (record_from_start IN (0, 1))',
    ],
    ['call_recordings', 'from_start', 'INTEGER NOT NULL DEFAULT 0 CHECK (from_start IN (0, 1))'],
    ['call_recordings', 'preview_file', 'TEXT'],
    ['call_recordings', 'preview_thumb', 'TEXT'],
    ['call_recordings', 'preview_mime', 'TEXT'],
    ['call_recordings', 'preview_at', 'TEXT'],
    [
      'calls',
      'shared_with_games',
      'INTEGER NOT NULL DEFAULT 0 CHECK (shared_with_games IN (0, 1))',
    ],
    // Existing calls are public (0), as they always were (team.js, 2026-12-04).
    ['calls', 'team_only', 'INTEGER NOT NULL DEFAULT 0 CHECK (team_only IN (0, 1))'],
  ]);
  // Only one call is ever shared with the games (shared.js). Made here, after the column: the
  // schema above runs before an older table has it.
  db.exec(
    `CREATE UNIQUE INDEX IF NOT EXISTS calls_one_shared
       ON calls (shared_with_games) WHERE shared_with_games = 1`
  );
}
