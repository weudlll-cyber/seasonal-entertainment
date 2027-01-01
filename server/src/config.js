// ============================================================
// File:        config.js
// Path:        server/src/config.js
// Project:     Seasonal Entertainment
// Description: Reads the runtime configuration from environment variables at start time.
//              Nothing is baked into a build, so one build runs on any host. Every key is
//              listed in .env.example (test/envExample.test.js) and docs/ARCHITECTURE.md.
//              The call service's keys are read by calls/config.js, Discord's by
//              discord/config.js; what production refuses
//              to start with is checked by productionConfig.js. Values marked "default of a
//              site setting" only start that setting off: at runtime the setting rules
//              (settings/groups/, docs/SETTINGS.md).
// ============================================================

import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GIF_LIMITS, STICKER_LIMITS } from '@seasonal-entertainment/shared/adminLimits.js';
import { readCallsConfig } from './calls/config.js';
import { readDiscordConfig } from './discord/config.js';
import { readEmbeddedGames, readLocalOrigins } from './games/embedded.js';
import { readPushConfig } from './push/config.js';
import { SECRET_MIN, checkProduction } from './productionConfig.js';
import { readSecretKey } from './secretKey.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ENV_FILE = path.join(repoRoot, '.env');

function readInt(env, name, fallback, min, max) {
  const value = Number(env[name] ?? fallback);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}, got "${env[name]}"`);
  }
  return value;
}

function readBool(env, name, fallback) {
  const value = env[name];
  if (value === undefined || value === '') return fallback;
  if (value === 'true' || value === 'false') return value === 'true';
  throw new Error(`${name} must be "true" or "false", got "${value}"`);
}

// A switch written as 1 (on) or 0 / unset (off), as the installer writes it (BOT_ADMIN_EMBEDDED).
function readOnOff(value, name) {
  if (value === undefined || value === '' || value === '0') return false;
  if (value === '1') return true;
  throw new Error(`${name} must be "1" or "0", got "${value}"`);
}

// The games' sync token: at least SECRET_MIN characters, or none.
function readSyncToken(value) {
  if (value === undefined || value === '') return null;
  if (value.length < SECRET_MIN) {
    throw new Error(`GAMES_SYNC_TOKEN must have at least ${SECRET_MIN} characters`);
  }
  return value;
}

// Production refuses to start without a secret; development gets a random one per start
// (sessions then end on every restart) and a warning, as in the race game.
function readSessionSecret(env, isProduction) {
  if (env.SESSION_SECRET) return env.SESSION_SECRET;
  if (isProduction) throw new Error('SESSION_SECRET is required in production');
  console.warn('[config] SESSION_SECRET not set: using a random one, sessions end on restart');
  return randomBytes(32).toString('hex');
}

// Organisers and admins must use 2FA. Switching that off is for local development only.
function readStaff2fa(env, isProduction) {
  const required = readBool(env, 'REQUIRE_STAFF_2FA', true);
  if (!required && isProduction)
    throw new Error('REQUIRE_STAFF_2FA=false is not allowed in production');
  return required;
}

export function readConfig(env = process.env) {
  const isProduction = env.NODE_ENV === 'production';
  const publicOrigin = env.PUBLIC_ORIGIN || null;
  const databasePath = path.resolve(
    env.DATABASE_PATH ?? path.join(repoRoot, 'data', 'seasonal.db')
  );
  const config = {
    isProduction,
    host: env.HOST ?? '127.0.0.1',
    port: readInt(env, 'PORT', 3800, 1, 65535),
    // Built client served in production; missing folder simply means "API only".
    clientDist: path.resolve(env.CLIENT_DIST ?? path.join(repoRoot, 'client', 'dist')),
    databasePath,
    // Chat media files (library and link-preview images), served at /media.
    mediaDir: path.resolve(env.MEDIA_DIR ?? path.join(repoRoot, 'data', 'media')),
    // Deleted accounts (id, name, time; 30 days), outside the backups so a restore deletes them
    // again (accounts/deletionJournal.js); beside the database unless set.
    deletionJournal: path.resolve(
      env.DELETION_JOURNAL ?? path.join(path.dirname(databasePath), 'account-deletions.jsonl')
    ),
    // Chat file uploads by members (decided 2026-10-17): images and PDF.
    uploads: {
      maxBytes: 10 * 1024 * 1024, // per file; default of a site setting (in MB)
      dailyBytes: 50 * 1024 * 1024, // per member in 24 hours; default of a site setting (in MB)
      thumbWidth: 480,
      pendingMinutes: 60, // uploaded but never sent: deleted after this
      nameMax: 100, // the original file name, kept as display text only
    },
    // The most pixels (width x height, of one frame) an image from a member or from the internet
    // may have: chat uploads, link-preview images and the event bot's images, read from the
    // header before any decoding (decided 2026-10-23). A small file can claim a huge picture;
    // decoding it costs memory. Default of a site setting (in megapixels).
    imageMaxPixels: 50_000_000,
    // Library upload limits per pack kind (decided 2026-10-17).
    media: {
      sticker: { ...STICKER_LIMITS },
      gif: { ...GIF_LIMITS },
    },
    // The site's own origin (https://...), used by the CSRF and WebSocket origin checks.
    // Without it, the request's own Host header is taken: right locally, wrong behind a proxy.
    publicOrigin,
    trustProxy: readInt(env, 'TRUST_PROXY', 0, 0, 10),
    sessionSecret: readSessionSecret(env, isProduction),
    // Encrypts 2FA secrets at rest (secretKey.js, twofa/secretBox.js).
    secretKey: readSecretKey(env.SECRET_ENCRYPTION_KEY, isProduction),
    // Keys the hashes of new 2FA recovery codes (twofa/store.js; decided 2026-11-22). Its own
    // key, never the one above: losing that one leaves the recovery codes as the way back in.
    recoveryCodeKey: readSecretKey(env.RECOVERY_CODE_KEY, isProduction, 'RECOVERY_CODE_KEY'),
    cookieSecure: readBool(env, 'COOKIE_SECURE', isProduction),
    // Strict: a state-changing request without Origin/Referer is refused. Stricter than the
    // race game (strict there only in production); curl users send an Origin header.
    csrfStrict: readBool(env, 'CSRF_STRICT', true),
    bootstrapToken: env.BOOTSTRAP_TOKEN || null,
    bcryptCost: readInt(env, 'BCRYPT_COST', 12, 4, 15),
    requireStaff2fa: readStaff2fa(env, isProduction),
    // The call service (LiveKit, docs/CALLS.md); null when not configured (feature off).
    calls: readCallsConfig(env, isProduction),
    // Discord login and roles (docs/AUTH.md, "Discord"); null when not configured (feature off).
    discord: readDiscordConfig(env, publicOrigin),
    chat: {
      // Messages older than this are deleted by the retention job. Default of a site setting.
      retentionDays: readInt(env, 'CHAT_RETENTION_DAYS', 90, 1, 3650),
      // Per sender; guests stricter (decided 2026-10-17). Each max is the default of a site
      // setting; the window stays.
      rate: {
        member: { windowMs: 10_000, max: 5 },
        guest: { windowMs: 10_000, max: 2 },
      },
      // Open live connections (security check 2026-10-22): per member account, all tabs, the
      // drawer and embedded chats together; per address for guests without an account. Both
      // defaults of site settings.
      maxConnectionsPerMember: readInt(env, 'CHAT_MAX_CONNECTIONS_PER_MEMBER', 5, 1, 100),
      maxGuestConnectionsPerIp: readInt(env, 'CHAT_MAX_GUEST_CONNECTIONS_PER_IP', 20, 1, 1000),
    },
    // Link previews in the chat (decided 2026-10-17). Only LINK_PREVIEWS is an env key: the
    // default of both preview settings (rooms, direct messages).
    linkPreviews: {
      enabled: readBool(env, 'LINK_PREVIEWS', true),
      timeoutMs: 5000, // page and image together
      maxRedirects: 3,
      maxHtmlBytes: 1024 * 1024,
      maxImageBytes: 1024 * 1024,
      imageMaxWidth: 480,
      cacheHours: 24,
      perUser: { windowMs: 60 * 60_000, max: 30 }, // fetches per member
      overall: { windowMs: 60_000, max: 60 }, // fetches for the whole site
      userAgent:
        'SeasonalEntertainmentPreview/1.0 (link previews for the Seasonal Entertainment chat)',
      titleMax: 120,
      descriptionMax: 300,
      siteNameMax: 60,
    },
    // The owner's bots' databases, read-only (docs/BOTS.md); null: that feature is off.
    bots: {
      priceDb: env.PRICE_BOT_DB ? path.resolve(env.PRICE_BOT_DB) : null,
      eventDb: env.EVENT_BOT_DB ? path.resolve(env.EVENT_BOT_DB) : null,
      // The price bot's mining_rates.json (tokens mined per hour), for the fair price.
      miningRates: env.PRICE_BOT_MINING_RATES ? path.resolve(env.PRICE_BOT_MINING_RATES) : null,
      cacheMs: 5 * 60_000, // answers kept in memory this long
      // The event bot's images, fetched by this server (bots/images.js), once a day per URL.
      // Up to 10 MB and 15 s per download (link previews keep 2 MB): the bot's own images are
      // designer PNGs of 3-3.5 MB at 1536 x 1024 (six were refused at 2 MB, 2026-11-01). Only the
      // 640px WebP copy is kept and served; the pixel limit still guards the decoding.
      images: {
        maxBytes: 10 * 1024 * 1024,
        maxWidth: 640,
        timeoutMs: 15_000,
        maxRedirects: 3,
        userAgent: 'SeasonalEntertainmentEventImages/1.0 (event images for Seasonal Entertainment)',
      },
    },
    // The event bot's admin page embedded at /bot-admin/ (docs/BOTS.md, "The event bot's admin
    // page"): the host's nginx asks GET /api/bot-admin/authorize before every request to it.
    // Off: that route answers 404 and the sidebar has no "Manage events".
    botAdminEmbedded: readOnOff(env.BOT_ADMIN_EMBEDDED, 'BOT_ADMIN_EMBEDDED'),
    // The same for the price bot's admin page at /price-bot-admin/ (admins only; GET
    // /api/price-bot-admin/authorize; the sidebar's "Manage price bot").
    priceBotAdminEmbedded: readOnOff(env.PRICE_BOT_ADMIN_EMBEDDED, 'PRICE_BOT_ADMIN_EMBEDDED'),
    // The embedded games at /games/<slug> (games/embedded.js; docs/AUTH.md, "Embedded games"):
    // the host's nginx asks GET /api/games/<slug>/authorize who the visitor is; each game reads
    // the account-changes feed (deleted, locked, unlocked, rights; accounts/accountChanges.js)
    // over the local port with syncToken, one for all games (the installer's root-only
    // /etc/seasonal/games-sync-token, passed in site.env; null: the feed refuses everyone).
    // embedded: the switched-on slugs (GAMES_EMBEDDED); a game not in it: both routes answer 404.
    // localOrigins: where the site asks a game for a member's results, with the same token
    // (GAMES_LOCAL_ORIGINS; games/memberSummary.js); a game without one shows none.
    games: {
      embedded: readEmbeddedGames(env.GAMES_EMBEDDED),
      syncToken: readSyncToken(env.GAMES_SYNC_TOKEN),
      localOrigins: readLocalOrigins(env.GAMES_LOCAL_ORIGINS),
    },
    // Web push when a call starts (push/config.js, docs/CALLS.md); null: off, no switch.
    push: readPushConfig(env),
    // ETH, POL and BTC prices from CoinGecko's free Demo API (reference/, docs/BOTS.md); null:
    // they show as not connected. Calls are spaced by gapMs (about 78 a day in all).
    coingecko: env.COINGECKO_API_KEY
      ? { apiKey: env.COINGECKO_API_KEY, timeoutMs: 10_000, gapMs: 2500 }
      : null,
    // Timers (session sweep, chat retention). Tests switch them off; not an env key.
    backgroundJobs: true,
    // Test tooling (http/requestLog.js): only the browser tests' server sets it, never production.
    requestLog: !isProduction && readBool(env, 'E2E_REQUEST_LOG', false),
    rateLimits: {
      login: { windowMs: 15 * 60_000, max: 10 }, // failed attempts per IP
      // Salt requests per IP, all counted: they never fail, so the login limits above alone
      // would never stop them (a login takes one).
      prelogin: { windowMs: 15 * 60_000, max: 60 },
      loginAccount: { windowMs: 15 * 60_000, max: 10 }, // failed attempts per username
      register: { windowMs: 60 * 60_000, max: 5 }, // registrations per IP
      passwordChange: { windowMs: 15 * 60_000, max: 5 }, // failed attempts per user
      keyHandover: { windowMs: 60 * 60_000, max: 10 }, // new-device requests per account
      safetyMarks: { windowMs: 60_000, max: 30 }, // reads and changes of the sealed marks per account
      bootstrap: { windowMs: 60 * 60_000, max: 10 }, // attempts per IP
      twoFactor: { windowMs: 15 * 60_000, max: 5 }, // failed codes per user / per IP at login
      chatReport: { windowMs: 60_000, max: 10 }, // chat reports per IP
      gamesFeed: { windowMs: 60_000, max: 60 }, // account-changes feed reads per game and address
      memberSearch: { windowMs: 60_000, max: 60 }, // member searches per account
      // Guests per IP, so clearing cookies does not reset them. In memory, no IP is stored.
      chatGuestPost: { windowMs: 60_000, max: 20 }, // guest messages per IP
      chatNewGuest: { windowMs: 60 * 60_000, max: 20 }, // new guest names per IP
      chatUpload: { windowMs: 60_000, max: 10 }, // file uploads per member
      callManage: { windowMs: 60_000, max: 30 }, // call management actions per organiser
      callJoin: { windowMs: 60_000, max: 30 }, // call joins per IP (guests have no account)
      callAction: { windowMs: 60_000, max: 60 }, // hands, stage, mute, spotlight per account
      callCalendar: { windowMs: 60_000, max: 60 }, // calendar files per IP (guests too)
      pollManage: { windowMs: 60_000, max: 30 }, // poll creating, ending, extending per account
      pollVote: { windowMs: 60_000, max: 30 }, // votes per account
      pushSubscribe: { windowMs: 60_000, max: 30 }, // push switch changes and checks per account
      profileEdit: { windowMs: 60_000, max: 30 }, // About me and picture changes per account
      embedToken: { windowMs: 60 * 60_000, max: 30 }, // embed tokens per member (login popup)
      // Price and bot-event reads per IP. The browser tests raise it like apiRead below: a full
      // run on CI met 120 on the prices page (2026-11-12, "Too many attempts").
      botRead: { windowMs: 60_000, max: readInt(env, 'BOT_READS_PER_MINUTE', 120, 10, 1_000_000) },
      // Every GET under /api per IP (the public reads had none of their own): far above what
      // pages ask for (a page load makes a handful), so only a flood meets it. The browser
      // tests raise it: their hundred visitors all come from 127.0.0.1 (playwright.config.js).
      apiRead: { windowMs: 60_000, max: readInt(env, 'API_READS_PER_MINUTE', 1200, 60, 1_000_000) },
    },
  };
  if (isProduction) checkProduction(env, config);
  return config;
}
