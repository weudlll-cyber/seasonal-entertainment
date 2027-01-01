// ============================================================
// File:        AdminSettingsPage.jsx
// Path:        client/src/admin/AdminSettingsPage.jsx
// Project:     Seasonal Entertainment
// Description: Admin site settings (/admin/settings): every setting the server defines, in
//              its group (Chat, Other sites, Calls, …, in the server's order), each saved on
//              its own (SettingForm.jsx; every change is audited). Under Alerts, "Send a test
//              e-mail" for the outage watchdog (OutageTestMail.jsx).
// ============================================================

import { useState } from 'react';
import { api } from '../api/http.js';
import OutageTestMail from './OutageTestMail.jsx';
import SettingForm from './SettingForm.jsx';
import { savedKey } from './savedKey.js';
import { ActionMessage, useLoad } from '@seasonal/kit/react';

export default function AdminSettingsPage() {
  const load = useLoad(() => api('/admin/settings'));
  const [savedSettings, setSavedSettings] = useState(null); // the settings as the last save answered them
  const [notice, setNotice] = useState(null);
  const error = load.kind === 'failed' ? load.error : null;
  const answer =
    load.kind === 'ready'
      ? { ...load.value, settings: savedSettings ?? load.value.settings }
      : null; // { groups, settings }

  function saved(settings) {
    setSavedSettings(settings);
    setNotice('Saved.');
  }

  // Only groups that hold a setting; each group's settings in the server's order.
  const groups = (answer?.groups ?? [])
    .map((name) => ({ name, settings: answer.settings.filter((s) => s.group === name) }))
    .filter((group) => group.settings.length > 0);

  return (
    <>
      <h2>Settings</h2>
      <p>Each setting starts at the site's usual behaviour; a change takes effect at once.</p>
      {error ? (
        <ActionMessage tone="error">{error}</ActionMessage>
      ) : (
        notice && <ActionMessage tone="done">{notice}</ActionMessage>
      )}
      {groups.map((group) => (
        <section key={group.name} className="settings-group" aria-label={group.name}>
          <h3>{group.name}</h3>
          <div className="settings-group__list">
            {group.settings.map((setting) => (
              <SettingForm key={savedKey(setting)} setting={setting} onSaved={saved} />
            ))}
          </div>
          {group.name === 'Alerts' && (
            <OutageTestMail
              address={group.settings.find((s) => s.key === 'alerts.outageAddress')?.value ?? ''}
            />
          )}
        </section>
      ))}
    </>
  );
}
