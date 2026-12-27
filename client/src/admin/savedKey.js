// ============================================================
// File:        savedKey.js
// Path:        client/src/admin/savedKey.js
// Project:     Seasonal Entertainment
// Description: The React key of an admin row that holds an unsaved draft (a room, a pack, a pack's
//              item, a setting): the row as the server last stored it. A row is built anew (its draft
//              replaced by what was saved) exactly when its own stored values change, so saving
//              one row never costs another row the draft an admin is still typing.
// ============================================================

export const savedKey = (row) => JSON.stringify(row);
