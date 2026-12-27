// ============================================================
// File:        hitTarget.test.js
// Path:        client/src/styles/hitTarget.test.js
// Project:     Seasonal Entertainment
// Description: Guards the touch-target token: no stylesheet except tokens.css writes the literal
//              44px in a declaration (comments may name it); a size of a touch target is
//              var(--hit-target).
// ============================================================

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const sheets = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sheets(full);
    return entry.name.endsWith('.css') ? [full] : [];
  });

const literal = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').match(/^[^\n{}]*:[^\n]*\b44px/gm);

describe('the 44px touch target', () => {
  it('is written once, in tokens.css', () => {
    const files = sheets(src);
    expect(files.length).toBeGreaterThan(20);
    const offenders = files
      .filter((file) => path.basename(file) !== 'tokens.css')
      .filter((file) => literal(readFileSync(file, 'utf8')))
      .map((file) => path.relative(src, file));
    expect(offenders).toEqual([]);
  });

  it('can fail: a declaration with the literal is found, a comment is not', () => {
    expect(literal('a {\n  height: 44px;\n}')).not.toBeNull();
    expect(literal('/* a 44px target */\na {\n  height: var(--hit-target);\n}')).toBeNull();
  });
});
