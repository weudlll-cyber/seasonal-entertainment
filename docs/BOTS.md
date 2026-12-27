# Prices and events from the owner's bots

The site shows data that two of the owner's bots already collect (SE-NIGHT-3, 2026-10-20). The
bots live in the private repository `weudlll-cyber/Seasonal-tokens`; the site's server only
**reads** their SQLite files and never talks to the bots themselves. The one exception is in the
browser: staff may see the event bot's own admin page inside the site (see "The event bot's admin
page"), served by the host's nginx, not by the site.

| Bot             | Its file                                 | Config key               | What the site shows                                       |
| --------------- | ---------------------------------------- | ------------------------ | --------------------------------------------------------- |
| `stpricebot`    | `snapshots.db` in its runtime folder     | `PRICE_BOT_DB`           | the home page's price tiles, the charts at `/info/prices` |
| `stannouncebot` | its SQLite database                      | `EVENT_BOT_DB`           | `/events` and the home page's "Up next": the only events  |
| `stpricebot`    | `mining_rates.json` next to snapshots.db | `PRICE_BOT_MINING_RATES` | the fair price and the converter's mining times           |

Each key is a file path. On a server the installer asks for the files' paths and mounts them
read-only into the site container (docs/DEPLOYMENT.md, "What it asks"). **Unset, that feature is off** and the page says plainly that the
data source is not connected: the home page's season tiles show no prices and the fair-price
box says "Prices: the data source is not connected.", `/info/prices` says there are no prices to show, `/events` says "The event
calendar is not connected, so there are no events to show." and "Up next" on the home page "The
event calendar is not connected.".

## What is read

- **Prices**: `snapshots(ts_ms INTEGER, token TEXT, price REAL, PRIMARY KEY (ts_ms, token))`,
  one row per token per hour. `token` is a season's name in lower case: `spring`, `summer`,
  `autumn`, `winter`. Prices are US dollars (`server/src/bots/prices.js`).
  - Latest: each token's newest snapshot, its change against the snapshot 24 hours before it
    (none when the bot has no price that old), and the last day's prices (`spark`; the home
    sparkline that used them gave way to the season tiles of the SE style on 2026-10-21, and
    the field is kept unchanged).
  - History: one token over `24h`, `7d`, `30d`, `1y` or `all`, counted back from its newest
    snapshot. More than 500 snapshots are thinned out: the range is cut into 500 equal time
    slices and each keeps its last snapshot, so every point is a real price at a real time.
