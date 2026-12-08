// ============================================================
// File:        chatFigure.test.jsx
// Path:        client/src/chat/chatFigure.test.jsx
// Project:     Seasonal Entertainment
// Description: The sender's player figure bust in the chat (AuthorFigure.jsx; decided
//              2026-12-07): in a room message, the compact in-game list and a direct message,
//              before the name, decorative (no alt text, hidden from screen readers, so the name
//              alone is read), the saved figure or, when none was chosen, the account's random
//              one; none for a guest or the site's own message. Sized by its CSS, 1.2em before
//              1lh for older browsers (decided 2026-12-08).
// ============================================================

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, screen } from '@testing-library/react';
import { figureCode, figureSvg, randomFigure } from '@seasonal/kit';
import { describe, expect, it, vi } from 'vitest';
import ChatMessage from './ChatMessage.jsx';
import DirectMessage from './DirectMessage.jsx';
import LowMessageList from './LowMessageList.jsx';

vi.mock('../session/SessionContext.jsx', () => ({ useSession: () => ({ user: null }) }));

const here = path.dirname(fileURLToPath(import.meta.url));
const CHOSEN = figureCode(randomFigure('a chosen figure'));
// The bust the kit draws for a spec, as the image's address.
const bustOf = (spec) =>
  `data:image/svg+xml,${encodeURIComponent(figureSvg(spec, { view: 'bust' }))}`;

const MESSAGE = {
  id: 1,
  room: 'general',
  author: 'adele',
  authorId: 2,
  authorRole: null,
  authorFigure: null,
  isGuest: false,
  isSystem: false,
  kind: 'text',
  body: 'hello',
  createdAt: '2026-11-01T18:00:00Z',
  media: null,
  file: null,
  preview: null,
};

const showRoom = (fields) =>
  render(
    <ul>
      <ChatMessage message={{ ...MESSAGE, ...fields }} moderator={false} onAction={() => {}} />
    </ul>
  );
const figures = () => document.querySelectorAll('img.author-figure');

describe('the figure beside a sender', () => {
  it('a room message: the random figure when none was chosen, decorative', () => {
    showRoom({});
    const [bust] = figures();
    expect(bust).toHaveAttribute('src', bustOf(randomFigure('2')));
    expect(bust).toHaveAttribute('alt', '');
    expect(bust).toHaveAttribute('aria-hidden', 'true');
    // Before the name, in the same line.
    expect(bust.parentElement).toHaveClass('chat-message__meta');
    // No inline height: AuthorFigure.css sizes it (below).
    expect(bust.style.height).toBe('');
  });

  it('one line high, with a fallback before 1lh for older browsers', () => {
    const css = readFileSync(path.join(here, 'AuthorFigure.css'), 'utf8');
    const rule = css.match(/\.author-figure \{([^}]*)\}/)[1];
    // The fallback first: a browser without 1lh drops the second and keeps 1.2em.
    expect(rule).toMatch(/height: 1\.2em;\s*height: 1lh;/);
  });

  it('a room message: the saved figure', () => {
    showRoom({ authorFigure: CHOSEN });
    expect(figures()[0]).toHaveAttribute('src', bustOf(randomFigure('a chosen figure')));
  });

  it.each([
    ['a guest', { author: 'Guest-abcdef', authorId: null, isGuest: true }],
    ['the site', { author: 'Seasonal Entertainment', authorId: null, isSystem: true }],
  ])('%s: no figure', (_who, fields) => {
    showRoom(fields);
    expect(figures()).toHaveLength(0);
  });

  it('the compact in-game list: the bust in the one-line row', () => {
    render(
      <LowMessageList
        roomName="Bingo"
        messages={[{ ...MESSAGE, authorFigure: CHOSEN }]}
        onSeen={() => {}}
      />
    );
    const [bust] = figures();
    expect(bust.parentElement).toHaveClass('chat-low-message');
    expect(bust).toHaveAttribute('src', bustOf(randomFigure('a chosen figure')));
    expect(screen.getByRole('listitem')).toHaveAttribute('title', 'adele: hello');
  });

  it('a direct message: the partner and oneself, each their own', () => {
    const own = { authorId: 1, figure: CHOSEN };
    const partner = { authorId: 2, figure: null };
    const message = (id, fromPartner) => ({
      id,
      fromPartner,
      createdAt: '2026-11-01T18:00:00Z',
      payload: { text: 'hi' },
    });
    render(
      <ul>
        {[message(1, true), message(2, false)].map((m) => (
          <DirectMessage
            key={m.id}
            message={m}
            partnerName="adele"
            ownName="mia"
            figures={{ own, partner }}
            library={null}
            onReport={() => {}}
          />
        ))}
      </ul>
    );
    const [fromPartner, fromMe] = figures();
    expect(fromPartner).toHaveAttribute('src', bustOf(randomFigure('2')));
    expect(fromMe).toHaveAttribute('src', bustOf(randomFigure('a chosen figure')));
  });
});
