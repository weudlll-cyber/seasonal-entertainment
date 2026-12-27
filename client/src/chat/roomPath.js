// ============================================================
// File:        roomPath.js
// Path:        client/src/chat/roomPath.js
// Project:     Seasonal Entertainment
// Description: The API path of one chat room, its slug encoded the same way everywhere (slugs
//              are made by the server, so this is hygiene, not a guard).
// ============================================================

export const roomPath = (slug) => `/chat/rooms/${encodeURIComponent(slug)}`;
