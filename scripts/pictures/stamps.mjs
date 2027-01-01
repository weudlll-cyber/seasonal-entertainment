// ============================================================
// File:        stamps.mjs
// Path:        scripts/pictures/stamps.mjs
// Project:     Seasonal Entertainment
// Description: Steady message times for the picture run on GitHub: a message shows its minute
//              ("20:31"), and the seed wrote its messages a few seconds earlier or later in each
//              job. Where the run has a named instant (SE_PICTURES_NOW), every chat and direct
//              message gets the time one minute apart, ending at that instant, in the order of
//              its id: the same times on both sides of a comparison, and a live call began ten
//              minutes before it. Without the instant nothing is written.
// ============================================================

import path from 'node:path';
import Database from 'better-sqlite3';
import { DEMO, NOW } from './settings.mjs';

const MINUTE = 60_000;

export function steadyStamps() {
  if (!NOW) return;
  const db = new Database(path.join(DEMO, 'e2e.db'));
  db.pragma('busy_timeout = 10000');
  const pairs = [
    [
      db.prepare('SELECT id FROM chat_messages ORDER BY id').pluck(),
      db.prepare('UPDATE chat_messages SET created_at = ? WHERE id = ?'),
    ],
    [
      db.prepare('SELECT id FROM direct_messages ORDER BY id').pluck(),
      db.prepare('UPDATE direct_messages SET created_at = ? WHERE id = ?'),
    ],
  ];
  db.transaction(() => {
    for (const [select, update] of pairs) {
      const ids = select.all();
      ids.forEach((id, i) => {
        update.run(new Date(NOW - (ids.length - i) * MINUTE).toISOString(), id);
      });
    }
  })();
  // A live call began ten minutes before the instant: the same length on its page.
  db.prepare('UPDATE calls SET started_at = ? WHERE started_at IS NOT NULL').run(
    new Date(NOW - 10 * MINUTE).toISOString()
  );
  db.close();
}
