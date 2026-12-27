// ============================================================
// File:        voiceDraft.js
// Path:        client/src/chat/voiceDraft.js
// Project:     Seasonal Entertainment
// Description: The voice message being made in one place (a room, a conversation), outside React
//              so that closing the drawer or changing room never loses it (decided 2026-12-02: a
//              recording is never lost, and reaching a limit is never an error). One VoiceDraft
//              per scope walks idle -> recording -> review (stopped: play, send or discard) ->
//              sending -> failed (still here, with Retry) and back to idle once it was sent or
//              discarded. It records with MediaRecorder at a speech bitrate, counts time and size,
//              warns one minute before the longest length and at 90 % of the file limit, and at
//              the length or just before the file limit stops by itself and keeps the recording
//              whole, exactly as after Stop. While recording it also reads the input level from the
//              same stream (voiceLevel.js) for the panel's meter and silence hint, and closes that
//              reading wherever the recording ends. While any draft holds a recording, leaving
//              the page asks first. useVoiceDraft.js subscribes React to it; voiceRules.js has the
//              rules.
// ============================================================

import { openLevelMeter } from './voiceLevel.js';
import { VOICE_BITRATE, minutesText, recorderMime, stopBytes } from './voiceRules.js';

// Typed wide: the status literal would otherwise be the only value the checker knows.
/** @type {Readonly<{ status: string, [field: string]: any }>} */
const IDLE = Object.freeze({
  status: 'idle', // idle | recording | review | sending | failed
  seconds: 0,
  bytes: 0,
  blob: null,
  url: null, // the recording to play, an object URL
  warning: null, // said while recording
  note: null, // said after a recording stopped by itself
  error: null,
  metered: false, // whether an input level is read (a browser without Web Audio has none)
  level: 0, // the smoothed input level, 0..1, while recording
  silent: false, // nothing but silence has come in for a few seconds
});

const TICK_MS = 250;
// After this many failed deliveries the stored upload is dropped and made again (it may expire).
const DELIVERIES_BEFORE_REUPLOAD = 2;
const MESSAGES = {
  NotAllowedError:
    'The microphone is blocked. Allow it for this site in the browser, then try again.',
  NotFoundError: 'No microphone was found.',
};

const drafts = new Map(); // scope -> VoiceDraft
let unloadGuard = null;

// Leaving the page (reload, close, another address) while a recording is unsent asks first; the
// guard is there only while some draft holds one.
function guardLeaving() {
  const holding = [...drafts.values()].some((draft) => draft.state.status !== 'idle');
  if (holding && !unloadGuard) {
    unloadGuard = (event) => event.preventDefault();
    window.addEventListener('beforeunload', unloadGuard);
  } else if (!holding && unloadGuard) {
    window.removeEventListener('beforeunload', unloadGuard);
    unloadGuard = null;
  }
}

class VoiceDraft {
  state = IDLE;
  #listeners = new Set();
  #recorder = null;
  #stream = null;
  #chunks = [];
  #biggest = 0;
  #startedAt = 0;
  #timer = null;
  #closeMeter = null; // ends the level reading and its audio context
  #limits = null;
  #reason = null; // why the recorder is being stopped: stop | length | size | cancel | left
  #uploaded = null; // the stored upload, once there (a retry does not upload twice)
  #deliveryFailures = 0;
  #starting = false; // the microphone prompt is open

  subscribe = (listener) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  getSnapshot = () => this.state;

  #set(changes) {
    this.state = { ...this.state, ...changes };
    guardLeaving();
    for (const listener of this.#listeners) listener();
  }

