// ============================================================
// File:        BotAdminFrame.jsx
// Path:        client/src/pages/BotAdminFrame.jsx
// Project:     Seasonal Entertainment
// Description: A bot's own admin page inside the site, for both bots (Manage events and Manage
//              price bot, each a bot of botAdminBots.js that App.jsx routes; docs/BOTS.md): the
//              page <base>/admin (same origin, behind the host's nginx and the site's
//              authorize route) in a frame filling the content area. It asks <base>/health first
//              (and again on Retry); without an OK it says so instead of showing a broken frame.
//              Staff who still need 2FA are led to set it up; on a server not set up for it
//              (the bot's feature off) the page says so and asks nothing: <base>/ would then be
//              this site's own page fallback. The frame address carries ?theme=light|dark (the
//              site's resolved theme, kept current on a switch). Who may open the page is the route's and the
//              server's rule, not this component's.
// ============================================================

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { FormMessage } from '../components/FormField.jsx';
import { useSession } from '../session/SessionContext.jsx';
import { useShownTheme } from '@seasonal/kit/react';
import './BotAdminFrame.css';

// A health check that hangs counts as no answer.
const HEALTH_TIMEOUT_MS = 10_000;

// true when the bot's admin page answers OK through the site's nginx (and its authorize step).
async function botAdminAnswers(base) {
  try {
    const res = await fetch(`${base}/health`, {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// bot: { base: '/bot-admin' (the bot serves everything under it; its admin page is /admin
// there), feature: the session's feature name, heading, name ("The event bot"), frameTitle,
// goal ("manage events", for the 2FA hint) }.
export default function BotAdminFrame({ bot }) {
  const { user, features } = useSession();
  // The frame's address carries the site's resolved theme so the bot page can show it; a theme
  // switch changes the address and the page reloads in the new theme (docs/BOTS.md).
  const theme = useShownTheme() === 'dark' ? 'dark' : 'light';
  const enabled = Boolean(features[bot.feature]);
  // 'checking' | 'up' | 'down'
  const [state, setState] = useState('checking');
  // Nothing to ask: the server refuses staff without 2FA (the frame would only show nginx's
  // 403), and without the feature there is no bot page behind the base path.
  const blocked = user.twoFactorRequired || !enabled;

  // The state starts as 'checking'; only the answer sets it, never the effect itself.
  const probe = useCallback(
    () => botAdminAnswers(bot.base).then((ok) => setState(ok ? 'up' : 'down')),
    [bot.base]
  );

  useEffect(() => {
    if (!blocked) probe();
  }, [blocked, probe]);

  function retry() {
    setState('checking');
    probe();
  }

  return (
    <section className="bot-admin-frame">
      <h1>{bot.heading}</h1>
      {!enabled && <p>{bot.name}&apos;s admin page is not set up on this site.</p>}
      {enabled && user.twoFactorRequired && (
        <p>
          Your role requires two-factor authentication.{' '}
          <Link to="/account#two-factor">Set it up</Link> to {bot.goal}.
        </p>
      )}
      {!blocked && state === 'checking' && (
        <p role="status">Connecting to {bot.name.toLowerCase()}…</p>
      )}
      {!blocked && state === 'down' && (
        <div className="bot-admin-frame__down">
          <FormMessage error={`${bot.name}'s admin page does not answer right now.`} />
          <button className="button" type="button" onClick={retry}>
            Retry
          </button>
        </div>
      )}
      {/* No sandbox: the bot's page is same-origin and needs scripts, its own requests and
          forms, so a sandbox would have to allow all three and with them protect nothing,
          while it would still break the bot's confirm dialogs and downloads. */}
      {!blocked && state === 'up' && (
        <iframe
          className="bot-admin-frame__frame"
          src={`${bot.base}/admin?theme=${theme}`}
          title={bot.frameTitle}
        />
      )}
    </section>
  );
}
