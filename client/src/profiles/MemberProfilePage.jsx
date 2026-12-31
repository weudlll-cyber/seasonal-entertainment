// ============================================================
// File:        MemberProfilePage.jsx
// Path:        client/src/profiles/MemberProfilePage.jsx
// Project:     Seasonal Entertainment
// Description: A member's profile at /members/<name> (docs/AUTH.md, "Member profiles";
//              docs/DESIGN.md, "Member profile"; decided 2026-11-11), for signed-in members
//              only (App.jsx wraps it in RequireUser: guests get the sign-in page). The picture
//              with the member's player figure as a smaller bust beside it, or without a
//              picture the figure in its place (decided 2026-12-08), the name, Admin or
//              Organiser, the Discord steps with their names (StepList), "Member since" as a
//              date in the viewer's own time zone, and About me as plain
//              text: React writes it as text, so nothing in it ever becomes a link. "Send
//              message" opens a direct message (directView.js: the chat drawer brings its Direct
//              tab forward), not on one's own profile nor where they cannot receive one. Admins
//              can clear About me and remove the picture. Below About me, their results from
//              the site's games (GameResults), unless they switched them off.
// ============================================================

import { useState } from 'react';
import { ActionMessage, ConfirmButton, Figure, LoadState } from '@seasonal/kit/react';
import { Link, useParams } from 'react-router';
import { api } from '../api/http.js';
import { useKeptLoad } from '../api/useKeptLoad.js';
import { formatDate } from '../app/dates.js';
import { StepList, requestDirect } from '../chat/index.js';
import Breakable from '../components/Breakable.jsx';
import { useSession } from '../session/SessionContext.jsx';
import GameResults from './GameResults.jsx';
import './profile.css';

const ROLE_LABEL = { admin: 'Admin', organiser: 'Organiser' };

// The member's profile, or null where there is no member of this name.
const fetchProfile = (username) =>
  api(`/members/${encodeURIComponent(username)}`).then(
    (answer) => answer.profile,
    (err) => {
      if (err.status === 404) return null;
      throw err;
    }
  );

export default function MemberProfilePage() {
  const { username } = useParams();
  const { user } = useSession();
  const [turn, setTurn] = useState(0); // after a moderation change, the profile is read again
  // The profile; null where there is no member of this name (404); undefined while loading.
  const {
    value: profile,
    error,
    retry,
  } = useKeptLoad(() => fetchProfile(username), `${username}|${String(turn)}`);
  const load = () => setTurn((t) => t + 1);

  // Admin moderation: each clear asks first (the kit's ConfirmButton), then the profile is read again.
  const clearPart = (part) => () => api(`/admin/users/${profile.id}/${part}`, { method: 'DELETE' });

  if (profile === null) {
    return (
      <section className="page">
        <h1>Member not found</h1>
        <p>There is no member of this name.</p>
      </section>
    );
  }
  if (!profile) {
    return error ? (
      <LoadState status="failed" onRetry={retry}>
        {error}
      </LoadState>
    ) : (
      <LoadState status="loading" />
    );
  }

  const isAdmin = user.role === 'admin' && !profile.own;
  return (
    <section className="page member-profile" aria-labelledby="member-name">
      <div className="member-profile__head">
        {profile.picture && (
          <img
            className="member-profile__picture"
            src={profile.picture.full}
            alt={`Profile picture of ${profile.username}`}
          />
        )}
        {/* Beside a picture a smaller bust; without one, the bust in the picture's place.
            Decorative: the name stands beside it. */}
        <Figure
          code={profile.figure}
          fallbackSeed={String(profile.id)}
          view="bust"
          size={profile.picture ? '3.5rem' : '7rem'}
          className={`member-profile__figure${profile.picture ? ' member-profile__figure--beside' : ''}`}
          decorative
        />
        <div>
          <h1 id="member-name">
            <Breakable text={profile.username} />
          </h1>
          {ROLE_LABEL[profile.role] && (
            <p className="member-profile__role">{ROLE_LABEL[profile.role]}</p>
          )}
          <p className="member-profile__since">Member since {formatDate(profile.memberSince)}</p>
        </div>
      </div>
      <StepList steps={profile.steps} />
      <h2>About me</h2>
      {profile.about ? (
        <p className="member-profile__about">{profile.about}</p>
      ) : (
        <p className="member-profile__empty">Nothing here yet.</p>
      )}
      {/* Keyed by the name: another member's page starts without the last one's cards. */}
      <GameResults key={profile.username} username={profile.username} />
      <div className="member-profile__actions">
        {!profile.own && profile.canReceive && (
          <button
            className="button"
            type="button"
            onClick={() => requestDirect({ id: profile.id, username: profile.username })}
          >
            Send message
          </button>
        )}
        {profile.own && (
          <Link className="button button--secondary" to="/account#profile">
            Edit my profile
          </Link>
        )}
        {isAdmin && profile.about && (
          <ConfirmButton
            label="Clear About me"
            question={`Clear the About me of ${profile.username}?`}
            confirmLabel="Clear"
            danger
            action={clearPart('about')}
            onDone={load}
          />
        )}
        {isAdmin && profile.picture && (
          <ConfirmButton
            label="Remove picture"
            question={`Remove the picture of ${profile.username}?`}
            confirmLabel="Remove"
            danger
            action={clearPart('picture')}
            onDone={load}
          />
        )}
      </div>
      {error && <ActionMessage tone="error">{error}</ActionMessage>}
    </section>
  );
}
