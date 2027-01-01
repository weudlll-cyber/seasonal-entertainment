// ============================================================
// File:        pictureCompare.test.js
// Path:        server/test/pictureCompare.test.js
// Project:     Seasonal Entertainment
// Description: The picture comparison of the GitHub workflow (scripts/pictures/pictureDiff.mjs):
//              the PNG files of a folder by their inner path; the same picture has no changed
//              pixel; one changed pixel is counted with its box; a picture of another size
//              differs as a whole; the sheet of a pair is a PNG wider than one picture.
// ============================================================

import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comparePictures, drawSheet, listPictures } from '../../scripts/pictures/pictureDiff.mjs';

let folder;
const file = (name) => path.join(folder, name);

// A white picture, optionally with one black pixel at (x, y).
async function picture(name, { width = 40, height = 30, dot } = {}) {
  const data = Buffer.alloc(width * height * 3, 255);
  if (dot) data.fill(0, (dot.y * width + dot.x) * 3, (dot.y * width + dot.x) * 3 + 3);
  mkdirSync(path.dirname(file(name)), { recursive: true });
  await sharp(data, { raw: { width, height, channels: 3 } }).toFile(file(name));
}

beforeAll(async () => {
  folder = mkdtempSync(path.join(tmpdir(), 'picture-compare-'));
  await picture('a/plain.png');
  await picture('b/plain.png');
  await picture('b/dot.png', { dot: { x: 7, y: 11 } });
  await picture('b/taller.png', { height: 50 });
});

afterAll(() => rmSync(folder, { recursive: true, force: true }));

describe('picture comparison', () => {
  it('lists the PNG files by their path inside the folder', () => {
    const names = [...listPictures(folder).keys()].sort();
    expect(names).toEqual(['a/plain.png', 'b/dot.png', 'b/plain.png', 'b/taller.png']);
  });

  it('finds no changed pixel in the same picture', async () => {
    const result = await comparePictures(file('a/plain.png'), file('b/plain.png'));
    expect(result.changed).toBe(0);
    expect(result.box).toBeNull();
  });

  it('counts one changed pixel and the box around it', async () => {
    const result = await comparePictures(file('a/plain.png'), file('b/dot.png'));
    expect(result.changed).toBe(1);
    expect(result.total).toBe(1200);
    expect(result.box).toEqual({ left: 7, top: 11, width: 1, height: 1 });
  });

  it('takes a picture of another size as changed everywhere', async () => {
    const result = await comparePictures(file('a/plain.png'), file('b/taller.png'));
    expect(result.changed).toBe(result.total);
    expect(result.resized).toMatchObject({ width: 40, height: 30 });
  });

  it('draws base, head and difference side by side', async () => {
    const result = await comparePictures(file('a/plain.png'), file('b/dot.png'));
    const sheet = await sharp(
      await drawSheet(file('a/plain.png'), file('b/dot.png'), result, 'home')
    ).metadata();
    expect(sheet.format).toBe('png');
    expect(sheet.width).toBeGreaterThanOrEqual(3 * 40);
  });
});
