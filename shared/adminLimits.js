// ============================================================
// File:        adminLimits.js
// Path:        shared/adminLimits.js
// Project:     Seasonal Entertainment
// Description: Sizes the admin area's server routes enforce and its pages show or check
//              again: the audit log's page size, the longest Discord step name and the longest
//              name in the sticker and GIF library.
// ============================================================

// Entries per page of GET /api/admin/audit; a page of exactly this size may have older ones.
export const AUDIT_PAGE = 50;

// The longest name of a Discord step.
export const STEP_NAME_MAX = 40;

// The longest name of a pack, a sticker or a GIF in the library.
export const MEDIA_NAME_MAX = 60;
