// ============================================================
// File:        Root.jsx
// Path:        client/src/app/Root.jsx
// Project:     Seasonal Entertainment
// Description: What main.jsx mounts: the app in the browser router, inside the kit's crash
//              screen (CrashBoundary): a page that throws while it renders is replaced by one
//              heading, one sentence and a Reload button, not a blank page. A page part that
//              could not be loaded is handled lower, by LazyBoundary.jsx.
// ============================================================

import { CrashBoundary } from '@seasonal/kit/react';
import { StrictMode } from 'react';
import { BrowserRouter } from 'react-router';
import App from './App.jsx';

export default function Root() {
  return (
    <StrictMode>
      <CrashBoundary>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </CrashBoundary>
    </StrictMode>
  );
}
