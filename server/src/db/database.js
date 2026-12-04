// ============================================================
// File:        database.js
// Path:        server/src/db/database.js
// Project:     Seasonal Entertainment
// Description: Opens the one SQLite database (path from configuration) and creates every
//              area's tables if they are missing. Each area owns one schema module that
//              exports its CREATE TABLE IF NOT EXISTS statements; they are listed here.
// ============================================================

import { mkdirSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { ACCOUNT_IDS_SCHEMA, ACCOUNTS_SCHEMA, migrateAccounts } from '../accounts/schema.js';
import { AUDIT_SCHEMA } from '../audit/schema.js';
import { CALLS_SCHEMA, migrateCalls } from '../calls/schema.js';
import { CHAT_SCHEMA, migrateChat } from '../chat/schema.js';
import { DISCORD_SCHEMA } from '../discord/schema.js';
import { DIRECT_FILES_SCHEMA } from '../directFiles/schema.js';
import { EMBED_SCHEMA } from '../embed/schema.js';
import { GAMES_SCHEMA, migrateGames } from '../games/schema.js';
import { INFO_SCHEMA } from '../info/schema.js';
import { KEYS_SCHEMA } from '../keys/schema.js';
import { MEDIA_SCHEMA } from '../media/schema.js';
import { PREVIEW_SCHEMA } from '../previews/schema.js';
import { POLLS_SCHEMA, migratePolls } from '../polls/schema.js';
import { PUSH_SCHEMA, migratePush } from '../push/schema.js';
import { PROFILES_SCHEMA, migrateProfiles } from '../profiles/schema.js';
import { REFERENCE_SCHEMA } from '../reference/schema.js';
import { SETTINGS_SCHEMA } from '../settings/schema.js';
import { UPLOAD_SCHEMA, migrateUploads } from '../uploads/schema.js';
import { migrateTwoFactor, TWO_FACTOR_SCHEMA } from '../twofa/schema.js';

// Order matters only for foreign keys: an area's tables come after those it references.
const SCHEMAS = [
  ACCOUNTS_SCHEMA,
  ACCOUNT_IDS_SCHEMA,
  TWO_FACTOR_SCHEMA,
  KEYS_SCHEMA,
  AUDIT_SCHEMA,
  INFO_SCHEMA,
  GAMES_SCHEMA,
  MEDIA_SCHEMA,
  PREVIEW_SCHEMA,
  CHAT_SCHEMA,
  // After the chat: room rules name chat rooms.
  DISCORD_SCHEMA,
  UPLOAD_SCHEMA,
  DIRECT_FILES_SCHEMA,
  SETTINGS_SCHEMA,
  REFERENCE_SCHEMA,
  CALLS_SCHEMA,
  EMBED_SCHEMA,
  POLLS_SCHEMA,
  PUSH_SCHEMA,
  PROFILES_SCHEMA,
];

export function openDatabase(databasePath) {
  if (databasePath !== ':memory:') mkdirSync(path.dirname(databasePath), { recursive: true });
  const db = new Database(databasePath);
  // WAL lets readers continue while one request writes; foreign keys are off by default.
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  for (const schema of SCHEMAS) db.exec(schema);
  // The site's own events calendar, dropped 2026-10-20: events come only from the event bot
  // (docs/BOTS.md). Nothing was online yet, so the table simply goes.
  db.exec('DROP TABLE IF EXISTS events');
  // Columns added after a table was first created (CREATE IF NOT EXISTS skips them).
  migrateAccounts(db);
  migrateChat(db);
  migrateUploads(db);
  migrateCalls(db);
  migratePolls(db);
  migrateGames(db);
  migratePush(db);
  migrateProfiles(db);
  migrateTwoFactor(db);
  return db;
}
