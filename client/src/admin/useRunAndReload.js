// ============================================================
// File:        useRunAndReload.js
// Path:        client/src/admin/useRunAndReload.js
// Project:     Seasonal Entertainment
// Description: What the admin pages that list something and change it share: an error line, a
//              version number their loading effect depends on, and run(call), which clears the
//              error, makes the change and bumps the version so the list loads again (a failure
//              shows its message instead). Moved out of AdminChatPage, AdminChatMediaPage and
//              AdminDiscordPage when the nightly copy check found the same block (decided
//              2026-12-16).
// ============================================================

import { useState } from 'react';

// { error, setError, version, reload, run }: version also keys rows that must be built anew
// after every change.
export function useRunAndReload() {
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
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
  return { error, setError, version, reload, run };
}
