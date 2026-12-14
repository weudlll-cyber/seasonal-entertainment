// ============================================================
// File:        LandingPage.jsx
// Path:        client/src/pages/LandingPage.jsx
// Project:     Seasonal Entertainment
// Description: Home in the SE style (docs/DESIGN.md, "Home"): the night-blue banner with the
//              emblem, the lettering and the greeting (with the username when signed in; for
//              guests "New here? Start here" beside it) and the season clock (SeasonClock.jsx;
//              both can be switched off: the "Home" site settings),
//              then
//              a grid that fits the main column at 1280 x 720 without scrolling: the featured
//              game and "Up next": the next two of the event bot's occurrences (/api/bot-events)
//              and the site's live and planned calls (shared/callEntries.js) in time order (a call
//              linked to a listed bot event rides on it: "Listen on this site"), beside them
//              the newest open poll while there is one (HomePollCard.jsx), the four
//              season price tiles (/api/prices, docs/BOTS.md), then Community (live:
//              CommunityCard.jsx), the next call (only when one is live or planned:
//              NextCallCard.jsx; else the fair-price box takes its column) and the way to the
//              fair prices and charts (homeCards.jsx). Calls: /api/calls, as the Calls page
//              (useCalls.js). Real data only.
// ============================================================

import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api/http.js';
import { deviceZone } from '../app/dates.js';
import { withCalls } from '@seasonal-entertainment/shared/callEntries.js';
import { useCalls } from '../calls/useCalls.js';
import { useSession } from '../session/SessionContext.jsx';
import { EMBLEM } from '../brand/brand.js';
import CommunityCard from './CommunityCard.jsx';
import { FairPriceCard, FeaturedGameCard, PriceTiles, UpNextCard } from './homeCards.jsx';
import HomePollCard from './HomePollCard.jsx';
import NextCallCard from './NextCallCard.jsx';
import SeasonClock from './SeasonClock.jsx';
import '../brand/seasonPattern.css';
import './homeBanner.css';
import './homeEvents.css';
import './LandingPage.css';
import './homeBottomRow.css';

const HOUR_MS = 60 * 60_000;
const UP_NEXT_COUNT = 2;

// The seven days "Up next" covers, from the full hour, so every visitor in that hour asks the
// bot the same (server-cached) question.
function upNextRange() {
  const from = Math.floor(Date.now() / HOUR_MS) * HOUR_MS;
  return { from, to: from + 7 * 24 * HOUR_MS };
}

// The event bot's occurrences in the window that still take place: { connected, next }.
async function upNext({ from, to }) {
  const now = Date.now();
  const data = await api(`/bot-events?from=${from}&to=${to}`);
  const next = data.occurrences.filter((o) => o.start >= now && o.status === 'scheduled');
  return { connected: data.connected, next };
}

// "Up next": the bot's occurrences and the site's calls up to the window's end, soonest first.
// Live calls and planned ones whose time has passed come first: the Calls page still lists
// them as live or upcoming. The bot's note (not connected, failed) stays beside the calls.
function merged(next, calls, to) {
  if (!next) return null; // the bot's answer is still loading
  const entries = withCalls(next.next ?? [], calls, { to });
  return { ...next, next: entries.slice(0, UP_NEXT_COUNT) };
}

const GAMES_REFRESH_MS = 60_000;

export default function LandingPage({ timeZone = deviceZone() }) {
  const { user, settings } = useSession();
  const [games, setGames] = useState(undefined); // undefined: loading; [] when none or failed
  const [range] = useState(upNextRange); // fixed while the page is open
  const [next, setNext] = useState(null); // upNext()'s answer; null while loading
  const [prices, setPrices] = useState(null); // null while loading or when it failed
  const calls = useCalls(); // as the Calls page; null while loading or failed
  const userId = user?.id;
  // The banner's "New here? Start here": for a guest (null), where the owner has it on.
  const showStart = user === null && settings['home.startHere'];
  // Known not to show: while the session loads (undefined) the link still holds its place.
  const noStart = user !== undefined && !showStart;

  // Visible games depend on who is signed in (members-only cards). Asked again every minute:
  // open sign-ups come and go (the server reads them as often, docs/OPEN-ROUNDS.md).
  useEffect(() => {
    let current = true;
    const load = () =>
      api('/games')
        .then((data) => current && setGames(data.games))
        .catch(() => current && setGames((now) => now ?? []));
    load();
    const timer = setInterval(load, GAMES_REFRESH_MS);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [userId]);

  useEffect(() => {
    upNext(range)
      .then(setNext)
      .catch(() => setNext({ failed: true }));
  }, [range]);

  useEffect(() => {
    api('/prices')
      .then(setPrices)
      .catch(() => setPrices(null));
  }, []);

  return (
    <div className="home">
      <div className="home__banner season-pattern">
        <img className="home__emblem" src={EMBLEM} alt="" width="206" height="166" />
        <div className={`home__banner-text${noStart ? ' home__banner-text--no-start' : ''}`}>
          {/* The lettering is the logo's (read as the greeting's context, not twice). */}
          <span className="home__lettering" aria-hidden="true">
            SEASONAL
          </span>
          <span className="home__lettering-sub" aria-hidden="true">
            ENTERTAINMENT
          </span>
          {/* On the greeting's line: for guests only. It holds its place from the start and is
              shown once the session says "guest" (null; undefined while it loads), so nothing
              moves when the session answers (speed.spec.js); for members it stays hidden,
              out of reach of focus and screen readers. */}
          <div className="home__greeting-row">
            <h1 className="home__greeting">
              {user ? `Welcome back, ${user.username}` : 'Welcome to Seasonal Entertainment'}
            </h1>
            <Link
              className="home__start"
              to="/start"
              style={{ visibility: showStart ? 'visible' : 'hidden' }}
            >
              New here? Start here
            </Link>
          </div>
        </div>
        {settings['home.seasonClock'] && <SeasonClock timeZone={timeZone} />}
      </div>
      <div className="home__grid">
        <FeaturedGameCard games={games} timeZone={timeZone} />
        <UpNextCard next={merged(next, calls, range.to)} timeZone={timeZone} />
        <HomePollCard />
        <PriceTiles prices={prices} />
        <CommunityCard />
        <NextCallCard calls={calls} timeZone={timeZone} />
        <FairPriceCard prices={prices} />
      </div>
    </div>
  );
}
