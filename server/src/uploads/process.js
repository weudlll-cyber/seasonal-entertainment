// ============================================================
// File:        process.js
// Path:        server/src/uploads/process.js
// Project:     Seasonal Entertainment
// Description: Turns an uploaded chat file into what is stored. The real type comes from the
//              content (the media validator; PDF by its signature). Images over the pixel limit (a
//              site setting) are refused from their header; the others are re-encoded: turned
//              upright by their orientation tag, every metadata block (EXIF with GPS, XMP,
//              comments) dropped, animation kept, plus a thumbnail for the chat. PDFs are stored as
//              they are (served only as a download). Names on disk are generated; the original file
//              name survives only as cleaned-up display text. A profile picture takes the same
//              way with images only (types; profiles/routes.js). A voice message is a recording
//              stored as it is (processVoice).
// ============================================================

import path from 'node:path';
import sharp from 'sharp';
import { MIB } from '@seasonal-entertainment/shared/sizes.js';
import { saveMediaFile } from '../media/files.js';
import {
  AUDIO_TYPES,
  FILE_TYPES,
  ImageRejected,
  checkImage,
  sniffFileType,
} from '../media/imageCheck.js';
import { hasVideoTrack } from '../media/trackCheck.js';

const UPLOAD_TYPES = ['jpeg', 'png', 'webp', 'gif', 'pdf'];
export const IMAGE_TYPES = ['jpeg', 'png', 'webp', 'gif'];
const ALLOWED = {
  [UPLOAD_TYPES.join()]: 'Allowed files: JPG, PNG, WebP, GIF and PDF.',
  [IMAGE_TYPES.join()]: 'Allowed pictures: JPG, PNG, WebP and GIF.',
};
const SUBFOLDER = 'uploads';

const ENCODE = {
  jpeg: (image) => image.jpeg({ quality: 85 }),
  png: (image) => image.png(),
  webp: (image) => image.webp(),
  gif: (image) => image.gif(),
};

// Display text only: no path, control characters as spaces, collapsed spaces, capped length.
function displayName(raw, max) {
  const base = path.basename(String(raw ?? '').replace(/\\/g, '/'));
  const clean = [...base]
    .map((char) => (char.codePointAt(0) < 0x20 || char.codePointAt(0) === 0x7f ? ' ' : char))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return 'file';
  if (clean.length <= max) return clean;
  const ext = path.extname(clean).slice(0, 10);
  return `${clean.slice(0, max - ext.length - 1).trimEnd()}…${ext}`;
}

async function storeImage(buffer, type, config) {
  const animated = type === 'gif' || type === 'webp';
  // rotate() without an angle applies the orientation tag; output carries no metadata.
  const image = () => sharp(buffer, { animated }).rotate();
  const full = await ENCODE[type](image()).toBuffer({ resolveWithObject: true });
  const thumb = await ENCODE[type](
    image().resize({ width: config.uploads.thumbWidth, withoutEnlargement: true })
  ).toBuffer();
  const { ext } = FILE_TYPES[type];
  return {
    kind: 'image',
    file: saveMediaFile(config, full.data, ext, SUBFOLDER),
    thumbFile: saveMediaFile(config, thumb, ext, SUBFOLDER),
    width: full.info.width,
    height: full.info.pageHeight ?? full.info.height,
  };
}

// A voice message (decided 2026-12-02): what the member's browser recorded, WebM or MP4 by its
// container, stored as it is (re-encoding would cost the server a codec and add nothing; the
// recorder writes no personal metadata). Its display name is fixed: the browser names nothing.
// maxBytes: the file limit (settings/derived.js). Returns the row to store; throws ImageRejected.
export function processVoice(buffer, config, { maxBytes }) {
  // First, before any use: the value comes from the request, so it may be a string or an array.
  // The three tests are one rule (only a Buffer is a file); the first two are spelled out because
  // the code scanner (CodeQL, type confusion) knows them as guards and not Buffer.isBuffer.
  if (typeof buffer === 'string' || Array.isArray(buffer) || !Buffer.isBuffer(buffer))
    throw new ImageRejected('This is not a voice recording.');
  const type = sniffFileType(buffer);
  // Audio only: a video sent as a voice message is refused with the same words (media/trackCheck.js).
  if (!type || !AUDIO_TYPES[type] || hasVideoTrack(buffer, type)) {
    throw new ImageRejected('This is not a voice recording.');
  }
  if (buffer.length > maxBytes) {
    throw new ImageRejected(`The file is larger than ${Math.round(maxBytes / MIB)} MB.`);
  }
  const { mime, ext } = AUDIO_TYPES[type];
  return {
    kind: 'voice',
    name: 'Voice message',
    mime,
    bytes: buffer.length,
    file: saveMediaFile(config, buffer, ext, SUBFOLDER),
  };
}

// limits: { maxBytes, maxPixels } (the site settings, settings/derived.js) and the types taken
// (UPLOAD_TYPES or IMAGE_TYPES). Returns the row to store ({ kind, name, mime, bytes, file,
// thumbFile, width, height }); throws ImageRejected with a message for the member.
export async function processUpload(
  buffer,
  originalName,
  config,
  { maxBytes, maxPixels, types = UPLOAD_TYPES }
) {
  const { nameMax } = config.uploads;
  // First, before any use: the value comes from the request (a string or an array is no file).
  if (typeof buffer === 'string' || Array.isArray(buffer) || !Buffer.isBuffer(buffer))
    throw new ImageRejected(ALLOWED[types.join()]);
  const type = sniffFileType(buffer);
  if (!type || !types.includes(type)) throw new ImageRejected(ALLOWED[types.join()]);
  if (buffer.length > maxBytes) {
    throw new ImageRejected(`The file is larger than ${Math.round(maxBytes / MIB)} MB.`);
  }
  const name = displayName(originalName, nameMax);
  const { mime, ext } = FILE_TYPES[type];
  if (type === 'pdf') {
    return {
      kind: 'pdf',
      name,
      mime,
      bytes: buffer.length,
      file: saveMediaFile(config, buffer, ext, SUBFOLDER),
    };
  }
  await checkImage(buffer, { types: [type], maxBytes, maxPixels });
  return { name, mime, bytes: buffer.length, ...(await storeImage(buffer, type, config)) };
}
