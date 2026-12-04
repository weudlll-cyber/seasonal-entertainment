// ============================================================
// File:        voiceLevel.js
// Path:        client/src/chat/voiceLevel.js
// Project:     Seasonal Entertainment
// Description: The input level of a voice recording (docs/CHAT.md, "Voice messages", "Level
//              meter"; decided 2026-12-04): one AnalyserNode on the recorder's own stream (no
//              second microphone request) read about 18 times a second, smoothed for the bar, and
//              a "silent" flag once nothing but silence came in for 3 seconds. It only measures:
//              the recording is never changed by it. openLevelMeter() returns a closer that ends
//              the loop and the audio context, called whenever the recording ends. Where the
//              browser has no Web Audio there is no meter (null) and the recording is unaffected.
// ============================================================

// About 18 readings a second: smooth enough to read, little work for the page.
export const READ_EVERY_MS = 55;
// Below this RMS (of samples between -1 and 1) nothing is coming in: a quiet room is about 0.002,
// the faintest speech well above 0.01.
export const SILENCE_RMS = 0.004;
export const SILENCE_AFTER_MS = 3000;
// The bar falls by this share of its height per reading and rises at once, so it does not flicker.
const FALL = 0.82;

// Root mean square of one time-domain reading (bytes, 128 = silence).
export function rmsOf(bytes) {
  let sum = 0;
  for (const byte of bytes) sum += ((byte - 128) / 128) ** 2;
  return Math.sqrt(sum / (bytes.length || 1));
}

// The bar's height (0..1) for an RMS: a square root, so that quiet speech still moves it.
export const barOf = (rms) => Math.min(1, Math.sqrt(rms) * 1.8);

// Turns readings into { level, silent }: the smoothed bar, and whether the input has been silent
// for SILENCE_AFTER_MS (gone with the first sound).
export class LevelTracker {
  level = 0;
  silent = false;
  #quietSince = null;

  read(rms, now) {
    this.level = Math.max(barOf(rms), this.level * FALL);
    if (rms >= SILENCE_RMS) {
      this.#quietSince = null;
      this.silent = false;
    } else {
      this.#quietSince ??= now;
      this.silent = now - this.#quietSince >= SILENCE_AFTER_MS;
    }
    return { level: this.level, silent: this.silent };
  }
}

// stream: the recorder's MediaStream; onChange({ level, silent }) is called at each reading.
// Returns the function that closes the meter, or null where there is no Web Audio.
export function openLevelMeter(stream, onChange) {
  const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Context) return null;
  let context;
  try {
    context = new Context();
  } catch {
    return null;
  }
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  const source = context.createMediaStreamSource(stream);
  source.connect(analyser); // not to the speakers: it is only measured
  // A context made outside a click may start suspended; the click that began the recording is
  // still recent, and a refusal only means no meter.
  Promise.resolve(context.resume?.()).catch(() => {});
  const samples = new Uint8Array(analyser.fftSize);
  const tracker = new LevelTracker();
  let frame = null;
  let last = -Infinity;
  const loop = (now) => {
    frame = requestAnimationFrame(loop);
    if (now - last < READ_EVERY_MS) return;
    last = now;
    analyser.getByteTimeDomainData(samples);
    onChange(tracker.read(rmsOf(samples), now));
  };
  frame = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(frame);
    source.disconnect();
    Promise.resolve(context.close?.()).catch(() => {});
  };
}
