// ============================================================
// File:        useAttempt.js
// Path:        client/src/components/useAttempt.js
// Project:     Seasonal Entertainment
// Description: One try at a piece of work with its error shown and a busy flag while it runs
//              (the private-message key panels: UnlockPanel.jsx, PasswordlessKeys.jsx). Moved out
//              of the two when the nightly copy check found the same block in both
//              (decided 2026-12-16).
// ============================================================

import { useState } from 'react';

// attempt(work): runs the async work; its error message goes to `error`, never thrown.
export function useAttempt() {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  async function attempt(work) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }
  return { error, setError, busy, attempt };
}
