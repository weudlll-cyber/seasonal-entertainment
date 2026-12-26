// ============================================================
// File:        NextCallCard.jsx
// Path:        client/src/pages/NextCallCard.jsx
// Project:     Seasonal Entertainment
// Description: The home page's "Next call" box (docs/DESIGN.md, "Home"), with the play-button
//              quarter: from the same GET /api/calls answer as the Calls page — a live call
//              first ("Live now" and "Listen", guests too), else the next planned one (its title
//              wrapped, never cut — clamped only after 2 lines, the full title as the link's name
//              and tooltip; the link a 44 px tap target however short the title; local date and
//              time; "Add to calendar" and the member's reminder:
//              CallActions.jsx). With neither the box is not shown, and the fair-price box takes
//              its column (homeBottomRow.css).
// ============================================================

import { Link } from 'react-router';
import { formatWhen } from '../app/dates.js';
import { QUARTERS } from '../brand/brand.js';
import CallActions from '../calls/CallActions.jsx';
import { nextCallOf } from '../calls/useCalls.js';
import { Wash } from './homeCards.jsx';

// calls: the /api/calls answer ({ configured, calls, reminders }), or null while loading or
// failed. Nothing at all while calls are not set up or none is live or planned. timeZone: the
// viewer's (LandingPage).
export default function NextCallCard({ calls, timeZone }) {
  const call = nextCallOf(calls);
  if (!call) return null;
  const live = call.status === 'live' ? call : null;
  const next = live ? null : call;
  return (
    <section className="card home__card home__next-call" aria-label="Next call">
      <Wash src={QUARTERS.calls} />
      <p className="home__eyebrow">{live ? 'Live now' : 'Next call'}</p>
      {live && (
        <>
          <h2 className="home__call-title">
            <span className="home__call-text two-lines" title={live.title}>
              {live.title}
            </span>
          </h2>
          <p className="home__actions">
            <Link
              className="button"
              to={`/calls/${live.id}`}
              aria-label={`Listen to ${live.title}`}
            >
              Listen
            </Link>
          </p>
        </>
      )}
      {!live && (
        <>
          <h2 className="home__call-title">
            {/* Wraps, clamped after 2 lines: the full title is the link's name and tooltip. */}
            <Link
              className="home__call-link"
              to={`/calls/${next.id}`}
              aria-label={next.title}
              title={next.title}
            >
              <span className="home__call-text two-lines">{next.title}</span>
            </Link>
          </h2>
          <p className="home__text">
            {next.scheduledFor
              ? formatWhen(next.scheduledFor, timeZone)
              : 'The time is not set yet.'}
          </p>
          <CallActions call={next} reminded={calls.reminders?.includes(next.id)} compact />
        </>
      )}
    </section>
  );
}
