// ============================================================
// File:        useRunAndReload.js
// Path:        client/src/admin/useRunAndReload.js
// Project:     Seasonal Entertainment
// Description: What the admin pages that list something and change it share, on the kit's blocks:
//              the list (the kit's useLoad, its last answer kept while the next one loads so rows
//              keep their drafts), run(call) (the kit's useAction: one change at a time, a refusal
//              as one sentence in `error`) and the reload after a change that worked. Moved out of
//              AdminChatPage, AdminChatMediaPage and AdminDiscordPage when the nightly copy check
//              found the same block (decided 2026-12-16).
// ============================================================

import { useState } from 'react';
import { useAction, useLoad } from '@seasonal/kit/react';

// { data, error, busy, reload, run }: data is the list as last read (null before the first answer),
// error the change's refusal or the list's failure, run(call) makes a change and reloads the list
// once it worked. Rows that hold a draft are keyed by savedKey, not by the reload, so a change to
// one row leaves the others' drafts alone. key: what else the list depends on (a search), so it
// loads again when that changes.
export function useRunAndReload(fetchList, key = '') {
  const [turn, setTurn] = useState(0);
  const [data, setData] = useState(null);
  const load = useLoad(fetchList, `${key}|${String(turn)}`);
  const action = useAction();
  if (load.kind === 'ready' && load.value !== data) setData(load.value);
  const reload = () => setTurn((t) => t + 1);
  const run = async (call) => {
    if (await action.run(call)) reload();
  };
  return {
    data,
    error: action.error ?? (load.kind === 'failed' ? load.error : null),
    busy: action.busy,
    reload,
    run,
  };
}
