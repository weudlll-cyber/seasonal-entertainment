// ============================================================
// File:        EmbedAccount.jsx
// Path:        client/src/embed/EmbedAccount.jsx
// Project:     Seasonal Entertainment
// Description: The account line of the chat embedded on an approved foreign site: "Log in"
//              (the popup on this site, useEmbedLogin.js) for a guest, the member's name and
//              "Log out" once logged in. Also LogInToWrite and LogInToRead, the same login in
//              place of a guest's composer, or of the room, where the site's rules do not let
//              guests write or read. Same-site embeds have the site's own login instead.
// ============================================================

import { KitButton } from '../components/KitButtons.jsx';
import { useSession } from '../session/SessionContext.jsx';
import { ActionMessage } from '@seasonal/kit/react';

// login: useEmbedLogin's { logIn, logOut, busy, error }; ready: the host is verified.
export default function EmbedAccount({ login, ready }) {
  const { user } = useSession();
  return (
    <div className="embed-chat__account">
      {user ? (
        <>
          <span>{user.username}</span>
          <KitButton disabled={login.busy} onClick={login.logOut}>
            Log out
          </KitButton>
        </>
      ) : (
        <button type="button" className="button" disabled={!ready} onClick={login.logIn}>
          Log in
        </button>
      )}
      {login.error && <ActionMessage tone="error">{login.error}</ActionMessage>}
    </div>
  );
}

// In place of the composer for a guest where guests may not write on that site (the "Other
// sites" settings or the site's own rule): the same login as the account line above.
export function LogInToWrite({ login, ready }) {
  return (
    <p className="chat-note">
      <button type="button" className="link-button" disabled={!ready} onClick={login.logIn}>
        Log in to write
      </button>
    </p>
  );
}

// In place of the room where guests may not even read on that site.
export function LogInToRead({ login, ready }) {
  return (
    <p className="chat-note">
      Guests cannot read the chat on this site.{' '}
      <button type="button" className="link-button" disabled={!ready} onClick={login.logIn}>
        Log in to read
      </button>
    </p>
  );
}
