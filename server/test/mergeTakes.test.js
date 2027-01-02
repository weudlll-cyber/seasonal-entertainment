// ============================================================
// File:        mergeTakes.test.js
// Path:        server/test/mergeTakes.test.js
// Project:     Seasonal Entertainment
// Description: The merge of the picture run's shards into one take per side
//              (scripts/pictures/mergeTakes.mjs): the takes of two shards, each in a window
//              folder, become one take.json with every picture copied; a picture that could not
//              be compared is listed without a file; the same picture in two takes is an error.
// ============================================================

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mergeTakes } from '../../scripts/pictures/mergeTakes.mjs';

let root;

// A take folder under a shard: the list and one file for each picture that has one.
function take(shard, window, entries) {
  const dir = path.join(root, shard, window);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'take.json'), JSON.stringify(entries));
  for (const entry of entries)
    if (!entry.notComparable) writeFileSync(path.join(dir, entry.file), entry.file);
  return path.join(root, shard);
}

const entry = (file, extra = {}) => ({
  screen: file,
  size: '1x1',
  scheme: 'light',
  mode: 'alone',
  file,
  ...extra,
});

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), 'merge-takes-'));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('mergeTakes', () => {
  it('puts the takes of two shards into one folder', () => {
    const a = take('a', '1280x630', [
      entry('home__a.png'),
      entry('gone__a.png', { notComparable: 'it did not open' }),
    ]);
    const b = take('b', '390x844', [entry('home__b.png')]);
    const out = path.join(root, 'merged');
    expect(mergeTakes([a, b], out)).toBe(3);
    const list = JSON.parse(readFileSync(path.join(out, 'take.json'), 'utf8'));
    expect(list.map((e) => e.file)).toEqual(['home__a.png', 'gone__a.png', 'home__b.png']);
    expect(readFileSync(path.join(out, 'home__b.png'), 'utf8')).toBe('home__b.png');
    expect(existsSync(path.join(out, 'gone__a.png'))).toBe(false);
  });

  it('refuses one picture in two takes', () => {
    const a = take('c', 'w1', [entry('same.png')]);
    const b = take('d', 'w2', [entry('same.png')]);
    expect(() => mergeTakes([a, b], path.join(root, 'twice'))).toThrow(/in two takes/);
  });
});
