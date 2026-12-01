// ============================================================
// File:        fakeRecorder.js
// Path:        client/src/test/fakeRecorder.js
// Project:     Seasonal Entertainment
// Description: A stand-in for the browser's microphone and MediaRecorder (jsdom has neither),
//              for the voice message tests: getUserMedia answers a stream whose tracks can be
//              seen stopping, or is refused with a named error; a recorder is told what to
//              deliver ("emit") and, as the real one does, delivers its last piece and then says
//              it stopped. No sound anywhere: the "recording" is bytes made up by the test.
// ============================================================

import { vi } from 'vitest';

export const recorders = [];

class FakeMediaRecorder {
  static isTypeSupported = (type) => FakeMediaRecorder.types.includes(type);
  static types = ['audio/webm;codecs=opus', 'audio/mp4'];

  constructor(stream, options) {
    this.stream = stream;
    this.options = options;
    this.mimeType = options.mimeType;
    this.state = 'inactive';
    recorders.push(this);
  }

  start(timeslice) {
    this.state = 'recording';
    this.timeslice = timeslice;
  }

  // The next piece of the recording: `bytes` long.
  emit(bytes) {
    this.ondataavailable({ data: new Blob([new Uint8Array(bytes)]) });
  }

  stop() {
    this.state = 'inactive';
    this.emit(50); // the real recorder hands over what it still holds, then says "stop"
    this.onstop();
  }
}

// Installs the fakes. Returns { tracks (the stopped-track spy), refuse(name) (the next
// getUserMedia fails with this error name), types(list) (the containers this browser records) }.
export function installFakeRecorder() {
  recorders.length = 0;
  FakeMediaRecorder.types = ['audio/webm;codecs=opus', 'audio/mp4'];
  const stopTrack = vi.fn();
  let refusal = null;
  const getUserMedia = vi.fn(async () => {
    if (refusal) throw Object.assign(new Error('refused'), { name: refusal });
    return { getTracks: () => [{ stop: stopTrack }] };
  });
  vi.stubGlobal('MediaRecorder', FakeMediaRecorder);
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
  // jsdom has no object URLs.
  URL.createObjectURL = vi.fn(() => 'blob:recording');
  URL.revokeObjectURL = vi.fn();
  return {
    stopTrack,
    getUserMedia,
    refuse: (name) => {
      refusal = name;
    },
    types: (list) => {
      FakeMediaRecorder.types = list;
    },
  };
}
