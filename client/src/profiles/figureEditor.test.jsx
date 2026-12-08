// ============================================================
// File:        figureEditor.test.jsx
// Path:        client/src/profiles/figureEditor.test.jsx
// Project:     Seasonal Entertainment
// Description: The player figure on the account page and in the account card (FigureEditor.jsx,
//              AccountCard.jsx; decided 2026-12-07): the card shows the session's figure as a
//              decorative bust; the editor's pickers are named radio groups (parts and colour
//              swatches alike) and a pick changes the live preview; Body (full figure),
//              Expression and Head (bust) samples drawn larger, Expression samples without
//              glasses while the preview keeps them (decided 2026-12-08); Shuffle
//              changes it without saving, Cancel returns to the saved one; Save sends the code
//              and the card shows the new figure at once.
// ============================================================

import { fireEvent, render, screen, within } from '@testing-library/react';
import {
  FIGURE_EXPRESSIONS,
  FIGURE_GLASSES,
  figureCode,
  figureSvg,
  randomFigure,
} from '@seasonal/kit';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../app/App.jsx';
import { FakeSocket } from '../test/fakeSocket.js';
import { mockApi, signedIn } from '../test/mockApi.js';
import { LARGE_SAMPLES, NO_GLASSES } from './figureParts.js';

beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
});
afterEach(() => vi.unstubAllGlobals());

const SAVED = randomFigure('a saved figure');
const SUNGLASSES = FIGURE_GLASSES.find((g) => g.name === 'Sunglasses').id;
const drawn = (spec, view) => `data:image/svg+xml,${encodeURIComponent(figureSvg(spec, { view }))}`;

function renderAt(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  );
}

const cardBust = async () =>
  (await screen.findByRole('link', { name: /your account/ })).querySelector('img');
const preview = () => screen.getByRole('img', { name: 'Your player figure, preview' });

describe('the account card', () => {
  it('never chosen: the bust of the account id, decorative', async () => {
    mockApi(signedIn({ id: 7, username: 'mia', role: 'member' }));
    renderAt('/');
    const bust = await cardBust();
    expect(bust).toHaveAttribute('src', drawn(randomFigure('7'), 'bust'));
    expect(bust).toHaveAttribute('aria-hidden', 'true');
  });

  it('the saved figure', async () => {
    mockApi(signedIn({ id: 7, username: 'mia', role: 'member', figure: figureCode(SAVED) }));
    renderAt('/');
    expect(await cardBust()).toHaveAttribute('src', drawn(SAVED, 'bust'));
  });
});

describe('the figure editor', () => {
  const editor = (answers = {}) => {
    const calls = mockApi({
      ...signedIn({ id: 7, username: 'mia', role: 'member', figure: figureCode(SAVED) }),
      ...answers,
    });
    renderAt('/account#profile');
    return calls;
  };

  it('pickers are named radio groups; a pick changes the preview, Save sends it', async () => {
    const glasses = SAVED.glasses === 3 ? 1 : 3;
    const next = { ...SAVED, glasses };
    const calls = editor({
      'PUT /profile/figure': { body: { ok: true, figure: figureCode(next) } },
    });
    await screen.findByRole('img', { name: 'Your player figure, preview' });
    expect(preview()).toHaveAttribute('src', drawn(SAVED, 'full'));
    // Colours are swatches with their names for screen readers.
    const skin = screen.getByRole('group', { name: 'Skin' });
    expect(within(skin).getAllByRole('radio')).toHaveLength(8);
    expect(within(skin).getByRole('radio', { name: 'Very light' })).toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Save figure' });
    expect(save).toBeDisabled();

    const group = screen.getByRole('group', { name: 'Glasses' });
    fireEvent.click(within(group).getAllByRole('radio')[glasses]);
    expect(preview()).toHaveAttribute('src', drawn(next, 'full'));
    fireEvent.click(save);
    await vi.waitFor(() =>
      expect(calls.find((c) => c.key === 'PUT /profile/figure')?.body).toEqual({
        figure: figureCode(next),
      })
    );
    expect(await screen.findByText('Figure saved.')).toBeInTheDocument();
    expect(await cardBust()).toHaveAttribute('src', drawn(next, 'bust'));
  });

  it('Body, Expression and Head samples are drawn larger; the others stay small', async () => {
    editor();
    await screen.findByRole('img', { name: 'Your player figure, preview' });
    // The first sample's image in a picker (its height as the kit's Figure sets it).
    const sample = (name) =>
      within(screen.getByRole('group', { name }))
        .getAllByRole('radio')[0]
        .parentElement.querySelector('img');
    // Body: the full figure; Expression: the bust.
    expect(sample('Body').style.height).toBe(`${LARGE_SAMPLES.body}px`);
    expect(sample('Body').dataset.skView).toBe('full');
    expect(sample('Expression').style.height).toBe(`${LARGE_SAMPLES.expression}px`);
    expect(sample('Expression').dataset.skView).toBe('bust');
    expect(sample('Head').style.height).toBe(`${LARGE_SAMPLES.head}px`);
    expect(sample('Glasses').style.height).toBe('40px');
    expect(sample('Held item').style.height).toBe('56px');
  });

  it('Expression samples without glasses; preview and figure keep the sunglasses', async () => {
    const shaded = { ...SAVED, glasses: SUNGLASSES };
    mockApi(signedIn({ id: 7, username: 'mia', role: 'member', figure: figureCode(shaded) }));
    renderAt('/account#profile');
    await screen.findByRole('img', { name: 'Your player figure, preview' });
    const samples = within(screen.getByRole('group', { name: 'Expression' }))
      .getAllByRole('radio')
      .map((radio) => radio.parentElement.querySelector('img'));
    FIGURE_EXPRESSIONS.forEach((expression, i) =>
      expect(samples[i]).toHaveAttribute(
        'src',
        drawn({ ...shaded, glasses: NO_GLASSES, expression: expression.id }, 'bust')
      )
    );
    expect(preview()).toHaveAttribute('src', drawn(shaded, 'full'));
  });

  it('Shuffle changes the preview without saving; Cancel returns to the saved figure', async () => {
    const calls = editor();
    await screen.findByRole('img', { name: 'Your player figure, preview' });
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }));
    expect(preview().getAttribute('src')).not.toBe(drawn(SAVED, 'full'));
    expect(calls.some((c) => c.key === 'PUT /profile/figure')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(preview()).toHaveAttribute('src', drawn(SAVED, 'full'));
  });
});
