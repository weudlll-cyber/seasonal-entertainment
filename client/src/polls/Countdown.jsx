// ============================================================
// File:        Countdown.jsx
// Path:        client/src/polls/Countdown.jsx
// Project:     Seasonal Entertainment
// Description: The time left of a poll started in a call (PollCard.jsx; docs/POLLS.md, "Polls in
//              a call"): "1:23 left", counted down from its end time on the server's clock (the
//              kit's useCountdown), "Ending…" at 0 until the list reloads and shows it ended.
//              A timer to screen readers, not read out every second.
// ============================================================

import { useCountdown } from '@seasonal/kit/react';
import { pollClockOffset } from './usePolls.js';

export default function Countdown({ endsAt }) {
  const left = useCountdown(Date.parse(endsAt), pollClockOffset()) ?? 0;
  const text = left
    ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left`
    : 'Ending…';
  return (
    <span role="timer" aria-live="off" className="poll-countdown">
      {text}
    </span>
  );
}
