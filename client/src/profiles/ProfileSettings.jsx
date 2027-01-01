// ============================================================
// File:        ProfileSettings.jsx
// Path:        client/src/profiles/ProfileSettings.jsx
// Project:     Seasonal Entertainment
// Description: The account page's "Profile" section (docs/AUTH.md, "Member profiles"; decided
//              2026-11-11): About me (at most 300 characters, counted as shown, the same rule as
//              the server's: shared/profileRules.js) and the profile picture (JPG, PNG, WebP or
//              GIF by the chat images' rules; a new one replaces the old; Remove takes it away),
//              the player figure (FigureEditor.jsx), and "Show my game results" (on by default;
//              off hides the games' cards on the profile, GameResults.jsx, decided 2026-11-14;
//              the switch is disabled until the section's first load, whose answer would
//              otherwise undo a fast click).
//              What other members see is one link away (MemberProfilePage.jsx). The heading
//              is the account page's (Disclosure.jsx); onStatus(hasPicture) tells it whether a
//              picture is set, from this section's own load.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  ABOUT_MAX,
  aboutLength,
  validateAbout,
} from '@seasonal-entertainment/shared/profileRules.js';
import { api, upload } from '../api/http.js';
import { KitButton, SubmitButton } from '../components/KitButtons.jsx';
import { PICTURE_TYPES } from '../components/pictureTypes.js';
import { useSession } from '../session/SessionContext.jsx';
import FigureEditor from './FigureEditor.jsx';
import { profilePath } from './profilePath.js';
import { ActionMessage, useAction } from '@seasonal/kit/react';
import './profile.css';

export default function ProfileSettings({ onStatus }) {
  const { user } = useSession();
  const ownPath = profilePath(user.username); // the page, and its data under /api
  const [about, setAbout] = useState('');
  const [picture, setPicture] = useState(null);
  const [showGames, setShowGames] = useState(true);
  // The switch waits for the first load: a change saved before it would be overwritten by it.
  const [loaded, setLoaded] = useState(false);
  const { busy, error: refused, run } = useAction();
  const loading = useAction(); // the first load's refusal
  const [notice, setNotice] = useState(null);
  const error = refused ?? loading.error;
  const fileInput = useRef(null);

  const load = useCallback(
    () =>
      api(ownPath).then(({ profile }) => {
        setAbout(profile.about);
        setPicture(profile.picture);
        setShowGames(profile.showGameResults !== false);
        setLoaded(true);
        onStatus?.(Boolean(profile.picture));
      }),
    [ownPath, onStatus]
  );
  const runLoading = loading.run;
  useEffect(() => {
    void runLoading(load);
  }, [load, runLoading]);

  // One change at a time; its outcome as the section's message.
  function change(work, sentence) {
    setNotice(null);
    return run(async () => {
      const refusal = await work();
      if (refusal) return refusal;
      setNotice(sentence);
      return undefined;
    });
  }

  function saveAbout(event) {
    event.preventDefault();
    return change(async () => {
      const problem = validateAbout(about);
      if (problem) return { ok: false, error: problem };
      await api('/profile/about', { method: 'PUT', body: { about } });
      return undefined;
    }, 'Saved.');
  }

  function choose(event) {
    const [file] = event.target.files;
    event.target.value = ''; // the same file can be chosen again
    if (!file) return;
    void change(async () => {
      await upload('/profile/picture', file, {});
      await load();
    }, 'Picture saved.');
  }

  const removePicture = () =>
    change(async () => {
      await api('/profile/picture', { method: 'DELETE' });
      await load();
    }, 'Picture removed.');

  const switchGames = (event) => {
    const show = event.target.checked;
    void change(async () => {
      await api('/profile/game-results', { method: 'PUT', body: { show } });
      setShowGames(show);
    }, 'Saved.');
  };

  const count = aboutLength(about);
  return (
    <>
      <p>
        Other signed-in members see your profile: your name, role, Discord steps, when you joined,
        and what you add here. <Link to={ownPath}>View my profile</Link>
      </p>
      <form onSubmit={saveAbout}>
        <label className="form-field">
          <span className="form-field__label">About me</span>
          <textarea rows={4} value={about} onChange={(e) => setAbout(e.target.value)} />
          <span className="form-field__hint">
            {count} / {ABOUT_MAX} characters. Plain text; links are not turned into links.
          </span>
        </label>
        <SubmitButton busy={busy} busyLabel="Saving…">
          Save About me
        </SubmitButton>
      </form>
      <h3 className="profile-settings__figure-heading">Player figure</h3>
      <p className="form-field__hint">
        Shown beside your name on the site and handed to the site&apos;s games when you sign in to
        them.
      </p>
      <FigureEditor />
      <h3>Profile picture</h3>
      {picture && (
        <img className="profile-settings__picture" src={picture.thumb} alt="Your profile picture" />
      )}
      <p className="member-profile__actions">
        {/* Hidden: the button opens it (as the chat's "Attach file", ComposerUpload.jsx). */}
        <input
          ref={fileInput}
          type="file"
          accept={PICTURE_TYPES}
          hidden
          aria-label="Profile picture file"
          onChange={choose}
        />
        <KitButton disabled={busy} onClick={() => fileInput.current.click()}>
          {picture ? 'Choose a new picture' : 'Choose a picture'}
        </KitButton>
        {picture && (
          <KitButton disabled={busy} onClick={removePicture}>
            Remove picture
          </KitButton>
        )}
      </p>
      <p className="form-field__hint">JPG, PNG, WebP or GIF, by the same rules as chat images.</p>
      <h3>Games</h3>
      <label className="form-check">
        <input
          type="checkbox"
          role="switch"
          checked={showGames}
          disabled={busy || !loaded}
          onChange={switchGames}
        />
        <span>Show my game results</span>
      </label>
      <p className="form-field__hint">
        Your results from the site&apos;s games, as each game reports them, on your profile for
        signed-in members. When this is off, the games are not asked.
      </p>
      {error ? (
        <ActionMessage tone="error">{error}</ActionMessage>
      ) : (
        notice && <ActionMessage tone="done">{notice}</ActionMessage>
      )}
    </>
  );
}
