// ============================================================
// File:        useKeptLoad.js
// Path:        client/src/api/useKeptLoad.js
// Project:     Seasonal Entertainment
// Description: The kit's useLoad for a page that loads again while it stays on screen (after a
//              change, on a push, on a timer): useLoad shows "loading" again at every new key and
//              drops the old value, which would blank the page and every draft in it. This keeps
//              the last answer while the next one loads, and the failure as the kit's sentence.
// ============================================================

import { useState } from 'react';
import { useLoad } from '@seasonal/kit/react';

// { value, error, loading, retry }: value is the last answer (undefined before the first), error
// the failure of the latest load (null while it works or after it worked), retry loads again.
// The fetcher is read fresh at each load; key: what the answer depends on, a new key loads again.
export function useKeptLoad(fetcher, key = '') {
  const load = useLoad(fetcher, key);
  const [value, setValue] = useState(undefined);
  if (load.kind === 'ready' && load.value !== value) setValue(load.value);
  return {
    value,
    error: load.kind === 'failed' ? load.error : null,
    loading: load.kind === 'loading',
    retry: load.retry,
  };
}
