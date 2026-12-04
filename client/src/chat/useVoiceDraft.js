// ============================================================
// File:        useVoiceDraft.js
// Path:        client/src/chat/useVoiceDraft.js
// Project:     Seasonal Entertainment
// Description: React's view of the voice message being made in one place (voiceDraft.js): its
//              draft and its current state, re-rendered on every change.
// ============================================================

import { useSyncExternalStore } from 'react';
import { voiceDraft } from './voiceDraft.js';

// scope: "room:<slug>" or "direct:<member id>". Returns { draft, state }.
export function useVoiceDraft(scope) {
  const draft = voiceDraft(scope);
  const state = useSyncExternalStore(draft.subscribe, draft.getSnapshot);
  return { draft, state };
}