- **Events**: `events`, `occurrences` and `occurrence_overrides` (`server/src/bots/events.js`).
  - The occurrences the bot has generated or been given; the site computes **no recurrences**
    of its own (the bot's `recurrence_rules` are not read).
  - Only active events (`events.active = 1`).
  - The latest override per occurrence wins (the highest `id`, as the bot itself does it in
    `parsing/query_service.py`): its start, platform, location and status replace the
    occurrence's wherever it sets them.
  - **One entry per event and start** (decided 2026-11-02). The bot keeps one occurrence per
    announcement channel (Telegram, Discord, more later), all at the same start; the site groups
    them by event and effective start (after the overrides), so the home page's "Up next",
    `/events`, the weekly recap and the calls' event picker list each date once. In the live
    data (2026-11-02) the copies differed only in platform and, for an old `both` copy, status.
    - **Places**: each location (label and link) once, with its own link where it has one.
      **The platforms never show** (decided 2026-11-02): they only tell the bot where to
      announce, and never leave the server (`/api/bot-events` has none).
    - **Status**: `canceled` only when every copy is; otherwise the running copies' status
      (`scheduled` while any copy is) and only their places, so a dropped channel no longer
      shows.
    - **Id**: the lowest copy's id, plus `ids`, every copy's (canceled ones too). A call linked
      to a bot event (docs/CALLS.md) names one copy; any copy's id finds the entry, so links saved
      before the grouping (to whichever channel's copy) keep working, and a new link stores the
      entry's id.
    - A copy moved to another time by an override is an entry of its own: it really is at a
      different time.
  - Statuses: `scheduled`, `done` (shown as usual), `canceled` (struck through, "canceled").
  - Times are ISO-8601 UTC text (`…Z` or `…+00:00`; no offset counts as UTC). `/events` shows
    them in the viewer's time zone with the UTC time beside them.

## The routes

All public (guests too), read-only, rate limited per address (`botRead`: 120 a minute) and
cached in memory for **5 minutes** per question (`server/src/bots/routes.js`):

| Route                                   | Answer                                                                                                                                                                                                                                                                                                 |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/prices`                       | `{ connected, prices: [{ token, price, at, change24h, spark }] }`                                                                                                                                                                                                                                      |
| `GET /api/prices/:token?range=7d`       | `{ connected, token, range, points: [[ms, price], …] }` (at most 500)                                                                                                                                                                                                                                  |
| `GET /api/bot-events?from=<ms>&to=<ms>` | `{ connected, occurrences: [{ id, ids, name, description, category, start, places: [{ locationLabel, locationUrl }], status, image }] }`, one per event and start; the window at most eight days, widened to whole minutes (start down, end up) so one cached read serves every request of that minute |

A configured file that cannot be read (missing, locked, being replaced) answers **503**
`bot_unavailable`; the reason goes to the server log, and the next request tries again
(failures are not cached).

## Read-only, by construction

- Every read opens the file with `{ readonly: true, fileMustExist: true }`, sets
  `PRAGMA query_only = ON`, runs its query and closes the file again (`server/src/bots/botDb.js`).
  A missing file is never created, and the bot can rewrite or replace its file at any time.
- The site never writes to these files, its server never calls the bots' admin web and never
  has their admin token (the embedded admin page goes through nginx; see "The event bot's admin
  page"). The bots' data never comes from an outside API; the only outside price source is
  CoinGecko, which the server asks for ETH, POL and BTC (see "Reference prices").
- In production both files are mounted into the site container **read-only** (`:ro`,
  docs/DEPLOYMENT.md), so even a mistake in the site could not change them.
- `server/test/botData.test.js` checks that a write through the site's handle is refused and that
  the files' bytes are unchanged after every route has read them.

## Bot text is untrusted

- Names, descriptions and labels are rendered as text only (React escapes them; no
  HTML is ever interpreted).
- A `location_url` becomes a link only if it is `http:` or `https:`; anything else (`tg://…`,
  `javascript:…`) is dropped on the server. Links open with `rel="noopener noreferrer"`.
- `image_url` is never passed on: the **server** fetches the image itself (see "Event images"),
  the browser loads it from this site only, and the CSP stays as it is.

## Event images

An event's `image_url` (http(s) only) is shown on `/events` and, small, in "Up next", with the
event's name as alt text (owner decision 2026-10-20; `server/src/bots/images.js`):

- **Fetched by the server, never by the browser**, through the link previews' image fetch
  (`server/src/previews/fetchImage.js`, handed over by the chat area's `mountChat`) and its
  network guard (`safeFetch.js`, `ipPolicy.js`):
  https on port 443 only, every DNS answer a public address (no private, loopback or cloud
  metadata addresses), redirects checked, 15 seconds, at most 10 MB (the bot's own images are
  designer PNGs of 3-3.5 MB; at the earlier 2 MB six were refused, 2026-11-01; link previews keep
  2 MB), a real JPEG, PNG, WebP or GIF of at most 50 megapixels (read from the header before decoding, `config.imageMaxPixels`, since
  2026-10-23). A plain `http://` image is refused like any other.
- **Re-encoded like uploaded images**: turned upright, every metadata block (EXIF with GPS, XMP,
  comments) dropped, scaled down to 640 px wide, stored as WebP in the media folder as
  `bot-images/<first 32 hex digits of the URL's SHA-256>.webp` and served by the public media
  route (`/media/bot-images/…`; only such exact names, `server/src/chat/mount.js`).
- **At most once a day per URL**: a missing image is fetched in the background when the event
  is first shown; afterwards once a day. A failed refresh keeps the image there was. The address
  carries `?v=<when it was stored>`, so the media route's year-long cache never shows an old one.
- **A failed or refused image**: the event shows without one; the server log says why, once.

## Only the bot's events

Events are kept **only in the event bot** (decided 2026-10-20): the site's own events calendar,
its admin editor and its seeded schedule are gone, so there is no duplicate between the two any
more. "Up next" on the home page asks for the next seven days from the full hour (one cached
question per hour) and shows the next two scheduled occurrences that have not started. The
site's own live and planned calls are listed beside them in "Up next" and on `/events`, by start
time (2026-10-21; docs/CALLS.md, "In the event lists"); they are calls, not events, and nothing
of the bot's data changes. A call may be linked to one of the bot's occurrences (2026-10-22;
docs/CALLS.md, "Linked to a bot event"): the link is stored on the site only, and the bot's
file is only read.

## Fair price and converter

On `/info/prices`, below the chart, exactly as the price bot's `/value` and `/swap` work them
out (owner decision 2026-10-20; `client/src/prices/fairPrice.js`, ported with the bot's own test
numbers):

- **Mining rates**: the price bot's `mining_rates.json` in its runtime folder (`ST_RUNTIME_DIR`,
  next to `snapshots.db`), tokens mined per hour per season, e.g. `{"Spring": 42.0, …}`. Read
  read-only and re-read at most every 5 minutes (`server/src/bots/miningRates.js`), as the bot's
  `load_mine_rates` accepts it: every season there with a rate above 0. Unset, missing or
  invalid: the fair price table and the mining times say the mining rates are not available.
- **Fair price** (`compute_fair_prices`): over the seasons that have a price, K = average of the
  actual prices ÷ average of 1 / mining rate; a season's fair price = K ÷ its mining rate;
  deviation = (actual − fair) ÷ fair × 100 %; underpriced when actual < fair; ranked by actual ÷
  fair, the furthest below its fair price first. A season mined at half the rate is worth twice
  as much. The table's column reads "Rank (vs. fair price)" and shows only the number, with no
  recommending words; a line under the table says "The rank only shows how far each price is
  below or above its calculated fair price. Information only — not financial advice." with the
  Disclaimer link (decided 2026-10-23).
- **Converter** (`/swap`): an amount of Spring, Summer, Autumn, Winter, ETH, POL or BTC (each
  reference coin only while it is connected, see "Reference prices") into another: converted =
  amount × price(from) ÷ price(to). Each side that is a season gets its mining time in hours (the
  from side: the amount entered; the to side: the converted amount) = amount ÷ mining rate, with
  days too over 48 hours. ETH, POL and BTC have none. Results below 1 keep six significant
  digits, so e.g. Spring in BTC (a few hundred-thousandths) stays readable.

Every coin's US-dollar price on the prices page (cards, chart axis, read-out, converter) follows
one rule (`formatUsd`, `client/src/prices/priceFormat.js`): below $1 at least four significant
digits (Spring $0.002712, POL $0.09420), from $1 on two decimals (ETH $2,436.58, BTC $82,445.05).

## The chart: one coin or several

On `/info/prices` the coin buttons (Spring, Summer, Autumn, Winter, ETH, POL, BTC) toggle which
coins the one chart shows (owner request 2026-10-20; `client/src/prices/PriceChart.jsx`,
`coinSelection.js`):

- At least one coin stays shown; a coin without a price (its source not connected) cannot be
  picked. **All coins** (not just "All": the range buttons have one) shows every coin with a
  price; pressed again, the coin that was shown on its own before. The range buttons apply to every shown coin.
- **One coin**: its price in US dollars, as before.
- **Two or more**: titled "Comparison", each coin as % change since its first point in the
  chosen range (so coins of very different prices compare), a dashed 0 % line, and "% change
  since (start)" above the chart.
- Each coin has its own colour (the seasons their season colours, ETH, POL and BTC the tokens
  `--color-coin-eth/pol/btc`, lighter in dark mode) and a legend under the chart.
- The coins are aligned by time; where a coin's points are more than two days apart it has no
  data, and its line leaves a gap.
- Pointing at the chart (or the arrow keys once it has focus) marks a time and reads out each
  shown coin's price in US dollars there, and its % change when several are shown.
- The choice lives in the page address (`?coins=spring,eth`), so a link shows the same view;
  nothing valid there: Spring.
- Built from the existing chart, geometry (one scale for several lines) and price formats; no
  chart library.

## Reference prices (ETH, POL and BTC, from CoinGecko)

The price bot keeps no history for ETH and POL, so the **site** fetches it from CoinGecko
(owner decision 2026-10-20; `server/src/reference/`), and BTC the same way (owner request
2026-10-20). Only the server talks to CoinGecko; the
browser never does, and the CSP is unchanged.

- **Key**: `COINGECKO_API_KEY`, a free Demo key (coingecko.com/en/api → "Demo"). Unset: ETH, POL
  and BTC show as "not connected" and nothing else changes.
- **What CoinGecko's documentation and terms said** (read 2026-10-20):
  - Demo base URL `https://api.coingecko.com/api/v3`, the key in the `x-cg-demo-api-key` header
    (the site never puts it in a URL or a log).
  - Coin ids: `ethereum`, and `polygon-ecosystem-token` for POL (ex-MATIC; the same ids the price
    bot uses); `bitcoin` for BTC (checked 2026-10-20 on its CoinGecko page).
  - `/coins/{id}/market_chart`: the Demo plan reaches **365 days** back; without an interval it
    answers hourly points for 2–90 days and daily ones (00:00 UTC) beyond.
  - Rate limit: the pricing page names 100 calls a minute and 10,000 calls a month for the Demo
    plan. With three coins the site makes about **78 calls a day** (3 coins × (2 for the daily
    refresh + 24 hourly)), about **2,400 a month**: under a quarter of the monthly cap, and never
    more than 6 calls in one go, 2.5 seconds apart. After a failure that coin waits an hour.
  - **Attribution is required**: "Powered by CoinGecko" (the terms) and a link to CoinGecko (the
    attribution guide). `/info/prices` shows "Powered by CoinGecko API", linked to
    `https://www.coingecko.com/en/api/`, right beside the ETH, POL and BTC prices.
  - **Storing**: the terms discourage caching but allow it when the stored data is refreshed at
    least every 24 hours. Nothing in the terms forbids showing the data on the free plan, so it is
    built normally (behind the key).
- **Stored** in the site's database (`reference_prices`, the same shape as the bot's
  `snapshots`, so the same latest-price and history code reads both):
  - once a day per coin, everything again: a year of daily points and 90 days of hourly ones
    replace what is stored, and anything older than a year is deleted (so every stored price is
    at most a day old as stored data, as the terms ask);
  - every hour, the last two days (hourly points);
  - `reference_sync` remembers both times, so a restart does not fetch again;
  - a failed fetch keeps the stored prices; the log says so once until it works again.
