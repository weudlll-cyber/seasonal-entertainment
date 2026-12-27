// ============================================================
// File:        useRunAndReload.js
// Path:        client/src/admin/useRunAndReload.js
// Project:     Seasonal Entertainment
// Description: What the admin pages that list something and change it share: an error line, a
//              version number their loading effect depends on, and run(call), which clears the
//              error, makes the change and bumps the version so the list loads again (a failure
//              shows its message instead). Moved out of AdminChatPage, AdminChatMediaPage and
//              AdminDiscordPage when the nightly copy check found the same block (decided
//              2026-12-16). runConfirmed adds the confirm step and the busy guard of a change
//              that is hard to take back (lifting a ban, removing a Discord step).
// ============================================================

import { useState } from 'react';

// { error, setError, version, reload, run, busy, runConfirmed }: rows that hold a draft are keyed
// by savedKey, not by version, so a change to one row leaves the others' drafts alone. runConfirmed(question, call) is run(call) for a change that
// is hard to take back: it asks first (window.confirm, as the admin area does elsewhere) and
// takes no second click while the first one is still running; busy tells the buttons.
export function useRunAndReload() {
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const reload = () => setVersion((v) => v + 1);
  async function run(call) {
    setError(null);
    try {
      await call();
      reload();
    } catch (err) {
      setError(err.message);
    }
  }
  async function runConfirmed(question, call) {
    if (busy || !window.confirm(question)) return;
    setBusy(true);
    try {
      await run(call);
    } finally {
      setBusy(false);
    }
  }
  return { error, setError, version, reload, run, busy, runConfirmed };
}
