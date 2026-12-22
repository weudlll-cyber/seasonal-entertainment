# Discord probe — 2026-11-02 (SE-DISCORD-0)

Not in git. No token, no secret and no client-secret-derived value appears in this file.

## What was run

- `spike/discord-probe.mjs` on branch `spike/discord-probe` (pushed, not merged).
  - OAuth2 authorization-code flow with `state` and PKCE (S256).
  - Scopes `identify guilds.members.read`, no `guilds` scope.
  - Redirect `http://localhost:5380/api/auth/discord/callback`.
  - The client secret was read from `~/.seasonal/discord-client-secret.txt` and never printed.
  - Tokens were kept in memory only and revoked at the end.
- The owner authorized once in Chrome at about 22:50 CET. Everything after that ran without him.

## Results

| Step                                                        | Result                                                                                                                                                                                                                     |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Code exchange                                               | 200. Granted scope `identify guilds.members.read`, `token_type` Bearer, `expires_in` 604800 s (7 days). The response holds `access_token, expires_in, refresh_token, scope, token_type` and **no refresh-token lifetime**. |
| `GET /users/@me`                                            | 200. id `906644507628535809`, username `weudlll`.                                                                                                                                                                          |
| `GET /users/@me/guilds/902220302199689266/member`           | 200. **33 roles.** Nickname set: **yes**. Joined `2024-09-22T19:31:13.752Z`.                                                                                                                                               |
| Role `1530712031215226932` (named as Ultimate-Dragon Whale) | **no**, not among the 33.                                                                                                                                                                                                  |
| Not on the server (a server id nobody is on)                | **404**, `{"code": 10004, "message": "Unbekannter Server"}`. The message is localized, so the build must key on `code` 10004, never on the text.                                                                           |
| Refresh (`grant_type=refresh_token`, no user)               | 200. Same scope, `expires_in` 604800 s. **The refresh token rotates**: a new one is returned on every refresh.                                                                                                             |
| Member endpoint with the refreshed token                    | 200, still 33 roles.                                                                                                                                                                                                       |
| Old access token after the refresh                          | **401**: it is invalidated immediately.                                                                                                                                                                                    |
| Old refresh token after the refresh                         | **400 `invalid_grant`**: one use only.                                                                                                                                                                                     |
| Revoke (new refresh, new access, old access)                | 200 each. The new access token then answered **401**. Nothing is kept.                                                                                                                                                     |

**Member record fields:**

- Returned: `avatar, banner, bio, collectibles, communication_disabled_until, deaf, display_name_styles, flags, joined_at, member_gaming_leaderboard_data, mute, nick, pending, permissions, premium_since, roles, unusual_dm_activity_until, user`.
- The build needs `roles` only, plus `user.id` from `/users/@me`.
- Nothing else should be stored.

**The 33 role ids** (not secret):

```
1110866352857690112 1110866376207372288 1366469788511244290 1254176241192276100
1366469870996422788 1112016179431743622 1110866378027712522 1110866408650309642
1110866393840238604 1201188327018205194 1131274786560037008 1203742593763250216
1235309757376499752 1258435034743050281 1145294285160337458 1110866404451819571
1141699577196589107 1132697538986791093 1201188456701886515 1366469667320758323
1403481085500985395 1110866370834481212 1434331224985571389 1265317679724630086
1110866374198317128 1110866372881289296 1110866393194303568 1265244486930268242
1433875476706885712 1215453510447923291 1131282922083717240 1201188394135466096
1132697469919182968
```

## Rate limits of the member endpoint

| Call                         | limit | remaining | reset-after |
| ---------------------------- | ----- | --------- | ----------- |
| 1                            | 5     | 4         | 60.0 s      |
| 2                            | 5     | 3         | 119.7 s     |
| 3 (other server, 404)        | 5     | 2         | 179.5 s     |
| 4 (after refresh, new token) | 5     | 1         | 238.7 s     |

- The bucket is the same (`38d590a8…`) for all four calls, including the 404 and the call with the refreshed token.
- Reading: a **burst of 5, refilled at one per 60 s**.
- The counter carried over to the new token, so the limit belongs to the user (or the app and user), not to a single token.
- What a single user can't show: whether the bucket is shared across users. The bucket id is route-level. The usual Discord behaviour for Bearer tokens is per user, plus the global limit of 50 requests/s.

