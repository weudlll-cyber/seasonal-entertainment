// ============================================================
// File:        mp4Duration.js
// Path:        server/src/calls/mp4Duration.js
// Project:     Seasonal Entertainment
// Description: The playing length of a recorded MP4 file (docs/CALLS.md, "Recording"), read
//              from the file itself: its movie header ("mvhd" inside "moov") holds a time scale
//              and a duration. Only box headers are read on the way, never the media data, so a
//              long recording costs a few small reads. null when the file is missing or not a
//              complete MP4 (still being written, broken, cut off inside a box header or too
//              short a movie header): then no length is shown; it never throws and never reads
//              more than the file holds.
// ============================================================

import { closeSync, fstatSync, openSync, readSync } from 'node:fs';

const HEADER = 8; // size (4) + type (4)

// `length` bytes at `position`, or null when the file has fewer there. Callers keep
// position + length within the file's size, so no read allocates more than the file holds.
function readAt(fd, position, length) {
  const buffer = Buffer.alloc(length);
  const read = readSync(fd, buffer, 0, length, position);
  return read === length ? buffer : null;
}

// The duration in whole seconds from an "mvhd" box's content (version 0 or 1), or null when
// the box is too short to hold the fields.
function fromMovieHeader(mvhd) {
  const version = mvhd[0];
  if (mvhd.length < (version === 1 ? 32 : 20)) return null;
  const timescale = version === 1 ? mvhd.readUInt32BE(20) : mvhd.readUInt32BE(12);
  const duration = version === 1 ? Number(mvhd.readBigUInt64BE(24)) : mvhd.readUInt32BE(16);
  return timescale > 0 ? Math.round(duration / timescale) : null;
}

// The child box of `type` within `box` (the content of a container box), or null.
function child(box, type) {
  for (let at = 0; at + HEADER <= box.length;) {
    const size = box.readUInt32BE(at);
    if (size < HEADER) return null;
    if (box.toString('latin1', at + 4, at + 8) === type)
      return box.subarray(at + HEADER, at + size);
    at += size;
  }
  return null;
}

export function mp4Duration(file) {
  let fd;
  try {
    fd = openSync(file, 'r');
  } catch {
    return null;
  }
  try {
    const end = fstatSync(fd).size;
    // The top-level boxes, header by header, until the movie box.
    for (let at = 0; at + HEADER <= end;) {
      const header = readAt(fd, at, HEADER);
      if (!header) return null;
      let size = header.readUInt32BE(0);
      let skip = HEADER;
      if (size === 1) {
        const big = readAt(fd, at + HEADER, 8); // a 64-bit size follows; null when cut off
        if (!big) return null;
        size = Number(big.readBigUInt64BE(0));
        skip += 8;
      } else if (size === 0) {
        size = end - at; // the last box, up to the end of the file
      }
      if (size < skip || at + size > end) return null;
      if (header.toString('latin1', 4, 8) === 'moov') {
        const moov = readAt(fd, at + skip, size - skip); // within the file: size is checked above
        const mvhd = moov && child(moov, 'mvhd');
        return mvhd ? fromMovieHeader(mvhd) : null;
      }
      at += size;
    }
    return null;
  } catch {
    return null; // a read that fails (the file vanished, an I/O error) is no length either
  } finally {
    closeSync(fd);
  }
}
