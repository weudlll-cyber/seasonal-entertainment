// ============================================================
// File:        AccountCard.jsx
// Path:        client/src/app/AccountCard.jsx
// Project:     Seasonal Entertainment
// Description: The bottom of the sidebar: the signed-in account (player figure as a bust,
//              decided 2026-12-07: the saved one or the account's random one; name, role; a link
//              to /account) or, for guests, "Log in" and "Register"; with the theme toggle.
//              roleName is the role as shown ("Member"), also in the account page's summary. The
//              link's title is its tooltip where only the avatar shows (icons-only sidebar).
// ============================================================

import { Figure, ThemeToggle } from '@seasonal/kit/react';
import { Link } from 'react-router';
import Breakable from '../components/Breakable.jsx';
import { useSession } from '../session/SessionContext.jsx';
import './AccountCard.css';

const ROLE_NAMES = { member: 'Member', organiser: 'Organiser', admin: 'Admin' };
export const roleName = (role) => ROLE_NAMES[role] ?? role;

export default function AccountCard() {
  const { user } = useSession();
  const role = user && roleName(user.role);
  return (
    <div className="account-card">
      {user ? (
        <Link to="/account" className="account-card__user" title={`${user.username} (${role})`}>
          <span className="account-card__avatar" aria-hidden="true">
            <Figure
              code={user.figure}
              fallbackSeed={String(user.id)}
              view="bust"
              size={36}
              decorative
            />
          </span>
          <span className="account-card__text">
            <span className="account-card__name two-lines">
              <Breakable text={user.username} />
            </span>
            <span className="account-card__role">{role}</span>
          </span>
          {/* After the visible name and role, for a screen reader: the link's name starts with
              what is seen (WCAG 2.5.3). */}
          <span className="account-card__note">, your account</span>
        </Link>
      ) : (
        user === null && (
          <div className="account-card__guest">
            <Link to="/login" className="button">
              Log in
            </Link>
            <Link to="/register" className="button button--secondary">
              Register
            </Link>
          </div>
        )
      )}
      <ThemeToggle />
    </div>
  );
}
