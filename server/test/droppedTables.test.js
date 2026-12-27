// ============================================================
// File:        droppedTables.test.js
// Path:        server/test/droppedTables.test.js
// Project:     Seasonal Entertainment
// Description: Guards the removal of the site's own events calendar (2026-10-20: events come
//              only from the event bot, docs/BOTS.md): a database that still has the old
//              `events` table loses it on the next start, and a fresh one never gets it.
// ============================================================

import path from 'node:path';
import { expect, it } from 'vitest';
import { openDatabase } from '../src/db/database.js';
import { withOldDatabase } from './helpers/oldDatabase.js';

const tables = (db) =>
  db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all()
    .map((t) => t.name);

it('drops the old events table on start; a fresh database never has one', () => {
  withOldDatabase(
    (old) => {
      old.exec(
        "CREATE TABLE events (id INTEGER PRIMARY KEY, title TEXT); INSERT INTO events (title) VALUES ('x')"
      );
    },
    (db, { dir }) => {
      expect(tables(db)).not.toContain('events');

      const fresh = openDatabase(path.join(dir, 'fresh.db'));
      expect(tables(fresh)).not.toContain('events');
      expect(tables(fresh)).toContain('users'); // the rest of the schema is there
      fresh.close();
    }
  );
});
