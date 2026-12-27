// ============================================================
// File:        useRecordingConsent.js
// Path:        client/src/calls/useRecordingConsent.js
// Project:     Seasonal Entertainment
// Description: The recording parts of a call's connection (useCallRoom.js, docs/CALLS.md,
//              "Recording"): the question "I understand this call is being recorded" that
//              joining, or turning on the microphone, camera or a screen share while a recording
//              runs, waits for (useRecordingConsent), and the banner for a recording that starts
//              while the member is in the call (useRecordingNotice).
// ============================================================

import { useEffect, useRef, useState } from 'react';

// isRecording: () => whether the room's recording runs now. ask(run): wait for the member's yes,
// then run; confirm / decline: the member's answer; sending(turningOn, work): runs work, or asks
// first when turning something on that is sent while a recording runs and the member has not
// confirmed it in this call yet; confirmed(): the member confirmed it (the server took the join).
export function useRecordingConsent(isRecording) {
  // A step waiting for the member's yes: { run } or null.
  const [pending, setPending] = useState(null);
  const consented = useRef(false); // this member confirmed it in this call already
  const ask = (run) => setPending({ run });
  return {
    waiting: Boolean(pending),
    ask,
    confirmed: () => {
      consented.current = true;
    },
    confirm: async () => {
      const step = pending;
      setPending(null);
      await step?.run();
    },
    decline: () => setPending(null),
    sending: (turningOn, work) => {
      if (turningOn && isRecording() && !consented.current) {
        ask(async () => {
          consented.current = true;
          await work();
        });
        return undefined;
      }
      return work();
    },
  };
}

// A recording that starts while this member is in the call: its banner, once per start.
// joined: the member is in the call; recording: it is being recorded.
export function useRecordingNotice(joined, recording) {
  const [shown, setShown] = useState(false);
  const wasRecording = useRef(null);
  useEffect(() => {
    if (!joined) {
      wasRecording.current = null;
      return;
    }
    if (wasRecording.current === false && recording) setShown(true);
    if (!recording) setShown(false);
    wasRecording.current = recording;
  }, [joined, recording]);
  return [shown, () => setShown(false)];
}
