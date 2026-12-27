// ============================================================
// File:        messageSummary.test.js
// Path:        client/src/chat/messageSummary.test.js
// Project:     Seasonal Entertainment
// Description: The one line that stands for a chat message in the pin bar and the low list.
// ============================================================

import { describe, expect, it } from 'vitest';
import { messageSummary } from './messageSummary.js';

describe('messageSummary', () => {
  it('is the text when there is one', () => {
    expect(messageSummary({ body: 'hello', pollId: 3 })).toBe('hello');
  });

  it('names what a message without text carries', () => {
    expect(messageSummary({ pollId: 3 })).toBe('Poll');
    expect(messageSummary({ file: { kind: 'voice', name: 'a.webm' } })).toBe('[voice message]');
    expect(messageSummary({ file: { kind: 'image', name: 'a.png' } })).toBe('File: a.png');
    expect(messageSummary({ file: { kind: 'image', removed: true } })).toBe('File removed');
    expect(messageSummary({ kind: 'sticker' })).toBe('Sticker');
    expect(messageSummary({ kind: 'gif' })).toBe('GIF');
    expect(messageSummary({})).toBe('');
  });
});