**Sizing the daily refresh:**

- Each linked account needs 1 token refresh plus 1 member call per day.
- Even 10,000 members means 20,000 calls a day, about 0.23/s. Run them sequentially with a small gap and honour `retry-after` on any 429.
- Per user, login plus the daily run plus a "read my roles now" button stays well under 5 per minute, provided that button is limited (for example once a minute).

## Things that change or sharpen the build plan

1. **The daily refresh needs the refresh token on the server.** There is no bot on that server, so the daily re-read only works with a stored refresh token per linked account.
   - That is a credential at rest: store it encrypted, with a key from the env file and not in the database.
   - Leave it out of the backup, or keep it encrypted there.
   - Delete it on unlink and on account deletion. Account deletion needs it in the deletion journal path too.
2. **Rotation is strict.** Every refresh returns a new refresh token, and the old one dies at once. The new one must be saved in the same transaction as the read.
   - If a save is lost, or two refreshes race, the link breaks.
   - The member then has to log in with Discord again; the site should show that plainly ("Discord link expired, log in with Discord to refresh your steps").
   - One refresh per account at a time (a lock).
3. **Role names and icons are not readable.** `guilds.members.read` gives role **ids** only.
   - Reading the server's role list (names, colours, icons) needs a bot on that server, which is ruled out.
   - So in Admin, the mapping is entered by id: admins copy a role id in Discord (Developer Mode → right-click the role → Copy ID) and give it a step name and an icon.
   - Admin can show an id the site has seen on members, but not its name.
4. **"Not on the server"** is 404 with code 10004.
   - The same answer came for a server id that does not exist, so a missing server and a non-member can't be told apart.
   - Plain message: "You are not a member of the Seasonal Tokens Discord server, so no steps are shown."
   - A member who leaves the server should lose their steps at the next refresh.
5. **No refresh-token lifetime is stated.** A refresh token that stays unused for long, or a member who removes the app's authorization in Discord, gives `invalid_grant`. Handle it like point 2.
6. **The access token lives 7 days.** The build doesn't need to keep it: refresh, read and discard once a day. That keeps only one secret per account.
7. **Discord Developer Portal settings** (owner):
   - Both stored redirects had **three leading spaces** (`redirect_uri=+++http…` in the portal's own URL generator). That caused "Invalid OAuth2 redirect_uri" until the owner deleted and re-typed them. Check the production redirect the same way before launch.
   - Links to terms and privacy policy are not set. Not required for this flow, but worth setting for the consent page.
8. **The `Public Client` toggle is off**, which is right, since the server keeps the secret. PKCE works alongside the secret, so keep both.

## Side effects, all accounted for

- I asked Discord directly about the redirect error, from scratchpad scripts run outside the repo.
  - One `client_credentials` token (scope `identify`, the app owner) was issued to confirm the secret is valid. I did not print it, and I discarded it without revoking it. It expires by itself after 7 days and only allows reading the app owner's own name.
  - A second one, used to look for the stored redirect list, was revoked at once (200). The redirect list is not readable with it (401 on `/applications/@me`).
- I sent dummy token exchanges with the code `dummy`; all answered `invalid_grant`.
- The dev servers were already stopped by the preview cleanup earlier today, so there was nothing to stop or restart for port 5380.
- Nothing changed on the VPS. The bots and the bot repository were not touched.

## Design options

There are six images in `reports/discord-design/`: `variant-a|b|c-light|dark.png`, with the source in `src/`.

| Variant | What it is                                                                         |
| ------- | ---------------------------------------------------------------------------------- |
| A       | Icons only after the name and staff badge, with the full step name in a tooltip.   |
| B       | Icon plus short name pills, readable without hover. The chat meta line wraps more. |
| C       | The three icons in one grouped outlined badge, with one tooltip listing all three. |

- Each variant shows a chat message row, the name menu and member search, and the account page.
- The placeholder icons are neutral (no token colour). The Admin and Organiser colours are unchanged.
