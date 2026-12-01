// ============================================================
// File:        schema.js
// Path:        server/src/uploads/schema.js
// Project:     Seasonal Entertainment
// Description: Files members upload to the chat (images, PDFs and voice messages). A row is
//              "pending" until a message takes it (message_id), then lives as long as that
//              message. A removed file (moderation) keeps its row without files, for the
//              "file removed" note. duration_s: a voice message's length in seconds.
//              migrateUploads() rebuilds the table once on a database from before voice
//              messages (2026-12-02), whose kind check does not know "voice".
// ============================================================

// The table's definition, also what the rebuild creates (under another name first).
const table = (name) => `
CREATE TABLE IF NOT EXISTS ${name} (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  message_id  INTEGER UNIQUE REFERENCES chat_messages(id) ON DELETE SET NULL,
  attached_at TEXT,
  kind        TEXT    NOT NULL CHECK (kind IN ('image', 'pdf', 'voice')),
  name        TEXT    NOT NULL,
  mime        TEXT    NOT NULL,
  bytes       INTEGER NOT NULL,
  file        TEXT,
  thumb_file  TEXT,
  width       INTEGER,
  height      INTEGER,
  duration_s  INTEGER,
  created_at  TEXT    NOT NULL,
  removed_at  TEXT,
  removed_by  TEXT
);`;

const INDEX =
  'CREATE INDEX IF NOT EXISTS chat_uploads_by_user ON chat_uploads (user_id, created_at);';

export const UPLOAD_SCHEMA = `${table('chat_uploads')}\n${INDEX}`;

// SQLite cannot change a CHECK in place: the documented rebuild (new table, copy, drop, rename),
// once, in one transaction, every row and id kept. Nothing references chat_uploads.
export function migrateUploads(db) {
  const { sql } = db.prepare("SELECT sql FROM sqlite_master WHERE name = 'chat_uploads'").get();
  if (sql.includes("'voice'")) return;
  db.transaction(() => {
    db.exec(table('chat_uploads_new'));
    db.exec(`INSERT INTO chat_uploads_new
        (id, user_id, message_id, attached_at, kind, name, mime, bytes, file, thumb_file, width,
         height, created_at, removed_at, removed_by)
      SELECT id, user_id, message_id, attached_at, kind, name, mime, bytes, file, thumb_file, width,
         height, created_at, removed_at, removed_by FROM chat_uploads`);
    db.exec('DROP TABLE chat_uploads');
    db.exec('ALTER TABLE chat_uploads_new RENAME TO chat_uploads');
    db.exec(INDEX);
  })();
}
