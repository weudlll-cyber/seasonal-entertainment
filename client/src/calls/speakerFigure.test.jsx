// ============================================================
// File:        speakerFigure.test.jsx
// Path:        client/src/calls/speakerFigure.test.jsx
// Project:     Seasonal Entertainment
// Description: The player figure in place of a speaker's camera (SpeakerStandIn.jsx; decided
//              2026-12-08): a member without camera or shared screen shows their figure as a
//              decorative bust twice the letter's size (6rem), in a tile and shown large; a
//              guest, or a member the server sent no figure (or an unreadable one) for, keeps
//              the first letter; a camera or a shared screen shows as before, without the
//              figure.
// ============================================================

import { render, screen, within } from '@testing-library/react';
import { figureCode, figureSvg, randomFigure } from '@seasonal/kit';
import { describe, expect, it } from 'vitest';
import SpeakerTile from './SpeakerTile.jsx';
import Stage from './Stage.jsx';
import { fakeRoom, fakeTrack, person } from './testRoom.js';

const SPEC = randomFigure('a chosen figure');
const FIGURE = figureCode(SPEC);
const BUST = `data:image/svg+xml,${encodeURIComponent(figureSvg(SPEC, { view: 'bust' }))}`;

const tile = (who, tracks = {}) =>
  render(
    <ul>
      <SpeakerTile person={who} room={fakeRoom({ [who.identity]: tracks })} talking={false} />
    </ul>
  );
const figureIn = (container) => container.querySelector('img.speaker-tile__figure');
const letterIn = (container) => container.querySelector('.speaker-tile__initial');

describe('a speaker without camera', () => {
  it('a member: their figure, a decorative bust instead of the letter', () => {
    const { container } = tile(person('mia', { speaker: true, figure: FIGURE }));
    const bust = figureIn(container);
    expect(bust).toHaveAttribute('src', BUST);
    expect(bust).toHaveAttribute('data-sk-view', 'bust');
    expect(bust).toHaveAttribute('alt', '');
    expect(bust).toHaveAttribute('aria-hidden', 'true');
    // Twice the letter circle's 3rem.
    expect(bust.style.height).toBe('6rem');
    expect(letterIn(container)).toBeNull();
  });

  it.each([
    ['a guest', { kind: 'guest', figure: FIGURE }],
    ['a member sent without figure', { figure: '' }],
    ['a member with an unreadable code', { figure: 'not a figure' }],
  ])('%s: the first letter', (_who, extra) => {
    const { container } = tile(person('gus', { speaker: true, ...extra }));
    expect(figureIn(container)).toBeNull();
    expect(letterIn(container)).toHaveTextContent('G');
  });

  it('shown large (the spotlight): the figure too', () => {
    const mia = person('mia', { speaker: true, figure: FIGURE });
    const olga = person('olga', { speaker: true, kind: 'host' });
    const { container } = render(
      <Stage
        speakers={[mia, olga]}
        room={fakeRoom({ 'p-mia': {}, 'p-olga': {} })}
        spotlight={{ identity: 'p-mia', by: 'organiser' }}
        talking={new Set()}
        me={olga}
        tileMenu={() => null}
        onAllSpeakers={null}
        onHighlightSelf={null}
      />
    );
    const large = container.querySelector('.stage-spotlight__main');
    expect(figureIn(large)).toHaveAttribute('src', BUST);
    expect(figureIn(large).style.height).toBe('6rem');
  });
});

describe('camera and screen unchanged', () => {
  it.each([
    ['camera', "mia's camera"],
    ['screen_share', "mia's screen"],
  ])('%s: the video, no figure', (source, label) => {
    const { container } = tile(person('mia', { speaker: true, figure: FIGURE }), {
      [source]: fakeTrack(),
    });
    expect(within(container).getByLabelText(label)).toBeInTheDocument();
    expect(figureIn(container)).toBeNull();
    expect(screen.queryByText('M')).toBeNull();
  });
});
