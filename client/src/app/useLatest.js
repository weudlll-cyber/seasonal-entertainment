// ============================================================
// File:        useLatest.js
// Path:        client/src/app/useLatest.js
// Project:     Seasonal Entertainment
// Description: A ref that always holds the latest value of a render, so a timer, a listener or an
//              async step can read the current one without being set up again each time it
//              changes.
// ============================================================

import { useEffect, useRef } from 'react';

export function useLatest(value) {
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  });
  return latest;
}
