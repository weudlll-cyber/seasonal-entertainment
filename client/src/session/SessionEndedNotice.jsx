// ============================================================
// File:        SessionEndedNotice.jsx
// Path:        client/src/session/SessionEndedNotice.jsx
// Project:     Seasonal Entertainment
// Description: "Your sign-in has ended. Please sign in again." at the top of the main column
//              (Layout), once the server refused a request of a member signed in on this page
//              (SessionContext's sessionEnded; docs/AUTH.md, "Sessions"). Its "Sign in" leads
//              to the login page, which returns here afterwards (?next=, the whole link,
//              nextPage.js); a page for members only goes there by itself (RequireUser), and on
//              the login page the notice stands without the link. Gone with the next sign-in.
// ============================================================

import { Banner } from '@seasonal/kit/react';
import { useLocation, useNavigate } from 'react-router';
import { herePath, withNext } from './nextPage.js';
import { useSession } from './SessionContext.jsx';

export const SESSION_ENDED = 'Your sign-in has ended. Please sign in again.';

export default function SessionEndedNotice() {
  const { sessionEnded } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  if (!sessionEnded) return null;
  // The login page itself shows the sentence without the way to it.
  const action =
    location.pathname === '/login'
      ? undefined
      : { label: 'Sign in', run: () => navigate(withNext('/login', herePath(location))) };
  return (
    <Banner tone="warning" action={action}>
      {SESSION_ENDED}
    </Banner>
  );
}
