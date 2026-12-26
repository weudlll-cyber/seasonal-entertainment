// ============================================================
// File:        useDirectEvents.js
// Path:        client/src/chat/useDirectEvents.js
// Project:     Seasonal Entertainment
// Description: Runs a loader whenever the direct messages may have changed: for the list of
//              conversations (useDirect.js) and for one conversation (useDirectConversation.js).
// ============================================================

import { useCallback } from 'react';
import { usePersonalEvents } from './usePersonalEvents.js';

// Re-runs `load` whenever a direct message arrives for this member, or someone's online
// visibility changed ("presence": the online marks may be different now).
export function useDirectEvents(load) {
  const onEvent = useCallback(
    (event) => (event.type === 'direct' || event.type === 'presence') && load(),
    [load]
  );
  usePersonalEvents(onEvent);
}
