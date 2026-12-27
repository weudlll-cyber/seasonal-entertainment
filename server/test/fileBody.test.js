// ============================================================
// File:        fileBody.test.js
// Path:        server/test/fileBody.test.js
// Project:     Seasonal Entertainment
// Description: isFileBody: only a Buffer is an uploaded file.
// ============================================================

import { describe, expect, it } from 'vitest';
import { isFileBody } from '../src/http/fileBody.js';

describe('isFileBody', () => {
  it('accepts a Buffer, empty or not', () => {
    expect(isFileBody(Buffer.from('abc'))).toBe(true);
    expect(isFileBody(Buffer.alloc(0))).toBe(true);
  });

  it('refuses what a body parser leaves for no file', () => {
    for (const value of ['abc', ['a'], {}, undefined, null, new Uint8Array(3), 7]) {
      expect(isFileBody(value)).toBe(false);
    }
  });
});