- **Shown** on `/info/prices` as a "Reference" row (price, 24-hour change) on the same chart and
  ranges as the seasons (`all` reaches back a year), and in the converter. The home page's price
  tiles stay the four seasons only.
- Routes: `GET /api/reference-prices` and `GET /api/reference-prices/:token?range=`, public,
  cached for 5 minutes and rate limited like the bots' reads. The converter offers every connected coin (owner request 2026-10-20).

## The event bot's admin page

Organisers and admins manage the event bot's events on its own admin page, embedded in the site
rather than rebuilt and with no second login (decided 2026-10-20; organisers since 2026-11-01).
The site is switched on for it with `BOT_ADMIN_EMBEDDED=1` (off by default; the installer sets it,
docs/DEPLOYMENT.md).

**From the site's side**

- The sidebar's **Manage events** (organisers and admins, `client/src/app/navigation.js`) shows
  only while the session answer says the page is set up: `features.botAdmin` in
  `GET /api/auth/session`, from `BOT_ADMIN_EMBEDDED`; no domain is built into the client.
- It opens `/manage-events` (`BotAdminFrame` in `client/src/pages/` with the event bot of
  `botAdminBots.js`, loaded on first use like the other staff pages): it asks `GET /bot-admin/health` (same origin) first and on "Retry"; with an
  OK it shows the bot's page `/bot-admin/admin` (its `/admin` under the base path) in a frame filling the content area (title "Event bot admin"), without
  one "The event bot's admin page does not answer right now." and a Retry button. The frame has no
  `sandbox`: the bot's page is same-origin and needs scripts, its own requests and forms, and a
  sandbox allowing all three protects nothing while it breaks the page's dialogs and downloads.
  An accepted risk: being same-origin, any XSS in a bot's admin app is an XSS on the site; the
  real fix is an origin of its own for the bots (large, the owner's decision). Staff without 2FA are led to set it up instead (the server would refuse them anyway).
- The chat button is left off that page, as in the admin area: it would cover the bot's buttons.

**The request path** (production)

1. The browser asks `https://<site>/bot-admin/...` (the frame, its scripts, its API calls).
2. The host's nginx serves `location /bot-admin/` and first asks the site
   `GET http://127.0.0.1:3800/api/bot-admin/authorize` as an `auth_request` subrequest, with the
   browser's own headers (`Cookie`, `Origin`) and `X-Original-Method` and `X-Original-URI`.
3. The site answers `204` with `X-Acting-User: <username>` for a signed-in organiser or admin with
   2FA, and checks a change's Origin and writes its audit entry (docs/AUTH.md, "The event bot's
   admin page"); anything else and nginx refuses the request.
4. nginx proxies to the bot (`127.0.0.1:8090/bot-admin/...`) with `X-Acting-User` from that
   answer and `X-Bot-Admin-Token` read from a root-only file, without the browser's `Cookie` (the
   bot logs in by the token on every request). The browser never sees the token; the site never
   gets it.

