// ============================================================
// File:        callSpotlightResilience.test.js
// Path:        server/test/callSpotlightResilience.test.js
// Project:     Seasonal Entertainment
// Description: The eye test of 2026-10-18 (SE-CALLS-2): a spotlight request failed and the
//              presenter saw "Something went wrong on the server.". Guards: a calls table of
//              October gains the later columns and the one-shared-call index on start; a failing
//              spotlight update (database or call service) is logged with its details, answers a
//              generic message only, and leaves the call working.
// ============================================================

import Database from 'better-sqlite3';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ACCOUNTS_SCHEMA } from '../src/accounts/schema.js';
import { CALLS_SCHEMA, migrateCalls } from '../src/calls/schema.js';
import { callApp, join, liveCall, organiser } from './helpers/calls.js';

let t;
afterEach(() => {
  t?.close();
  t = null;
  vi.restoreAllMocks();
});

// The calls table as the live database had it on 2026-11-01 (the last upgrade step of an earlier
// month is the event link of 2026-10-22); the test of an older database starts from it.
const CALLS_TABLE_OF_OCTOBER = `
CREATE TABLE calls (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'ended')),
  scheduled_for TEXT, created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL, started_at TEXT, ended_at TEXT,
  chat_room_id INTEGER, room_name TEXT NOT NULL UNIQUE,
  spotlight_identity TEXT, spotlight_by TEXT, room_missing_since TEXT,
  bot_occurrence_id INTEGER, bot_occurrence_start INTEGER
);`;

describe('an older calls table', () => {
  // The one test of an older calls table: every column added since November, the
  // one-shared-call index, existing calls public (team_only 0) and a second start changing nothing.
  it('gains every later column and the one-shared-call index', () => {
    const db = new Database(':memory:');
    db.exec(ACCOUNTS_SCHEMA + CALLS_TABLE_OF_OCTOBER + CALLS_SCHEMA);
    db.prepare(
      "INSERT INTO calls (title, created_at, room_name) VALUES ('Old', 'now', 'call-old')"
    ).run();
    migrateCalls(db);
    migrateCalls(db);
    const names = (pragma) =>
      db
        .prepare(pragma)
        .all()
        .map((row) => row.name);
    expect(names('PRAGMA table_info(calls)')).toEqual(
      expect.arrayContaining([
        'recording_failed_at',
        'record_from_start',
        'shared_with_games',
        'team_only',
      ])
    );
    expect(names('PRAGMA index_list(calls)')).toContain('calls_one_shared');
    expect(db.prepare('SELECT team_only, shared_with_games FROM calls').get()).toEqual({
      team_only: 0,
      shared_with_games: 0,
    });
    db.close();
  });

  it('serves a screen share report, as in the eye test', async () => {
    ({ t } = callApp());
    const olga = await organiser(t);
    const call = await liveCall(olga);
    const res = await olga.post(`/api/calls/${call.id}/join`);
    expect(res.status).toBe(200);
    const shared = await olga.post(`/api/calls/${call.id}/spotlight/share`).send({ sharing: true });
    expect(shared.status).toBe(200);
    expect(shared.body.spotlight).toMatchObject({ by: 'share' });
  });
});

describe('a failing spotlight update', () => {
  it('is logged with its details, answers generically and leaves the call working', async () => {
    let service;
    ({ t, service } = callApp());
    const olga = await organiser(t);
    const call = await liveCall(olga);
    await join(olga, service, call);
    service.setRoomMetadata = async () => {
      throw new Error('call service unreachable: ECONNREFUSED');
    };
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await olga.post(`/api/calls/${call.id}/spotlight/share`).send({ sharing: true });
    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      ok: false,
      error: 'spotlight_unavailable',
      message: 'The spotlight could not be changed right now.',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/ECONNREFUSED/);
    expect(logged.mock.calls.flat().join(' ')).toMatch(/spotlight.*ECONNREFUSED/s);
    // The call goes on: joining still works.
    expect((await olga.post(`/api/calls/${call.id}/join`)).status).toBe(200);
  });
});
