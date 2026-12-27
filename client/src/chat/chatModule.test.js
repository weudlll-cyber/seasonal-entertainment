// ============================================================
// File:        chatModule.test.js
// Path:        client/src/chat/chatModule.test.js
// Project:     Seasonal Entertainment
// Description: Guards the chat module's boundary (docs/CHAT.md): its files import nothing from
//              outside the folder except the documented inputs, and the rest of the client uses
//              it only through index.js and events.js (the member's live events, a leaf of its
//              own so that polls can use it without an import cycle: decided 2026-12-16).
// ============================================================

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.dirname(moduleDir);

// What the module may use from outside: React, the shared chat rules and Discord ladders, the
// account context, the site's API client, its stroke icons and its never-throwing browser
// storage (leaf files: they import nothing). Nothing from pages, layout or other components.
const ALLOWED_OUTSIDE = new Set([
  'react',
  '@seasonal-entertainment/shared/chatRules.js',
  // The Discord ladders' names, shared with the admin pages and the server (StepBadge.jsx).
  '@seasonal-entertainment/shared/discordLadders.js',
  // Direct messages are encrypted and decrypted in the browser (docs/CHAT.md).
  '@seasonal-entertainment/shared/crypto.js',
  '@seasonal-entertainment/shared/cryptoFormat.js',
  path.join(srcDir, 'session', 'SessionContext.jsx'),
  path.join(srcDir, 'api', 'http.js'),
  path.join(srcDir, 'app', 'icons.jsx'),
  // Polls in a room (docs/POLLS.md): a poll's card in the timeline and the poll form for
  // organisers and admins; both use only the chat's public entry (index.js) in return.
  path.join(srcDir, 'polls', 'ChatPollCard.jsx'),
  path.join(srcDir, 'polls', 'PollForm.jsx'),
  // The per-device "seen key" of the safety numbers (safetyStore.js).
  path.join(srcDir, 'app', 'storage.js'),
  // The embed state (imports only storage): files load through short-lived links in the chat
  // on another site (useFileLinks.js).
  path.join(srcDir, 'embed', 'embedAuth.js'),
  // A member's profile address and opening it from a name (docs/AUTH.md, "Member profiles";
  // imports nothing).
  path.join(srcDir, 'profiles', 'profilePath.js'),
  // The sender's player figure, drawn only by the kit (AuthorFigure.jsx; decided 2026-12-07), and
  // the strip's messages that fit whole, counted by the kit (LowMessageList.jsx).
  '@seasonal/kit/react',
  // A name that may wrap at "_", "." or "-" (imports only React; decided 2026-12-13).
  path.join(srcDir, 'components', 'Breakable.jsx'),
  // Leaf files that import nothing: the one lazy loader of the crypto module (loadCrypto.js), the
  // picture types the composer accepts (pictureTypes.js) and the shared byte-size constants.
  path.join(srcDir, 'api', 'loadCrypto.js'),
  path.join(srcDir, 'components', 'pictureTypes.js'),
  '@seasonal-entertainment/shared/sizes.js',
]);

const importsOf = (file) =>
  [...readFileSync(file, 'utf8').matchAll(/^import\s(?:[^'"]*\sfrom\s)?['"]([^'"]+)['"]/gm)].map(
    (m) => m[1]
  );

// Tests and their helpers (src/test/) may reach into the module: they set it up for a test.
const testSupport = path.join(srcDir, 'test') + path.sep;
const sourceFiles = (dir) =>
  readdirSync(dir, { recursive: true })
    .map((name) => path.join(dir, name))
    .filter(
      (file) =>
        /\.(js|jsx)$/.test(file) && !/\.test\.(js|jsx)$/.test(file) && !file.startsWith(testSupport)
    );

describe('chat module boundary', () => {
  it('imports only the documented inputs from outside its folder', () => {
    const forbidden = [];
    for (const file of sourceFiles(moduleDir)) {
      for (const spec of importsOf(file)) {
        const target = spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : spec;
        const inside = target.startsWith(moduleDir + path.sep);
        if (!inside && !ALLOWED_OUTSIDE.has(target)) {
          forbidden.push(`${path.relative(srcDir, file)} -> ${spec}`);
        }
      }
    }
    expect(forbidden).toEqual([]);
  });

  it('the rest of the client uses only index.js and events.js', () => {
    const entries = new Set([path.join(moduleDir, 'index.js'), path.join(moduleDir, 'events.js')]);
    const reachingIn = [];
    for (const file of sourceFiles(srcDir).filter((f) => !f.startsWith(moduleDir + path.sep))) {
      for (const spec of importsOf(file).filter((s) => s.startsWith('.'))) {
        const target = path.resolve(path.dirname(file), spec);
        if (target.startsWith(moduleDir + path.sep) && !entries.has(target)) {
          reachingIn.push(`${path.relative(srcDir, file)} -> ${spec}`);
        }
      }
    }
    expect(reachingIn).toEqual([]);
  });
});
