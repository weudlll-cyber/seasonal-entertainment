// ============================================================
// File:        images.js
// Path:        server/src/media/images.js
// Project:     Seasonal Entertainment
// Description: The images part of the chat's handle (chat/mount.js, "images"): what areas that
//              show or store outside images from this site call, built from the database and the
//              config. They reach it only through mountChat (chatBoundary.test.js).
// ============================================================

import { ICON_MAX_BYTES } from '@seasonal-entertainment/shared/adminLimits.js';
import { fetchImage } from '../previews/fetchImage.js';
import { FetchRefused, safeFetch } from '../previews/safeFetch.js';
import { imageMaxPixels, uploadLimits } from '../settings/derived.js';
import { IMAGE_TYPES, processUpload } from '../uploads/process.js';
import { deleteMediaFile, mediaUrl } from './files.js';
import { ICON_TOO_LARGE, storeIcon } from './icons.js';
import { ImageRejected } from './imageCheck.js';

// For areas that show outside images from this site (the event bot's, bots/images.js):
// the link previews' guarded image fetch (previews/fetchImage.js), with the site's pixel
// limit (a setting) added, and the public media address of a stored file.
// storeIcon: an admin's icon upload (the Discord steps, discord/adminRoutes.js) drawn into
// a 64 x 64 WebP in step-icons/: { ok, file } or { ok: false, message }; remove: a stored
// icon's file goes (removeAll: a list of them); iconLimit: its byte limit and the upload's
// answer beyond it. download: the same guarded fetch, raw, for code that checks the bytes
// itself (the steps' icon from a link, discord/iconLink.js): { ok, status, body } or
// { ok: false, reason } (safeFetch's reason; anything else on the way is "unreachable").
export function createImages(db, config) {
  return {
    fetch: (url, limits, options, network) =>
      fetchImage(url, { ...limits, maxPixels: imageMaxPixels(db) }, options, network),
    url: mediaUrl,
    async download(url, options, network) {
      try {
        return { ok: true, ...(await safeFetch(url, options, network)) };
      } catch (err) {
        return { ok: false, reason: err instanceof FetchRefused ? err.message : 'unreachable' };
      }
    },
    async storeIcon(buffer) {
      try {
        return {
          ok: true,
          file: await storeIcon(config, buffer, 'step-icons', imageMaxPixels(db)),
        };
      } catch (err) {
        if (!(err instanceof ImageRejected)) throw err;
        return { ok: false, message: err.message };
      }
    },
    remove: (file) => deleteMediaFile(config, file),
    // The files a change took away, deleted once it is written.
    removeAll: (files) => files.forEach((file) => deleteMediaFile(config, file)),
    iconLimit: { bytes: ICON_MAX_BYTES, message: ICON_TOO_LARGE },
    // A member's profile picture (profiles/routes.js) by the chat images' rules (image types,
    // the size and megapixel settings) and stored like them: { ok, stored } (processUpload's
    // row: file, thumbFile, mime) or { ok: false, message }. pictureMaxBytes: the size setting
    // now, the upload body's limit.
    async storePicture(buffer) {
      const limits = { maxBytes: uploadLimits(db).maxBytes, maxPixels: imageMaxPixels(db) };
      try {
        return {
          ok: true,
          stored: await processUpload(buffer, 'picture', config, { ...limits, types: IMAGE_TYPES }),
        };
      } catch (err) {
        if (!(err instanceof ImageRejected)) throw err;
        return { ok: false, message: err.message };
      }
    },
    pictureMaxBytes: () => uploadLimits(db).maxBytes,
  };
}
