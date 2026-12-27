// ============================================================
// File:        useDirectEvents.js
// Path:        client/src/chat/useDirectEvents.js
// Project:     Seasonal Entertainment
// Description: Runs a loader whenever the direct messages may have changed (a direct message
//              arrives: useDirectEvents, for the list of conversations, useDirect.js, and for one
//              conversation, useDirectConversation.js), or someone's online visibility did
//              (usePresenceEvents: the online marks may be different now, which needs no messages).
// ============================================================

import { useCallback } from 'react';
import { usePersonalEvents } from './usePersonalEvents.js';

// Re-runs `load` whenever a direct message arrives for this member.
export function useDirectEvents(load) {
  const onEvent = useCallback((event) => event.type === 'direct' && load(), [load]);
  usePersonalEvents(onEvent);
}

// Re-runs `load` whenever someone's online visibility changed ("presence").
export function usePresenceEvents(load) {
  const onEvent = useCallback((event) => event.type === 'presence' && load(), [load]);
  usePersonalEvents(onEvent);
}
