// ============================================================
// File:        trackCheck.js
// Path:        server/src/media/trackCheck.js
// Project:     Seasonal Entertainment
// Description: Tells from a WebM or MP4 recording's own track list whether it carries a video
//              track (decided 2026-12-02: a voice message is audio only, so a video sent as one
//              is refused). Reads only the container's index (WebM: Segment > Tracks > TrackEntry
//              > TrackType; MP4: moov > trak > mdia > hdlr), never the media data, so a file costs
//              a few small reads and no decoder or dependency. A file whose index cannot be read
//              has no video track found: the route's other checks (container, size, length claim)
//              still apply to it.
// ============================================================

// EBML element IDs (WebM) and the TrackType value of a video track.
const SEGMENT = 0x18538067;
const TRACKS = 0x1654ae6b;
const TRACK_ENTRY = 0xae;
const TRACK_TYPE = 0x83;
const CLUSTER = 0x1f43b675;
const TYPE_VIDEO = 1;

// One EBML variable-length integer at pos. An ID keeps its length marker bit; a size drops it,
// and all-ones means "unknown size" (value null; a live recorder writes the Segment so).
function vint(buffer, pos, isId) {
  const first = buffer[pos];
  if (!first) return null;
  const length = Math.clz32(first) - 23;
  if (length > (isId ? 4 : 8) || pos + length > buffer.length) return null;
  const mask = 0xff >> length;
  let value = isId ? first : first & mask;
  let ones = (first & mask) === mask;
  for (let i = 1; i < length; i++) {
    value = value * 256 + buffer[pos + i];
    ones = ones && buffer[pos + i] === 0xff;
  }
  return { value: !isId && ones ? null : value, length };
}

// The elements between start and end, each { id, from, to }; stops at anything unreadable.
function* ebmlElements(buffer, start, end) {
  let pos = start;
  while (pos < end) {
    const id = vint(buffer, pos, true);
    const size = id && vint(buffer, pos + id.length, false);
    if (!size) return;
    const from = pos + id.length + size.length;
    const to = size.value === null ? end : Math.min(from + size.value, end);
    yield { id: id.value, from, to };
    pos = to;
  }
}

function webmHasVideo(buffer) {
  for (const top of ebmlElements(buffer, 0, buffer.length)) {
    if (top.id !== SEGMENT) continue;
    for (const part of ebmlElements(buffer, top.from, top.to)) {
      if (part.id === CLUSTER) return false; // the tracks come before the first cluster
      if (part.id !== TRACKS) continue;
      for (const entry of ebmlElements(buffer, part.from, part.to)) {
        if (entry.id !== TRACK_ENTRY) continue;
        for (const field of ebmlElements(buffer, entry.from, entry.to)) {
          if (field.id === TRACK_TYPE && buffer[field.to - 1] === TYPE_VIDEO) return true;
        }
      }
    }
  }
  return false;
}

// The boxes between start and end, each { type, from, to }; stops at anything unreadable.
function* mp4Boxes(buffer, start, end) {
  let pos = start;
  while (pos + 8 <= end) {
    const size32 = buffer.readUInt32BE(pos);
    const wide = size32 === 1; // a 64-bit size follows the type
    const header = wide ? 16 : 8;
    if (wide && pos + header > end) return;
    const size = wide ? Number(buffer.readBigUInt64BE(pos + 8)) : size32 || end - pos;
    if (size < header) return;
    const to = Math.min(pos + size, end);
    yield { type: buffer.toString('latin1', pos + 4, pos + 8), from: pos + header, to };
    pos = to;
  }
}

function mp4HasVideo(buffer) {
  for (const moov of mp4Boxes(buffer, 0, buffer.length)) {
    if (moov.type !== 'moov') continue;
    for (const trak of mp4Boxes(buffer, moov.from, moov.to)) {
      if (trak.type !== 'trak') continue;
      for (const mdia of mp4Boxes(buffer, trak.from, trak.to)) {
        if (mdia.type !== 'mdia') continue;
        for (const hdlr of mp4Boxes(buffer, mdia.from, mdia.to)) {
          // hdlr: version and flags (4), pre-defined (4), then the handler type: "vide" is video.
          if (
            hdlr.type === 'hdlr' &&
            buffer.toString('latin1', hdlr.from + 8, hdlr.from + 12) === 'vide'
          ) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

// type: 'webm' or 'mp4' (sniffFileType). buffer must be a Buffer.
export function hasVideoTrack(buffer, type) {
  return type === 'webm' ? webmHasVideo(buffer) : mp4HasVideo(buffer);
}