**The bot's contract** (bot project PR #58, commit `c5cf09e`)

- In the bot's env file: `STANNOUNCEBOT_WEB_EMBEDDED=1` and `STANNOUNCEBOT_WEB_BASE_PATH=/bot-admin`,
  so its page and its API paths sit under `/bot-admin` (no collision with the site's `/api`).
- Embedded, the bot skips its own login for a request carrying the right `X-Bot-Admin-Token` from
  an allowed address (nginx on the same host) and logs the `X-Acting-User` it is given with each
  change.
- Its page may be framed by the same origin only (the site's page that frames it is served on the
  same domain).
- The existing separate admin address of the bot is unchanged.

## The price bot's admin page

Admins manage the price bot's groups and mining rates on its own admin page, embedded in the site
the same way as the event bot's, and for **admins only** (decided 2026-12-06; organisers may not).
The site is switched on for it with `PRICE_BOT_ADMIN_EMBEDDED=1` (off by default; the installer sets
it, docs/BOT-ADMIN-SETUP.md, "The price bot's admin page"). Both pages share one implementation on each
side: the client's `BotAdminFrame.jsx`, the server's authorize-route factory
(`server/src/bots/adminAuthorizeRoutes.js`) and the installer's `bot-embed.sh`; only names, the
role and the bot's contract differ.

- The sidebar's **Manage price bot** (admins only) shows while the session answer says the page is
  set up: `features.priceBotAdmin`, from `PRICE_BOT_ADMIN_EMBEDDED`. It opens `/manage-price-bot`
  (`BotAdminFrame` with the price bot of `botAdminBots.js`): `GET /price-bot-admin/health` first (and on "Retry"), then the bot's
  page `/price-bot-admin/admin?theme=light|dark` in a frame (title "Price bot admin"), else "The price bot's admin
  page does not answer right now." and a Retry button; an admin without 2FA is led to set it up.
- Request path: the host's nginx serves `location /price-bot-admin/`, first asks the site
  `GET /api/price-bot-admin/authorize` (`204` with `X-Acting-User` for an admin with 2FA, a change
  needs the site's Origin and writes one `price_bot_admin.change` audit entry; docs/AUTH.md), then
  proxies to the bot (`127.0.0.1:8091`) with `X-Acting-User` and `X-Bot-Admin-Token` from a root-only
  include, without the browser's `Cookie`. The browser never sees the token; the site never gets it.
- The bot's contract (`Seasonal-tokens`, `docs/STPRICEBOT_OPERATIONS.md`), in `/etc/stpricebot.env`
  (root, mode 600): `STPRICEBOT_WEB_ENABLED=1`, `STPRICEBOT_WEB_ADMIN_TOKEN` (at least 16
  characters), `STPRICEBOT_WEB_EMBEDDED=1` and `STPRICEBOT_WEB_BASE_PATH=/price-bot-admin`; the
  service is `stpricebot`. `/price-bot-admin/health` needs no token.

## Theme for the embedded bot pages

The site publishes one stylesheet for the pages of the embedded bots (Manage events, Manage price
bot), so they look like the site in light and in dark (decided 2026-12-06). The bots link it; this
section is the contract.

- **URL**: `/bot-admin-theme.css`, the same origin as the frame (so the strict CSP allows it). The
  name never has a hash; the server sends it with `Cache-Control: no-cache`, so a site update
  reaches the bots on their next load. It is made at build time from the site's own sources
  (`client/botAdminThemePlugin.js`; the dev server serves the same file), never copied by hand:
  the tokens of `tokens.css` (light on `:root`, dark on `:root[data-theme='dark']`), the Luxora
  Grotesk `@font-face` rules with the font files at `/bot-admin-theme/fonts/<file>.woff2`, and the
  component layer (`client/src/styles/botAdminTheme.css`).
- **Switch**: every component rule applies only under `html.se-embed`. A bot page links the
  stylesheet, puts `class="se-embed"` on `<html>`, and sets `data-theme="light"` or `"dark"` on
  `<html>` (the tokens follow it, and so does `color-scheme`, which gives fields and scrollbars
  the theme's look).
- **Theme**: the site's frame address is `<base>/admin?theme=light` or `?theme=dark`, the site's
  resolved current theme; the frame reloads with the new value when the visitor switches the
  theme. A bot reads `theme` from the query and falls back to the visitor's system setting
  (`prefers-color-scheme`) without it or with any other value. The bots keep working without the
  stylesheet and without the parameter: nothing on the site depends on either.
- **Plain elements** are styled without a class: `body` (background, text, font), `h1`, `h2`, `h3`,
  `p`, `a`, `code`, `table`, `th`, `td` (the site's lists, with a row hover), `button` (the
  secondary button), `input`, `select`, `textarea` (the site's fields, with focus and invalid
  states: `aria-invalid="true"` or an invalid value), `ul`, `ol` and `li` (the site's admin lists: no
  markers, no indent, one thin line under each item), `:disabled` and `:focus-visible`.
- **Classes**: `se-btn-primary` (solid button), `se-btn-danger` (red outline button), `se-card`,
  `se-badge` with `se-badge-ok`, `se-badge-off` or `se-badge-warn`, `se-muted`, `se-error`,
  `se-success` and `se-text`: a list inside an element with it keeps its markers (running text, as the
  site's info pages), every other list has none.
- **Taken without a token** (the value the site uses for the same element): the `h2` size
  (1.625rem, a game card's name), the table row hover (the call controls' `--color-surface-2`; the
  site's tables have none), the danger button (the call controls' red line and text; the site has
  no danger button), the badge shape (the game cards' status pills: 0.75rem, letter spacing 0.12em)
  and the `code` look (the recovery code's). The site has no scrollbar styling beyond
  `color-scheme`, so neither has the stylesheet.
- **Tested** by `client/src/styles/botAdminTheme.test.js` (the text, and the contrast of every text
  pair of the component layer, 4.5:1, in both themes), `client/e2e/botAdminTheme.spec.js` (the
  built file, its fonts, the look in a real browser), `server/test/securityHeaders.test.js`
  (`no-cache`) and the frame tests of both pages (`?theme=` and the switch).

## What is not shown, and why

- **A ratio view between seasons** (e.g. Spring in Summer): not built; open owner decision.
- **Reminders, reactions, announcements, dispatch logs**: bot internals, not read.

## Development data

`npm run dev:bot-fixtures` (`scripts/build-bot-fixtures.mjs`, data in
`server/src/bots/fixtures.js`) builds two stand-in databases with the bots' exact schemas and
**clearly fake, seeded** data into `data/bot-fixtures/` (gitignored, like all of `data/`):

- a year of hourly prices for the four tokens (a seeded random walk, ±1 % per hour at most,
  ending at fixed prices that show the layout's widest cases: $0.001804, $0.0002117, $0.002117
  and a large $1,234.57, with 24-hour changes of −4.21 %, +1.35 %, −0.83 % and −12.57 %), and fake
  mining rates (`mining_rates.json`: 40, 30, 60, 50);
- a few weekly `[Sample]` events from two weeks back to four ahead: past ones `done`, one moved
  by two overrides (the later wins), one canceled this week, one inactive (never shown) and one
  with a non-web link (shown as text); one occurrence per announcing channel, as the bot keeps
  them: the Quiz Night on two channels at one place, the Friday Battles on three (Discord and
  Telegram at one place, YouTube at its own with its own link), each listed once;
- event images: three events name one on the fixture's own host `images.bot-fixtures.test`
  (drawn into `data/bot-fixtures/images/`), one a plain `http://` image the guard refuses. In
  development only, the server answers that reserved host from those files
  (`server/src/bots/fixtureNetwork.js`): the guard stays on, the host gets a public placeholder
  address and only its connection is dialled locally, as in the link-preview tests. No other
  host is reached; with a copy of the real bot (no `images/` folder beside it) development uses
  the real internet.

`npm run dev` points `PRICE_BOT_DB`, `EVENT_BOT_DB` and `PRICE_BOT_MINING_RATES` at these files when
neither the shell nor `.env` sets them. A key set to an empty value in `.env` keeps that bot off, to
see the "not connected" state. No real bot data is ever in the repository. Run the script again to
move the sample week to the current one.

## Tests

- `server/test/botData.test.js`: not connected; latest prices, change and sparkline; history per
  range with at most 500 points; never written; the five-minute cache; the rate limit; the
  event week with overrides, canceled and inactive events, only web links and never the bot's
  image URL; 503
  for an unreadable file.
- `client/src/prices/prices.test.jsx`: the home tiles (prices, changes, each linking to its
  coin's chart; without the bot no prices or links, and the note); `/info/prices` (token and range asked for, hover and
  arrow keys read a price at local time; "not connected"); the formats.
- `client/src/pages/eventsPage.test.jsx`: the bot week at local times across daylight saving,
  canceled, text only and safe links, the week asked for, "not connected"; a site call of the
  week among the bot's events.
- `client/src/pages/LandingPage.test.jsx`: "Up next" (the next two scheduled occurrences that
  have not started; "not connected"; merged with the site's calls by time, live and planned
  only; bot events only while calls are not set up).
- `server/test/botImages.test.js`: an event's image fetched, re-encoded as WebP without
  metadata, stored by the URL's hash and served from this site; a private address, plain http,
  a non-image or an image over 50 megapixels refused (48 used); at most once a day.
- `server/test/botMiningRates.test.js`: the bot's file format; a missing season or a rate of 0
  (the bot's own loader tests) not available; re-read at most every 5 minutes.
- `client/src/prices/fairPrice.test.js`: the bot's `test_fair_prices.py` cases with their
  numbers, the whole table worked out by hand, a missing price, the conversions and hours.
- `client/src/prices/fairAndConverter.test.jsx`: the table and the converter on the page; ETH
  only while connected; without the mining rates.
- `server/test/referencePrices.test.js`: not connected without a key; the first run (coin ids,
  USD, the key only in the header, the pause), the next hour, the next day without data over a
  year old; a failure keeps the prices, logs once and waits an hour.
- `client/src/prices/referencePrices.test.jsx`: the reference row with CoinGecko's attribution,
  its chart and ranges, ETH in the converter, "not connected", the home tiles unchanged.
- `client/e2e/prices.spec.js` (real browser, the price answers stubbed): the converter's fields
  are named exactly "Amount", "From" and "To", and Autumn into ETH shows Autumn's mining time only.
- `client/src/prices/coinSelection.test.js`: the address read in button order with Spring as the
  fallback, coins without a price never shown, the last coin stays, "All coins" and back; one scale
  for several lines, a gap leaves a gap.
- `client/src/prices/comparisonChart.test.jsx`: two coins as % change with a 0 % line, heading
  and legend; the read-out per coin; one coin in US dollars; picking writes the address; "All
  coins"; a coin without price disabled; a data gap leaves a gap in the line.
- `client/e2e/events.spec.js`: the real server reading a fixture event bot; no events editor in
  the admin area.
- `server/test/info.test.js`: the info slug `prices` is reserved (`/info/prices` is this page).
- `server/test/botAdminAuthorize.test.js`: the bot admin page's authorize answer for every kind of
  visitor, the Origin rule and the audit entry of a change, no-store, nothing of the request
  repeated, off without `BOT_ADMIN_EMBEDDED`; the session's `features.botAdmin`.
- `client/src/pages/manageBotPages.test.jsx`: Manage events only for staff and only while set
  up; the frame when the health check answers, the message and Retry when not; staff without 2FA.
- `client/e2e/manageEvents.spec.js` (real browser, the session's feature and the bot stubbed):
  the item for staff only, the frame loading the stub page and filling the content area, Retry.
