// ============================================================
// File:        positions.js
// Path:        server/src/db/positions.js
// Project:     Seasonal Entertainment
// Description: Setting the order of a list the admins arrange (info pages, media packs, the
//              Discord steps of a ladder): the one write of "position = place in ids", in one
//              transaction.
// ============================================================

// table: one of the server's own table names (never a request value); ids: every row of the list
// in its new order (the caller checked it with sameIds, http/validate.js).
export function setPositions(db, table, ids) {
  const set = db.prepare(`UPDATE ${table} SET position = ? WHERE id = ?`);
  db.transaction(() => ids.forEach((id, index) => set.run(index + 1, id)))();
}
