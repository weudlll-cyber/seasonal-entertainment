// ============================================================
// File:        Banner.test.jsx
// Path:        client/src/app/Banner.test.jsx
// Project:     Seasonal Entertainment
// Description: The site banner's own two tones: info unless a tone is asked for, warning where
//              the admin sets it, and the hook class of its caller.
// ============================================================

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import Banner from './Banner.jsx';

it('is info unless a tone is asked for', () => {
  render(<Banner role="status">News</Banner>);
  expect(screen.getByRole('status')).toHaveClass('banner', 'banner--info');
  expect(screen.getByRole('status')).not.toHaveClass('banner--warning');
});

it('takes the warning tone and a hook class', () => {
  render(
    <Banner tone="warning" className="hook" role="alert">
      Warn
    </Banner>
  );
  expect(screen.getByRole('alert')).toHaveClass('banner--warning', 'hook');
});
