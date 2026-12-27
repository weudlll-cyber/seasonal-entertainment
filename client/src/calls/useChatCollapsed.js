// ============================================================
// File:        useChatCollapsed.js
// Path:        client/src/calls/useChatCollapsed.js
// Project:     Seasonal Entertainment
// Description: Whether the call page's chat column is collapsed to its slim tab (CallChat.jsx):
//              the choice is remembered in this browser (app/storage.js, never throws).
// ============================================================

import { useState } from 'react';
import { readStored, writeStored } from '../app/storage.js';

export const COLLAPSED_KEY = 'se.callChat.collapsed';

// [collapsed, change(next)]
export function useChatCollapsed() {
  const [collapsed, setCollapsed] = useState(() => readStored(COLLAPSED_KEY) === '1');
  const change = (next) => {
    setCollapsed(next);
    writeStored(COLLAPSED_KEY, next ? '1' : null);
  };
  return [collapsed, change];
}
