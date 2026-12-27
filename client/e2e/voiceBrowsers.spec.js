// ============================================================
// File:        voiceBrowsers.spec.js
// Path:        client/e2e/voiceBrowsers.spec.js
// Project:     Seasonal Entertainment
// Description: The voice recorder across browsers (docs/CHAT.md, "Voice messages"): Chromium,
//              Firefox and WebKit each record ten seconds from a fake audio device with the app's
//              own rules (voiceRules.js: its container choice and speech bitrate), and each plays
//              every recording, its own and the other two. What it measures is written to
//              reports/logs/voice-browsers.json: the container each browser makes, the size of
//              the ten seconds and of 20 minutes scaled up from them, and which browser plays
//              which recording. Every recording must be a container the server takes (WebM or
//              MP4); playing in Chromium and Firefox must work for all; WebKit's results are
//              recorded, not asserted (a format that does not play there is an open question, not
//              a conversion). Run by hand: CI installs Chromium only, so this is skipped without
//              SE_VOICE_BROWSERS=1 (browsers: npx playwright install firefox webkit).
// ============================================================

import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, expect, firefox, test, webkit } from '@playwright/test';
import { WEBM_MAGIC } from './fakeMedia.js';
import { DEV_PROXY_URL } from './ports.js';

test.skip(!process.env.SE_VOICE_BROWSERS, 'cross-browser check: set SE_VOICE_BROWSERS=1');

const SECONDS = 10;
const TWENTY_MINUTES = 20 * 60;
// A fake device in each: Chromium by flags, Firefox by preferences, WebKit has its own mock.
// permissions: only Chromium has a microphone permission to grant; the others answer through the fake.
const BROWSERS = {
  chromium: {
    launcher: chromium,
    permissions: ['microphone'],
    options: {
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
    },
  },
  firefox: {
    launcher: firefox,
    permissions: [],
    options: {
      firefoxUserPrefs: {
        'media.navigator.streams.fake': true,
        'media.navigator.permission.disabled': true,
      },
    },
  },
  webkit: { launcher: webkit, permissions: [], options: {} },
};

// In the page: records SECONDS with the app's own container choice and bitrate; returns what
// the recorder said it made and the bytes (base64).
const record = async (seconds) => {
  // Playwright's WebKit build for Windows has no microphone API: said, not failed.
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    return {
      unavailable: `this browser has no ${navigator.mediaDevices?.getUserMedia ? 'MediaRecorder' : 'getUserMedia'}`,
    };
  }
  const rules = await import('/src/chat/voiceRules.js');
  const mimeType = rules.recorderMime();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream, {
    ...(mimeType && { mimeType }),
    audioBitsPerSecond: rules.VOICE_BITRATE,
  });
  const pieces = [];
  recorder.ondataavailable = (event) => pieces.push(event.data);
  const stopped = new Promise((resolve) => {
    recorder.onstop = resolve;
  });
  recorder.start(1000);
  await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
  recorder.stop();
  await stopped;
  for (const track of stream.getTracks()) track.stop();
  const blob = new Blob(pieces, { type: recorder.mimeType });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let at = 0; at < bytes.length; at += 8192) {
    binary += String.fromCharCode(...bytes.subarray(at, at + 8192));
  }
  return {
    asked: mimeType,
    made: recorder.mimeType,
    pieces: pieces.length,
    size: bytes.length,
    base64: btoa(binary),
  };
};

// In the page: plays a recording and says whether the sound moved on.
const play = async ({ base64, type }) => {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const audio = new Audio(URL.createObjectURL(new Blob([bytes], { type })));
  audio.muted = true; // no sound needed, and no autoplay block for a muted element
  const answer = { canPlay: audio.canPlayType(type.split(';')[0]) || 'no' };
  try {
    await audio.play();
    const start = Date.now();
    while (audio.currentTime < 0.5 && Date.now() - start < 6000) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return { ...answer, played: audio.currentTime >= 0.5, position: audio.currentTime };
  } catch (error) {
    return { ...answer, played: false, error: String(error.name ?? error) };
  }
};

const sniff = (base64) => {
  const head = Buffer.from(base64, 'base64').subarray(0, 12);
  if (head.subarray(0, 4).equals(WEBM_MAGIC)) return 'webm';
  if (head.subarray(4, 8).toString('latin1') === 'ftyp') return 'mp4';
  return 'other';
};

test('each browser records a container the server takes, and plays the others', async () => {
  test.setTimeout(300_000);
  const recordings = {};
  const pages = {};
  const launched = [];
  try {
    for (const [name, { launcher, options, permissions }] of Object.entries(BROWSERS)) {
      const browser = await launcher.launch(options);
      launched.push(browser);
      const context = await browser.newContext({ permissions });
      pages[name] = await context.newPage();
      // The dev server's origin: a secure context (127.0.0.1), and the app's own source.
      await pages[name].goto(DEV_PROXY_URL);
    }
    for (const name of Object.keys(BROWSERS)) {
      recordings[name] = await pages[name].evaluate(record, SECONDS);
    }
    const results = {};
    for (const [name, made] of Object.entries(recordings)) {
      if (made.unavailable) {
        results[name] = { cannotRecord: made.unavailable, playedBy: {} };
        continue;
      }
      // The size of a long recording from the shortened run: the header is no part of the rate.
      const rate = made.size / SECONDS;
      results[name] = {
        container: sniff(made.base64),
        recorderType: made.made,
        askedFor: made.asked,
        pieces: made.pieces,
        bytesIn10s: made.size,
        bytesPerSecond: Math.round(rate),
        kbitPerSecond: Math.round((rate * 8) / 1000),
        mbIn20Minutes: Number(((rate * TWENTY_MINUTES) / (1024 * 1024)).toFixed(2)),
        playedBy: {},
      };
    }
    for (const player of Object.keys(BROWSERS)) {
      for (const [from, made] of Object.entries(recordings)) {
        if (made.unavailable) continue;
        results[from].playedBy[player] = await pages[player].evaluate(play, {
          base64: made.base64,
          type: made.made,
        });
      }
    }
    mkdirSync('reports/logs', { recursive: true });
    writeFileSync('reports/logs/voice-browsers.json', JSON.stringify(results, null, 2));
    console.log(JSON.stringify(results, null, 2));

    for (const [name, result] of Object.entries(results)) {
      if (result.cannotRecord) continue; // reported in the file, not asserted (WebKit on Windows)
      expect(['webm', 'mp4'], `${name} records a container the server takes`).toContain(
        result.container
      );
      expect(result.mbIn20Minutes, `${name}: 20 minutes fit the 10 MB file limit`).toBeLessThan(10);
    }
    // Chromium and Firefox play every recording that is WebM.
    for (const player of ['chromium', 'firefox']) {
      for (const [from, result] of Object.entries(results)) {
        if (result.container === 'webm') {
          expect(
            result.playedBy[player].played,
            `${player} plays the ${from} recording (${result.container})`
          ).toBe(true);
        }
      }
    }
  } finally {
    await Promise.all(launched.map((browser) => browser.close()));
  }
});
