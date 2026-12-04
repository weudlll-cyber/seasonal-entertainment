// ============================================================
// File:        voiceRules.test.js
// Path:        client/src/chat/voiceRules.test.js
// Project:     Seasonal Entertainment
// Description: The rules of recording a voice message (voiceRules.js): WebM with Opus is
//              preferred and MP4 the fallback, none where neither is recorded; the limits from
//              the site settings (the length in seconds, the file limit in bytes, the warnings
//              one minute before the end and at 90 % of the file); the size at which a recording
//              stops, always short of the file limit; how times read.
// ============================================================

import { describe, expect, it } from 'vitest';
import { clock, minutesText, recorderMime, stopBytes, voiceLimits } from './voiceRules.js';

const recorder = (...types) => ({ isTypeSupported: (type) => types.includes(type) });

describe('the container', () => {
  it('WebM with Opus first, MP4 where that is all there is, none otherwise', () => {
    expect(recorderMime(recorder('audio/mp4', 'audio/webm;codecs=opus'))).toBe(
      'audio/webm;codecs=opus'
    );
    expect(recorderMime(recorder('audio/mp4'))).toBe('audio/mp4');
    expect(recorderMime(recorder('audio/ogg'))).toBeNull();
    expect(recorderMime({})).toBeNull();
  });
});

describe('the limits', () => {
  const settings = { 'chat.voiceMaxMinutes': 20, 'chat.uploadMaxMb': 10 };

  it('come from the settings: length, file, and where the warnings start', () => {
    expect(voiceLimits(settings)).toEqual({
      maxSeconds: 1200,
      fileBytes: 10 * 1024 * 1024,
      warnSeconds: 1140, // one minute before the end
      warnBytes: Math.round(10 * 1024 * 1024 * 0.9),
    });
  });

  it('a recording of a minute or less warns from the start', () => {
    expect(voiceLimits({ ...settings, 'chat.voiceMaxMinutes': 1 }).warnSeconds).toBe(0);
  });

  it('the stop comes short of the file limit by a margin and three pieces', () => {
    const limits = voiceLimits(settings);
    expect(stopBytes(limits, 0)).toBe(limits.fileBytes - 64 * 1024);
    expect(stopBytes(limits, 5000)).toBe(limits.fileBytes - 64 * 1024 - 15_000);
  });
});

describe('how times read', () => {
  it('minutes and seconds, never negative', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(75)).toBe('1:15');
    expect(clock(3725)).toBe('62:05');
    expect(clock(-3)).toBe('0:00');
    expect(clock(59.9)).toBe('0:59');
  });

  it('one minute, many minutes', () => {
    expect(minutesText(1)).toBe('1 minute');
    expect(minutesText(20)).toBe('20 minutes');
  });
});
