// ============================================================
// File:        icons.js
// Path:        server/src/media/icons.js
// Project:     Seasonal Entertainment
// Description: Small icons admins upload (the Discord steps' icons, discord/adminRoutes.js,
//              through the chat handle's images.storeIcon): PNG, WebP or SVG, at most 256 KB. A
//              PNG or WebP passes the one image check (imageCheck.js). An SVG may use only an
//              allow-list of elements (shapes, groups, gradients, clip paths, masks, title and
//              description: no scripts, styles, images, links, uses or foreign objects) and is
//              refused with a DOCTYPE or entities, processing instructions, event attributes,
//              links or url() to anything but its own #parts; a refusal names what it is, and it
//              is never served as SVG: every icon is drawn once into a 64 x 64 WebP (sharp), and
//              only that file is kept, under a generated name. So no script or outside reference
//              can survive the upload.
// ============================================================

import { ICON_MAX_BYTES } from '@seasonal-entertainment/shared/adminLimits.js';
import sharp from 'sharp';
import { saveMediaFile } from './files.js';
import { ImageRejected, checkImage } from './imageCheck.js';

const ICON_SIDE = 64;
// Also the answer when an icon from a link is cut at this size (discord/iconLink.js).
export const ICON_TOO_LARGE = `The file is larger than ${ICON_MAX_BYTES / 1024} KB.`;
const SOURCE_MAX_SIDE = 2048;

// After an optional XML declaration and comments, the root element is <svg>.
const SVG_HEAD = /^\uFEFF?\s*(?:<\?xml[^>]*\?>\s*)?/i;
const SVG_ROOT = /^<svg[\s>]/i;

// Comments are skipped one by one with indexOf (a lazy pattern for them backtracks without end
// on a long run of "-->" and "<!--").
function isSvgText(text) {
  let rest = text.slice(SVG_HEAD.exec(text)[0].length);
  while (rest.startsWith('<!--')) {
    const end = rest.indexOf('-->', 4);
    if (end === -1) return false;
    rest = rest.slice(end + 3).trimStart();
  }
  return SVG_ROOT.test(rest);
}

// An SVG may use only these elements (an allow-list: scripts, styles, images, links, uses and
// foreign objects are not in it, and neither is anything not thought of yet).
const SVG_ELEMENTS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'defs',
  'linearGradient',
  'radialGradient',
  'stop',
  'clipPath',
  'mask',
  'title',
  'desc',
]);
const ELEMENT_NAME = /<\/?([A-Za-z][\w:.-]*)/g;
/** @type {[RegExp, string][]} */
const SVG_FORBIDDEN = [
  [/<!DOCTYPE|<!ENTITY/i, 'a DOCTYPE or entities'],
  [/<\?(?!xml\s)/i, 'processing instructions'],
  [/\son[a-z]+\s*=/i, 'event attributes'],
  [/(?:xlink:)?href\s*=/i, 'links'],
  [/url\(\s*["']?\s*(?!#)/i, 'url() to anything outside the icon'],
];

const isSvg = (buffer) => isSvgText(buffer.subarray(0, 4096).toString('utf8'));

function checkSvg(buffer) {
  const text = buffer.toString('utf8');
  for (const [, name] of text.matchAll(ELEMENT_NAME)) {
    if (!SVG_ELEMENTS.has(name)) {
      throw new ImageRejected(
        `An SVG icon may only use shapes, groups, gradients and clip paths: <${name}> is not allowed.`
      );
    }
  }
  for (const [pattern, what] of SVG_FORBIDDEN) {
    if (pattern.test(text)) throw new ImageRejected(`An SVG icon may not contain ${what}.`);
  }
}

// Returns the stored file's name (subfolder/<32 hex>.webp); throws ImageRejected with a message
// for the admin. maxPixels: the site's image pixel limit (a setting).
export async function storeIcon(config, buffer, subfolder, maxPixels) {
  if (
    typeof buffer === 'string' ||
    Array.isArray(buffer) ||
    !Buffer.isBuffer(buffer) ||
    buffer.length === 0
  )
    throw new ImageRejected('No file sent.');
  if (buffer.length > ICON_MAX_BYTES) {
    throw new ImageRejected(ICON_TOO_LARGE);
  }
  if (isSvg(buffer)) checkSvg(buffer);
  else {
    await checkImage(buffer, {
      types: ['png', 'webp'],
      maxBytes: ICON_MAX_BYTES,
      maxSide: SOURCE_MAX_SIDE,
      maxPixels,
    });
  }
  let icon;
  try {
    icon = await sharp(buffer, { limitInputPixels: maxPixels })
      .resize(ICON_SIDE, ICON_SIDE, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp()
      .toBuffer();
  } catch {
    throw new ImageRejected('The file is not a readable image.');
  }
  return saveMediaFile(config, icon, 'webp', subfolder);
}
