// ============================================================
// File:        NotificationSettings.jsx
// Path:        client/src/notify/NotificationSettings.jsx
// Project:     Seasonal Entertainment
// Description: The account page's "Notifications" section (docs/CHAT.md, "Notifications"):
//              "Turn on notifications" asks the browser for permission (only on this press,
//              never on page load); when the browser blocks them, how to allow them there; and
//              the three switches, off until the member turns them on: mentions, new direct
//              messages (never their text), and the weekly recap being out (Mondays), only
//              while the site is open in a tab; and, where the site has push keys, "When a call
//              starts" for this device also while the site is closed (PushSwitch.jsx, web push;
//              onPushStatus passes its on or off on). The heading is the account page's
//              (Disclosure.jsx).
// ============================================================

import { useState } from 'react';
import { useSession } from '../session/SessionContext.jsx';
import PushSwitch from './PushSwitch.jsx';
import { notificationsSupported, permission } from './systemNotify.js';
import { saveNotificationSwitches, turnOnNotifications } from './turnOn.js';
import { ActionMessage } from '@seasonal/kit/react';

export const BLOCKED_HELP =
  'Your browser blocks notifications from this site. To allow them, open the site settings ' +
  '(the icon left of the address), set Notifications to Allow, and reload the page.';

const SWITCHES = [
  ['notifyMentions', 'When someone mentions me'],
  ['notifyDirect', 'New direct messages'],
  ['notifyRecap', 'Weekly recap'],
];

export default function NotificationSettings({ onPushStatus }) {
  const { user, refresh } = useSession();
  const supported = notificationsSupported();
  const [allowed, setAllowed] = useState(permission);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function run(work) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  const turnOn = () => run(async () => setAllowed(await turnOnNotifications(user, refresh)));
  const change = (name) => (event) => {
    const on = event.target.checked;
    return run(() => saveNotificationSwitches({ [name]: on }, refresh));
  };

  return (
    <>
      <p>
        Your browser can tell you about a mention, a new direct message or the weekly recap while
        this site is open in a tab you are not looking at. Not when the browser or every tab of the
        site is closed.
      </p>
      {!supported && <p>This browser cannot show notifications.</p>}
      {supported && allowed === 'denied' && <p role="status">{BLOCKED_HELP}</p>}
      {supported && allowed === 'granted' && <p>Notifications are allowed in this browser.</p>}
      {supported && allowed === 'default' && (
        <p>
          <button className="button" type="button" disabled={busy} onClick={turnOn}>
            Turn on notifications
          </button>
        </p>
      )}
      {SWITCHES.map(([name, label]) => (
        <label className="form-check" key={name}>
          <input
            type="checkbox"
            role="switch"
            checked={Boolean(user[name])}
            disabled={busy}
            onChange={change(name)}
          />
          <span>{label}</span>
        </label>
      ))}
      <PushSwitch run={run} busy={busy} onPermission={setAllowed} onStatus={onPushStatus} />
      <p className="form-field__hint">
        A direct message&apos;s notification says only who wrote, never the message.
      </p>
      {error && <ActionMessage tone="error">{error}</ActionMessage>}
    </>
  );
}
