// ============================================================
// File:        steps.js
// Path:        server/test/helpers/steps.js
// Project:     Seasonal Entertainment
// Description: Test helper: a fixed set of Discord steps (the three ladders' names of 2026-11-02,
//              no role ids, no icons) for tests that need steps, independent of the seed the
//              project ships (server/src/discord/seed/steps.json changes with the owner's
//              export, scripts/export-steps.mjs), the role ids they are mapped to, the whales room
//              that opens from some of them, and an account's Discord link holding role ids.
// ============================================================

import { seedSteps } from '../../src/discord/steps.js';

const NAMES = {
  holder: [
    'Holder',
    'Bronze',
    'Silver',
    'Golden',
    'Platinum',
    'Diamond',
    'Seasonal',
    'Ultimate',
    'Ultimate-Dragon Whale',
  ],
  farmer: [
    'Farmer Holder',
    'Farmer Bronze',
    'Farmer Silver',
    'Farmer Golden',
    'Farmer Platinum',
    'Farmer Diamond',
    'Farmer Seasonal',
    'Ultimate-Farmer Whale',
  ],
  investor: ['Level 1', 'Level 2', 'Level 3', 'Level 4'],
};

export const TEST_STEPS = Object.entries(NAMES).flatMap(([ladder, names]) =>
  names.map((name, index) => ({ ladder, name, position: index + 1, roleId: null, icon: null }))
);

// The test steps, once (as the server's start does with the shipped seed).
export const seedTestSteps = (db) => seedSteps(db, { seed: TEST_STEPS });

// Discord role ids tests map to steps.
export const GOLDEN = '1110000000000000004';
export const SILVER = '1110000000000000003';
export const FARMER_SILVER = '1120000000000000003';

export const stepId = (db, name) =>
  db.prepare('SELECT id FROM discord_steps WHERE name = ?').get(name).id;

export const mapStep = (db, name, roleId) =>
  db.prepare('UPDATE discord_steps SET role_id = ? WHERE name = ?').run(roleId, name);

// Maps Golden, Silver and Farmer Silver to their role ids above.
export function mapRoleIds(db) {
  mapStep(db, 'Golden', GOLDEN);
  mapStep(db, 'Silver', SILVER);
  mapStep(db, 'Farmer Silver', FARMER_SILVER);
}

// The body of the whales room, open from Golden (Holder) or Farmer Silver (needs the steps seeded).
export const whalesRoom = (db) => ({
  slug: 'whales',
  name: 'Whales',
  readAccess: 'members',
  writeAccess: 'members',
  stepIds: [stepId(db, 'Golden'), stepId(db, 'Farmer Silver')],
});

// Links an account to Discord with these role ids, as a read would have stored them (again: the
// link is updated).
export function linkDiscord(db, userId, roleIds, status = 'member') {
  db.prepare(
    `INSERT INTO discord_links (user_id, discord_id, discord_name, status, role_ids, linked_at, next_refresh_at)
     VALUES (?, ?, 'd', ?, ?, 'now', 'later')
     ON CONFLICT (user_id) DO UPDATE SET status = excluded.status, role_ids = excluded.role_ids`
  ).run(userId, String(400000000000000000n + BigInt(userId)), status, JSON.stringify(roleIds));
}
