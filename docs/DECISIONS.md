# Decisions

One file for the website's decisions: a fact with its date. Settled ones move to `docs/archive/`.
Earlier decisions stay in the docs of the topic they belong to (`docs/CHAT.md`, `docs/AUTH.md` and so on).

## 2026-12-22

- Rules: only rules that apply to all projects and make sense. The kit's HANDBOOK is the one shared
  rule page; the website keeps a pointer (CLAUDE.md) and only its own rules.
- Every project gets smaller; code (without tests) and docs lines are counted before and after.
- All working states are merged into `master` regularly. A branch lives as long as one task and is
  merged when finished and checked. The server changes only when the owner runs his update.
- Read-only commands may be chained in one call; anything that changes state stays one command per call.
- Decisions stay in one DECISIONS file; settled ones move to `docs/archive/`.
- Every game stays installable standalone with its own login. Embedded on the website, only the
  website's login is reachable.
- Closed BACKLOG entries and the night reports are not kept in the tree; they are in the git history.

## 2026-12-22 (earlier the same day)

- The kit's "and N more" line is not added for Up next and Community for now.
- The strip's `data-sk-own` mark on the newest message is temporary until the kit has a setting for it.

## 2026-11-20

- The season colours' source is the website.
