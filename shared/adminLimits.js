// ============================================================
// File:        adminLimits.js
// Path:        shared/adminLimits.js
// Project:     Seasonal Entertainment
// Description: Sizes the admin area's server routes enforce and its pages show or check
//              again: the audit log's page size, the longest Discord step name and the longest
//              name in the sticker and GIF library, the file limits of that library and of the
//              Discord step icons, and what a Discord id looks like.
// ============================================================

// Entries per page of GET /api/admin/audit; a page of exactly this size may have older ones.
export const AUDIT_PAGE = 50;

// The longest name of a Discord step.
export const STEP_NAME_MAX = 40;

// The longest name of a pack, a sticker or a GIF in the library.
export const MEDIA_NAME_MAX = 60;

// The library's file limits per pack kind (decided 2026-10-17): bytes, and pixels per side.
export const STICKER_LIMITS = { maxBytes: 512 * 1024, maxSide: 1024 };
export const GIF_LIMITS = { maxBytes: 3 * 1024 * 1024, maxSide: 640 };

// The largest file of a Discord step's icon.
export const ICON_MAX_BYTES = 256 * 1024;

// What a Discord id (a role, a guild, a channel) looks like: 17 to 20 digits.
export const DISCORD_ID_PATTERN = '\\d{17,20}';
