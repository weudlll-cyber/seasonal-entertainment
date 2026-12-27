// ============================================================
// File:        team.js
// Path:        server/src/calls/team.js
// Project:     Seasonal Entertainment
// Description: Team-only calls (docs/CALLS.md, "Team-only calls"; decided 2026-12-04): the one
//              rule for "may this person see this call". The team is the site's organisers and
//              admins (roleAtLeast 'organiser', no new role); a request counts as team only with
//              2FA in order (req.staffRefusal, the mark of twofa/gate.js; isTeam below, also the
//              "canManage" answer of the calls and recordings routes). Everyone else, guests
//              included, is told "no such call" for a team-only call, so its existence is not
//              revealed. Every place that reads a call or anything belonging to it asks here
//              (loadCall in middleware.js, the lists and the archive, the shared call, the chat
//              room's level, polls, the push).
// ============================================================

import { roleAtLeast } from '@seasonal-entertainment/shared/accountRules.js';

// An account (not a request).
const isTeamUser = (user) => Boolean(user) && roleAtLeast(user.role, 'organiser');

// The asking request: organisers and admins with 2FA in order.
export const isTeam = (req) => isTeamUser(req.user) && !req.staffRefusal;

// The SQL that leaves team-only calls out for everyone but the team: a fragment for a query
// whose calls table is aliased c, the one place the rule is written for those queries.
export const publicCallsOnly = (team) => (team ? '' : ' AND c.team_only = 0');

// call: a call row (store.js, teamOnly). A public call is seen by everyone.
export const canSeeCall = (req, call) => !call.teamOnly || isTeam(req);
