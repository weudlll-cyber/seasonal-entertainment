// ============================================================
// File:        voiceLevel.test.js
// Path:        client/src/chat/voiceLevel.test.js
// Project:     Seasonal Entertainment
// Description: The input level of a voice recording (voiceLevel.js) with a fake analyser: the
//              reading rate, the smoothing, the silence flag after 3 seconds and its end with the
//              first sound, the closer that ends the loop and the audio context, and a browser
//              without Web Audio (no meter, nothing thrown).
// ============================================================

import { afterEach, describe, expect, it, vi } from 'vitest';
import { installFakeAudio } from '../test/fakeRecorder.js';
import {
  LevelTracker,
  READ_EVERY_MS,
  SILENCE_AFTER_MS,
  openLevelMeter,
  rmsOf,
} from './voiceLevel.js';

afterEach(() => vi.unstubAllGlobals());

describe('measuring', () => {
  it('reads the RMS of a time-domain reading (128 is silence)', () => {
    expect(rmsOf(new Uint8Array([128, 128, 128]))).toBe(0);
    expect(rmsOf(new Uint8Array([192, 64]))).toBeCloseTo(0.5);
  });

  it('rises at once and falls slowly, so the bar does not flicker', () => {
    const tracker = new LevelTracker();
    const loud = tracker.read(0.2, 0).level;
    const next = tracker.read(0, 55).level;
    expect(loud).toBeGreaterThan(0.5);
    expect(next).toBeLessThan(loud);
    expect(next).toBeGreaterThan(loud * 0.5);
  });

  it('is silent after 3 seconds of nothing, and not before; a sound ends it', () => {
    const tracker = new LevelTracker();
    expect(tracker.read(0, 0).silent).toBe(false);
    expect(tracker.read(0.001, SILENCE_AFTER_MS - 1).silent).toBe(false);
    expect(tracker.read(0.001, SILENCE_AFTER_MS).silent).toBe(true);
    expect(tracker.read(0.1, SILENCE_AFTER_MS + 100).silent).toBe(false);
    // The 3 seconds start again from the next quiet reading.
    expect(tracker.read(0, SILENCE_AFTER_MS + 200).silent).toBe(false);
  });
});

describe('the meter on a stream', () => {
  it('reads about 18 times a second, only from the one stream, and closes everything', () => {
    const audio = installFakeAudio();
    const readings = [];
    const close = openLevelMeter({}, (reading) => readings.push(reading));
    audio.sound(0.2);
    audio.frame(1000);
    audio.frame(1000 + READ_EVERY_MS / 2); // too soon: not read
    audio.frame(1000 + READ_EVERY_MS);
    expect(readings).toHaveLength(2);
    expect(readings[0].level).toBeGreaterThan(0.5);
    expect(audio.contexts).toHaveLength(1);

    close();
    expect(audio.contexts[0].closed).toBe(true);
    expect(audio.contexts[0].disconnected).toBe(true);
    audio.frame(5000); // the loop is gone
    expect(readings).toHaveLength(2);
  });

  it('has no meter where the browser has no Web Audio', () => {
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('webkitAudioContext', undefined);
    expect(openLevelMeter({}, () => {})).toBeNull();
  });
});
