// ============================================================
// File:        mp4Duration.test.js
// Path:        server/test/mp4Duration.test.js
// Project:     Seasonal Entertainment
// Description: Guards the recording length read from an MP4 (calls/mp4Duration.js): a whole file
//              gives its seconds; a missing file, a cut-off 64-bit box header, a movie box larger
//              than the file, a movie header too short for its fields and a file of nothing give
//              null, and never throw (a throw would reach every listing of recordings).
// ============================================================

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { mp4Duration } from '../src/calls/mp4Duration.js';
import { mp4Lasting } from './helpers/calls.js';

let dir;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'se-mp4-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const fileOf = (...parts) => {
  const file = path.join(dir, 'x.mp4');
  writeFileSync(file, Buffer.concat(parts));
  return file;
};
const header = (size, type) => {
  const buffer = Buffer.alloc(8);
  buffer.writeUInt32BE(size);
  buffer.write(type, 4, 'latin1');
  return buffer;
};

it('reads the seconds of a whole file', () => {
  expect(mp4Duration(fileOf(mp4Lasting(90)))).toBe(90);
});

it.each([
  ['a missing file', () => path.join(dir, 'none.mp4')],
  ['no bytes at all', () => fileOf()],
  ['a cut-off box header', () => fileOf(Buffer.from([0, 0, 0]))],
  ['a 64-bit size cut off after its marker', () => fileOf(header(1, 'moov'))],
  ['a 64-bit size cut off inside the number', () => fileOf(header(1, 'moov'), Buffer.alloc(4))],
  ['a movie box larger than the file', () => fileOf(header(0x7fffffff, 'moov'), Buffer.alloc(20))],
  [
    'a movie box of an enormous 64-bit size',
    () => {
      const size = Buffer.alloc(8);
      size.writeBigUInt64BE(2n ** 60n);
      return fileOf(header(1, 'moov'), size);
    },
  ],
  [
    'a movie header too short for its fields',
    () => fileOf(header(8 + 8 + 10, 'moov'), header(8 + 10, 'mvhd'), Buffer.alloc(10)),
  ],
  [
    'a version 1 movie header cut short',
    () => {
      const content = Buffer.alloc(24);
      content[0] = 1;
      return fileOf(header(8 + 8 + 24, 'moov'), header(8 + 24, 'mvhd'), content);
    },
  ],
])('%s: no length, no throw', (_name, make) => {
  expect(mp4Duration(make())).toBeNull();
});
