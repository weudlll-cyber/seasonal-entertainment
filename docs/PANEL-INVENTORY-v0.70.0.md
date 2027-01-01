# Step A inventory for the kit's Panel (v0.70.0), read only

Written 2027-01-01 on `master` (after #190, kit pin v0.69.1). Compared first with the kit's
`docs/ADOPT-v0.70.0.md` on `next/v0.70.0` (head `a252cd7`), then, when the tag arrived the same day, with
the file on the tag v0.70.0 (tag object `855ad76`, commit `b8b6fc1`): the two differ only in the
document's last line (the commits after the code commit also change the release check script), and
every website row, count and range above and below is the same on the tag. Nothing is corrected by
the tag. The kit builds the ten needs below as v0.70.1. Read on the night of 2027-01-01 against
`docs/ADOPT-v0.70.1.md` on `next/v0.70.1` (head `12c8447`, not yet tagged): every option's default is
the v0.70.0 Panel, so no row above changes. The kit built need 3 (`--sk-panel-ground`), 4 (`wash`),
6 (`band`), 7 (`look="solid"`) and the lone aside at the head's end (need 1); it met 2, 5 and 10 with
what the Panel has, and leaves 8, 9 and the overlay position of 1 to the site. The adoption follows the
tag v0.70.1. Nothing is switched here: no code, pin or CSS changed.
The website has no game screen, so every row is an "other page". Ranking and Podium replace nothing here
(the list says so; nothing in `client/src` is a standing, a leaderboard or a podium, and the poll
results are result bars).

## Is the kit's list still true on today's master?

All 26 files exist at the same path. Line counts read on 2027-01-01:

- Same as the list: 21 files.
- Changed since the list (2026-12-30): `pages/HomePollCard.jsx` 107 (list 111), `pages/GamesPage.jsx` 80
  (83), `polls/PollCard.jsx` 159 (169), `pages/AccountPage.jsx` 156 (160), `admin/admin.css` 212 (187).
  None moves a line range the list names as replaced; the wrapper lines are still where the list puts them
  (`homeCards.jsx` 92, 167, 296, 310; `HomePollCard.jsx` 55; `NextCallCard.jsx` 31; `CommunityCard.jsx` 68;
  `LandingPage.css` 71-81, 126-138, 143-151; `calls.css` 10-12, 52-59; `polls.css` 22-30, 179-182;
  `profile.css` 114-118; `prices.css` 305-309; `base.css` 65-70).
- The list's "about 16 .jsx files use `.card`" is 13 files and 16 uses today (see the table below).
- The list says to check the kit CSS import: `client/src/styles/kit.css:14` already imports
  `@seasonal/kit/components.css`, so the Panel's rules arrive with the kit's version with no new import.

## What moves to the Panel, what stays

| Place                                                                                                      | Moves to `Panel`                                                                                                    | Stays the site's                                           |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `styles/base.css:65-70` `.card`                                                                            | the shell, once no user of `.card` is left (13 files, 16 uses)                                                      | the rest of base (modal, form)                             |
| Home boxes (`homeCards.jsx`, `HomePollCard`, `NextCallCard`, `CommunityCard`, `LandingPage.css`)           | wrapper and head of game 92, up next 167, fair 296 and 310, poll 55, next call 31, community 68; CSS about 42 lines | content, clamps, slides, tiles, wash, badge, banner, clock |
| `calls/CallCard.jsx:41`, `calls.css:10-12, 52-59`                                                          | the wrapper (an `li` with an `h3`) and 11 lines                                                                     | `.call-card--live`, title, time, by, actions, recording    |
| `polls/PollCard.jsx:66`, `polls.css:22-30, 179-182`                                                        | the wrapper (an `li` with an `h2`) and 13 lines                                                                     | question, meta, rule, vote, results, manage, phone widths  |
| `profiles/GameResults.jsx:33-38`, `profile.css:114-118`                                                    | the outer `section` + `h2` as a plain Panel; each game as an inset Panel level 3; 5 lines                           | the list grid, the `dl` rules                              |
| `prices/FairPriceTable.jsx:25`, `prices.css:305-309`                                                       | the `section` + heading; 5 lines                                                                                    | table, tools, note                                         |
| `pages/AccountPage.jsx:102`                                                                                | the one `account-summary card` div                                                                                  | the Disclosure sections                                    |
| `pages/GamesPage.jsx:48-62`, `GamesPage.css:19-26`                                                         | nothing unless the Panel takes an image band                                                                        | band, five season colours, status                          |
| AccountCard, Disclosure, homePoll, homeBottomRow, homeEvents, homeGame, AccountPage.css, `admin/admin.css` | nothing (no shell rule; the list is right)                                                                          | all                                                        |

About 90 CSS lines and the wrapper tags of 8 component files move; no file goes whole. Other `.card`
users the list does not name (each a `card` on a form, list item or box): `admin/AdminDirectReports.jsx:36`,
`admin/AdminEmbeddingPage.jsx:55, 75`, `calls/CallForm.jsx:64`, `pages/CallsPage.jsx:155`,
`pages/StartPage.jsx:64`. They can take a Panel look `card` when `.card` goes; until then `.card` stays.

## Needs the Panel cannot meet (file:line)

1. **The "more" link is out of the flow** at the box's first content line: `LandingPage.css:143-151`
   (`.home__card-more`, placed with `calc(var(--home-pad-y) - ...)`), used at `homeCards.jsx:96, 170` and
   `HomePollCard.jsx:59`. The Panel's foot is held at the bottom and its heading is a row. Decision
   needed in step B (the kit's question 2: leave the home boxes out of step A; proposal kept).
2. **No heading level and heading margins removed**: the home boxes carry only `aria-label`
   (`homeCards.jsx:92, 167, 296, 310`, `NextCallCard.jsx:31`, `HomePollCard.jsx:55`,
   `CommunityCard.jsx:68`) and `LandingPage.css:83-86` zeroes the `h2` and `p` margins. The Panel needs a
   `level`; `titleLook="plain"` or the box's own aria-label (`aria-label` is an option) covers the name,
   not the heading's place.
3. **The community box is not a card**: its own night-blue surface, `homeBottomRow.css:12-16`, and the head
   at `homeBottomRow.css:100` (`.home__community .home__card-head`); it has no `card` class
   (`CommunityCard.jsx:68`). The Panel's looks are `card`, `inset`, `plain` and a season tone; a night-blue
   ground is a site colour (token, never a literal: CLAUDE.md rule 6), so it stays unless the kit offers it.
4. **A wash image behind the box**: `LandingPage.css:71-73, 89-112` (`isolation: isolate`, `.home__wash`
   absolute, `z-index: -1`) and `overflow: hidden` at `:80`. The Panel's body is the kit's scroll box; a
   box with its own wash needs `scroll={false}` and a `className` on the shell, and whether the shell
   clips is the kit's call.
5. **Box sizes in a grid**: `grid-column: span 2` (`LandingPage.css:75`) and `home__card.home__next-call`
   (`homeBottomRow.css:187`) set the grid placement on the box; with a `ref` and `className` on the
   Panel this is met, with no option for a placement.
6. **A band edge to edge**: `pages/GamesPage.jsx:49-57` (image band above the body, `overflow: hidden`
   in `GamesPage.css:19-26`). The Panel's header and body do not give an edge-to-edge image; it stays.
7. **A solid dialog card**: `modal card` at `calls/RecordingConsent.jsx:21`, `keys/DeviceRequestPrompt.jsx:67`
   and `keys/RecoveryOffer.jsx:36`, with the solid `--color-surface` (`base.css:72-74`). There is no
   `Dialog` block (the kit's question 6); these stay with `.card` (or a modal class of their own).
8. **A form as a card**: `form card` at `calls/CallForm.jsx:64` and `admin/AdminEmbeddingPage.jsx:55`.
   A `<form>` is the element, not a `section`; a Panel around a form is possible, but `.form` rules
   (max width, gaps) stay with the form. Not a need the Panel meets on its own.
9. **Collapsing rows** (`components/Disclosure.jsx`, `Disclosure.css`): the Panel has no collapse; they
   already use the kit's `useDisclosure` and stay.
10. **Settings groups** as cards side by side (`admin/admin.css:121-129`, new since the list):
    `grid` of `auto-fill` cards; the Panel is the card, the grid stays. Met when the group is a list of Panels.

## Proposal

Step A for the website is small and mechanical: wrappers of `CallCard`, `PollCard`, `GameResults`,
`FairPriceTable`, `AccountPage:102` and the 16 `.card` uses; about 90 CSS lines. The home boxes (needs 1 to 4) wait for step B, as the kit proposes. No switch now: the pin stays on v0.69.1 until the tag
v0.70.0 is on origin and the owner approves the pin (DECISIONS K1).
