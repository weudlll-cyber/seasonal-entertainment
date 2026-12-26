// ============================================================
// File:        renderApp.jsx
// Path:        client/src/test/renderApp.jsx
// Project:     Seasonal Entertainment
// Description: Test helper: renders the whole app at a path (inside a MemoryRouter). With
//              `{ where: true }` it also renders the router's location (path, query and
//              anchor) as an <output>, which `where()` reads; `beside` is more to render in the
//              same router (a link to follow, say).
// ============================================================

import { render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import App from '../app/App.jsx';

function Where() {
  const { pathname, search, hash } = useLocation();
  return <output data-testid="where">{pathname + search + hash}</output>;
}

// Where the router is now, as a browser's address bar would show it (needs `{ where: true }`).
export const where = () => screen.getByTestId('where').textContent;

export function renderApp(path, { where: showWhere = false, beside = null } = {}) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      {showWhere && <Where />}
      {beside}
    </MemoryRouter>
  );
}
