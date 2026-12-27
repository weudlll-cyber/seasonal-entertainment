// ============================================================
// File:        Banner.test.jsx
// Path:        client/src/app/Banner.test.jsx
// Project:     Seasonal Entertainment
// Description: The banner's tones: plain by default (the reminders and notices of the site keep their
//              thin border, no red edge), info and warning only where a caller asks for them.
// ============================================================

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import Banner from './Banner.jsx';

it('is plain unless a tone is asked for', () => {
  render(<Banner role="status">Closed</Banner>);
  expect(screen.getByRole('status')).toHaveClass('banner', 'banner--plain');
  expect(screen.getByRole('status')).not.toHaveClass('banner--warning');
});

it('takes the info and warning tones and a hook class', () => {
  render(
    <>
      <Banner tone="info" role="status">
        Info
      </Banner>
      <Banner tone="warning" className="hook" role="alert">
        Warn
      </Banner>
    </>
  );
  expect(screen.getByRole('status')).toHaveClass('banner--info');
  expect(screen.getByRole('alert')).toHaveClass('banner--warning', 'hook');
});