  // limits: voiceLimits(settings). A refused microphone says why and stays idle.
  async start(limits) {
    // A second start during the microphone prompt would open a second, never-closed stream.
    if (this.state.status !== 'idle' || this.#starting) return;
    this.#limits = limits;
    let stream;
    this.#starting = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      this.#set({ ...IDLE, error: MESSAGES[err?.name] ?? 'The microphone could not be used.' });
      return;
    } finally {
      this.#starting = false;
    }
    const mimeType = recorderMime();
    const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: VOICE_BITRATE });
    this.#recorder = recorder;
    this.#stream = stream;
    this.#chunks = [];
    this.#biggest = 0;
    this.#reason = null;
    recorder.ondataavailable = (event) => this.#piece(event.data);
    recorder.onstop = () => this.#stopped();
    this.#startedAt = Date.now();
    recorder.start(1000); // a piece a second: the size is known as it grows
    this.#timer = setInterval(() => this.#tick(), TICK_MS);
    // The same stream, so the member is not asked for the microphone twice.
    this.#closeMeter = openLevelMeter(stream, ({ level, silent }) => this.#set({ level, silent }));
    this.#set({ ...IDLE, status: 'recording', metered: this.#closeMeter !== null });
  }

  #piece(data) {
    if (!data?.size) return;
    this.#chunks.push(data);
    this.#biggest = Math.max(this.#biggest, data.size);
    const bytes = this.state.bytes + data.size;
    const limits = this.#limits;
    const warning =
      bytes >= limits.warnBytes
        ? 'The recording is nearly as large as a file may be. It stops soon and stays here to send.'
        : this.state.warning;
    this.#set({ bytes, warning });
    if (bytes >= stopBytes(limits, this.#biggest)) this.#end('size');
  }

  #tick() {
    const seconds = Math.min(
      Math.floor((Date.now() - this.#startedAt) / 1000),
      this.#limits.maxSeconds
    );
    const left = this.#limits.maxSeconds - seconds;
    // The size warning, once it shows, is not replaced by the shorter length one.
    const warning =
      this.state.warning ??
      (seconds >= this.#limits.warnSeconds
        ? `One minute left: the recording stops at ${minutesText(this.#limits.maxSeconds / 60)} and stays here to send.`
        : null);
    if (seconds !== this.state.seconds || warning !== this.state.warning) {
      this.#set({ seconds, warning });
    }
    if (left <= 0) this.#end('length');
  }

  // Stops the recorder; #stopped then builds the recording (or drops it for 'cancel').
  #end(reason) {
    if (!this.#recorder || this.#recorder.state === 'inactive' || this.#reason) return;
    this.#reason = reason;
    this.#recorder.stop();
  }

  stop() {
    this.#end('stop');
  }

  cancel() {
    this.#end('cancel');
  }

  // The panel went away while recording: the recording is stopped and kept whole.
  leave() {
    this.#end('left');
  }

  #stopped() {
    clearInterval(this.#timer);
    // Whatever ended the recording (Stop, a limit, Cancel, the panel going away): no reading or
    // audio context stays behind.
    this.#closeMeter?.();
    this.#closeMeter = null;
    for (const track of this.#stream?.getTracks() ?? []) track.stop();
    const reason = this.#reason;
    const type = this.#recorder.mimeType || recorderMime() || 'audio/webm';
    const blob = new Blob(this.#chunks, { type });
    const seconds = Math.max(
      1,
      Math.min(Math.round((Date.now() - this.#startedAt) / 1000), this.#limits.maxSeconds)
    );
    this.#recorder = null;
    this.#stream = null;
    this.#chunks = [];
    if (reason === 'cancel') return this.#set(IDLE);
    if (blob.size === 0) return this.#set({ ...IDLE, error: 'Nothing was recorded.' });
    const note =
      reason === 'length'
        ? `The longest length (${minutesText(this.#limits.maxSeconds / 60)}) was reached. The recording is kept: play it, then send or discard it.`
        : reason === 'size'
          ? 'The recording reached the largest size a file may have and stopped. It is kept: play it, then send or discard it.'
          : null;
    this.#set({
      ...IDLE,
      status: 'review',
      seconds,
      bytes: blob.size,
      blob,
      url: URL.createObjectURL(blob),
      note,
    });
  }

  // Uploads the recording (once) and hands the stored upload to deliver, which sends the message
  // and answers whether it went out. Any failure keeps the recording and says so: Retry calls
  // this again. A second failed delivery uploads afresh next time (a pending upload expires).
  // upload(blob, seconds): the room's or the conversation's way of uploading.
  async send(upload, deliver) {
    const { status, blob, seconds } = this.state;
    if (status !== 'review' && status !== 'failed') return;
    this.#set({ status: 'sending', error: null, note: null });
    try {
      this.#uploaded ??= await upload(blob, seconds);
      if (!(await deliver(this.#uploaded))) {
        this.#deliveryFailures += 1;
        if (this.#deliveryFailures >= DELIVERIES_BEFORE_REUPLOAD) this.#uploaded = null;
        throw new Error('The message could not be sent.');
      }
    } catch (err) {
      this.#set({
        status: 'failed',
        error: `${err.message} Your recording is kept: try again, or discard it.`,
      });
      return;
    }
    this.discard();
  }

  // The member's own choice (or a sent message): the recording goes.
  discard() {
    if (this.state.url) URL.revokeObjectURL(this.state.url);
    this.#uploaded = null;
    this.#deliveryFailures = 0;
    this.#set(IDLE);
  }
}

// The draft of one scope ("room:general", "direct:12"), made on first use.
export function voiceDraft(scope) {
  if (!drafts.has(scope)) drafts.set(scope, new VoiceDraft());
  return drafts.get(scope);
}

// For the tests: every draft gone, the guard off.
export function forgetVoiceDrafts() {
  for (const draft of drafts.values()) draft.discard();
  drafts.clear();
  guardLeaving();
}
