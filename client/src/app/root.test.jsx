// ============================================================
// File:        root.test.jsx
// Path:        client/src/app/root.test.jsx
// Project:     Seasonal Entertainment
// Description: The root's crash screen (Root.jsx): an app that throws while it renders shows the
//              kit's crash screen with its Reload button instead of a blank page.
// ============================================================

import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Root from './Root.jsx';

vi.mock('./App.jsx', () => ({
  default: () => {
    throw new Error('broken page');
  },
}));

describe('Root', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the crash screen when the app throws while it renders', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<Root />);
    expect(screen.getByTestId('crash-screen')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  });
});
