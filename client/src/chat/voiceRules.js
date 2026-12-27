// ============================================================
// File:        voiceRules.js
// Path:        client/src/chat/voiceRules.js
// Project:     Seasonal Entertainment
// Description: The rules of recording a voice message (docs/CHAT.md, "Voice messages"), apart
//              from the recorder itself: which container this browser records (WebM with Opus,
//              else MP4), the speech bitrate, how long and how large a recording may get and when
//              the member is warned, and how times read. Pure, so they are tested without a
//              microphone (voiceRules.test.js).
// ============================================================

import { MIB } from '@seasonal-entertainment/shared/sizes.js';

// About 4 KB a second: speech needs no more, and a browser that ignores it (Safari) still stays
// far from the file limit for the minutes the setting allows.
export const VOICE_BITRATE = 32_000;

// Preferred first; the server takes exactly these two containers.
const CONTAINERS = ['audio/webm;codecs=opus', 'audio/mp4'];

// Before the file limit the recording stops with room to spare, so it is always accepted: this
// much, and three of the recorder's pieces (the last one arrives after Stop), see stopBytes.
const MARGIN_BYTES = 64 * 1024;
const WARN_SECONDS = 60;
const WARN_SHARE = 0.9;

// The container to record in, or null where this browser records none of them (the recorder is
// then not offered). recorder: MediaRecorder (a parameter for the tests).
export function recorderMime(recorder = globalThis.MediaRecorder) {
  if (typeof recorder?.isTypeSupported !== 'function') return null;
  return CONTAINERS.find((type) => recorder.isTypeSupported(type)) ?? null;
}

// Whether this page can record at all: a recorder, a microphone API (only on https and
// localhost) and a container the server takes.
export const canRecordHere = () =>
  Boolean(globalThis.navigator?.mediaDevices?.getUserMedia) && recorderMime() !== null;

// settings: the public site settings. maxSeconds: the length setting; fileBytes: the largest
// file; warnSeconds / warnBytes: where the warnings start.
export function voiceLimits(settings) {
  const maxSeconds = settings['chat.voiceMaxMinutes'] * 60;
  const fileBytes = settings['chat.uploadMaxMb'] * MIB;
  return {
    maxSeconds,
    fileBytes,
    warnSeconds: Math.max(0, maxSeconds - WARN_SECONDS),
    warnBytes: Math.round(fileBytes * WARN_SHARE),
  };
}

// The size at which the recording stops: the file limit less the margin and three of the largest
// piece the recorder has delivered so far.
export const stopBytes = (limits, biggestPiece) =>
  limits.fileBytes - MARGIN_BYTES - 3 * biggestPiece;

// 75 -> "1:15"; 3725 -> "62:05" (a recording is at most an hour).
export function clock(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export const minutesText = (minutes) => `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
