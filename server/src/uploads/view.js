// ============================================================
// File:        view.js
// Path:        server/src/uploads/view.js
// Project:     Seasonal Entertainment
// Description: What the client sees of an uploaded chat file: its display name, size and the
//              URLs it is fetched from. Every URL goes through the access check in routes.js;
//              uploaded files are never served from the public /media folder.
// ============================================================

// What a file has to offer, by kind: variant -> [the answer's URL field, the upload's file field].
// An image: a thumbnail for the chat and the full (metadata-free) image behind a click. A PDF: a
// download. A voice message: the audio, played in place.
const VARIANTS = {
  image: { thumb: ['thumbUrl', 'thumbFile'], full: ['url', 'file'] },
  pdf: { download: ['downloadUrl', 'file'] },
  voice: { audio: ['audioUrl', 'file'] },
};

// The stored file (a name in the media folder) behind a variant of this upload, or null when its
// kind has no such variant.
export function variantFile(upload, variant) {
  const field = Object.hasOwn(VARIANTS[upload.kind] ?? {}, variant)
    ? VARIANTS[upload.kind][variant][1]
    : null;
  return (field && upload[field]) || null;
}

// { thumbUrl, url } (images), { downloadUrl } (PDFs) or { audioUrl } (voice) of an upload;
// query(variant) is added after each address (an embed token's signed link).
export function fileUrls(upload, query = () => '') {
  return Object.fromEntries(
    Object.entries(VARIANTS[upload.kind]).map(([variant, [name]]) => [
      name,
      `/api/chat/files/${upload.id}/${variant}${query(variant)}`,
    ])
  );
}

// A voice message also has its length (the recorder's, a WebM file carries none). A removed
// file is just { removed: true }.
export function fileView(upload) {
  if (!upload.file) return { removed: true };
  const view = { id: upload.id, kind: upload.kind, name: upload.name, bytes: upload.bytes };
  const own =
    upload.kind === 'voice'
      ? { seconds: upload.seconds }
      : upload.kind === 'image'
        ? { width: upload.width, height: upload.height }
        : {};
  return { ...view, ...own, ...fileUrls(upload) };
}
