// ============================================================
// File:        pictureDiff.mjs
// Path:        scripts/pictures/pictureDiff.mjs
// Project:     Seasonal Entertainment
// Description: What the picture comparison (compare.mjs) does with two pictures: find the PNG
//              files of a folder, count the pixels that differ (any channel, no tolerance: a
//              picture of the same screen in the same state is the same to the pixel, and what
//              is not shows in the control run) with the box they lie in, and draw the sheet of
//              a differing pair: base, head and the difference side by side.
// ============================================================

import { readdirSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

// Every .png under a folder, by its path inside it (slashes, never backslashes).
export function listPictures(folder) {
  const found = new Map();
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.png'))
        found.set(path.relative(folder, full).split(path.sep).join('/'), full);
    }
  };
  walk(folder);
  return found;
}

const raw = (file) => sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

// Pictures of other sizes differ as a whole (the layout moved); the same size is compared by pixel.
// diff: the head's pixels, the changed ones red, the rest faded.
export async function comparePictures(baseFile, headFile) {
  const [base, head] = await Promise.all([raw(baseFile), raw(headFile)]);
  const { width, height } = head.info;
  if (base.info.width !== width || base.info.height !== height) {
    return { changed: width * height, total: width * height, resized: base.info, box: null };
  }
  const diff = Buffer.from(head.data);
  let changed = 0;
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let i = 0; i < head.data.length; i += 4) {
    const same =
      base.data[i] === head.data[i] &&
      base.data[i + 1] === head.data[i + 1] &&
      base.data[i + 2] === head.data[i + 2] &&
      base.data[i + 3] === head.data[i + 3];
    if (same) {
      for (let c = 0; c < 3; c += 1) diff[i + c] = 255 - (255 - diff[i + c]) * 0.25;
      continue;
    }
    changed += 1;
    const [x, y] = [(i / 4) % width, Math.floor(i / 4 / width)];
    [left, top, right, bottom] = [
      Math.min(left, x),
      Math.min(top, y),
      Math.max(right, x),
      Math.max(bottom, y),
    ];
    [diff[i], diff[i + 1], diff[i + 2]] = [230, 0, 40];
  }
  const box = changed ? { left, top, width: right - left + 1, height: bottom - top + 1 } : null;
  return { changed, total: width * height, box, diff: { data: diff, info: head.info } };
}

const PANEL = 1400;
const GAP = 16;
const HEAD = 44;

const label = (text, width) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${HEAD}">` +
      `<text x="8" y="30" font-family="sans-serif" font-size="24" fill="#111">${text.replace(/[<>&]/g, '?')}</text></svg>`
  );

// One PNG: base | head | difference, each at most PANEL wide, under a line naming them.
export async function drawSheet(baseFile, headFile, result, title) {
  const one = (image) =>
    sharp(image.data, { raw: image.info })
      .resize({ width: Math.min(PANEL, image.info.width) })
      .png()
      .toBuffer({ resolveWithObject: true });
  const panels = [
    await one(await raw(baseFile)),
    await one(await raw(headFile)),
    result.diff ? await one(result.diff) : null,
  ].filter(Boolean);
  const names = ['base', 'head', 'difference'];
  const width = panels.reduce((sum, p) => sum + p.info.width + GAP, GAP);
  const height = HEAD + Math.max(...panels.map((p) => p.info.height)) + GAP;
  let left = GAP;
  const layers = [
    {
      input: label(`${title}   ${names.slice(0, panels.length).join(' | ')}`, width),
      left: 0,
      top: 0,
    },
  ];
  for (const panel of panels) {
    layers.push({ input: panel.data, left, top: HEAD });
    left += panel.info.width + GAP;
  }
  return sharp({ create: { width, height, channels: 3, background: '#cfd4da' } })
    .composite(layers)
    .png({ compressionLevel: 6 })
    .toBuffer();
}
