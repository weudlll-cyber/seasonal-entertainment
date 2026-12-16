// ============================================================
// File:        VoicePlayer.jsx
// Path:        client/src/chat/VoicePlayer.jsx
// Project:     Seasonal Entertainment
// Description: Plays a voice message in place (docs/CHAT.md, "Voice messages"): a play / pause
//              button, the position as a slider (keyboard: arrow keys skip) and "position /
//              length". Every control is 44 px. The length is the recorder's (a WebM recording
//              carries none; "seconds"), else what the browser finds. One message plays at a
//              time. compact (the embedded chat's low strip, where there is room for the button
//              only): just play / pause. A recording this browser cannot play says so and, where
//              the caller has an address, offers it as a download.
// ============================================================

import { useEffect, useRef, useState } from 'react';
import Icon from '../app/icons.jsx';
import { clock } from './voiceRules.js';
import './VoicePlayer.css';

let playing = null; // the audio element that plays now

// src: the recording's address (a file address, or an object URL of a decrypted one); seconds:
// its length when known; download: an address to offer when it cannot be played.
export default function VoicePlayer({ src, seconds = null, compact = false, download = null }) {
  const audio = useRef(null);
  const [on, setOn] = useState(false);
  const [position, setPosition] = useState(0);
  const [found, setFound] = useState(0); // the length the browser found, when it finds one
  const [failed, setFailed] = useState(false);
  const length = seconds ?? found;

  // Leaving the page's message list (scrolled out, room changed) stops the sound.
  useEffect(() => {
    const element = audio.current;
    return () => {
      element?.pause();
      if (playing === element) playing = null;
    };
  }, []);

  function toggle() {
    const element = audio.current;
    if (!element.paused) return element.pause();
    if (playing && playing !== element) playing.pause();
    playing = element;
    element.play().catch(() => setFailed(true));
  }

  if (failed) {
    return (
      <p className="chat-note chat-voice__failed">
        This voice message cannot be played here.
        {download && (
          <>
            {' '}
            <a className="chat-link-button" href={download} download>
              Download it
            </a>
          </>
        )}
      </p>
    );
  }

  return (
    <div className="chat-voice" role="group" aria-label="Voice message">
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onPlay={() => setOn(true)}
        onPause={() => setOn(false)}
        onEnded={() => {
          setOn(false);
          setPosition(0);
        }}
        onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) =>
          Number.isFinite(e.currentTarget.duration) && setFound(e.currentTarget.duration)
        }
        onError={() => setFailed(true)}
      />
      <button
        type="button"
        className="chat-voice__button"
        aria-label={on ? 'Pause voice message' : 'Play voice message'}
        onClick={toggle}
      >
        <Icon name={on ? 'pause' : 'play'} size={20} />
      </button>
      {!compact && (
        <>
          <input
            type="range"
            className="chat-voice__position"
            aria-label="Position in the voice message"
            aria-valuetext={`${clock(position)} of ${clock(length)}`}
            min={0}
            max={length || 1}
            step={1}
            value={Math.min(position, length || 1)}
            disabled={!length}
            onChange={(e) => {
              audio.current.currentTime = Number(e.target.value);
              setPosition(Number(e.target.value));
            }}
          />
          <span className="chat-voice__time">
            {clock(position)} / {clock(length)}
          </span>
        </>
      )}
    </div>
  );
}
