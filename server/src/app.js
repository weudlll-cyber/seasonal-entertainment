// ============================================================
// File:        app.js
// Path:        server/src/app.js
// Project:     Seasonal Entertainment
// Description: Builds the Express app (createApp); no listen(), so tests drive it directly.
//              The routes live in the folders of their features and are mounted here; the
//              order matters:
//              1. securityHeaders (with the approved embed origins) runs first, for every path.
//              2. The /api router parses JSON (direct messages first, with their larger limit),
//                 limits GET reads per IP, checks CSRF/Origin, then runs the session, the
//                 current user, the embed token (chat routes only) and the two-factor gate,
//                 so every route below sees them. Each route sets its own access with allow().
//              3. mountChat comes before everything that needs the chat handle (sessions,
//                 notify, images); the Discord routes exist only while Discord is set up.
//              4. /keys is mounted twice (keyRoutes, later keyHandoverRoutes, which needs the
//                 chat's notify). The embedded games' /games routes come before the games
//                 list; the /calls routers with fixed paths (events, recordings) come before
//                 callRoutes, whose /:id would take them.
//              5. Unknown /api paths answer a JSON 404, never the HTML page.
//              6. Only when a built client exists: hashed assets/ cached for a year,
//                 bot-admin-theme.css always checked, a recording's share page with its
//                 preview tags (calls/recordingShare.js), then every other GET falls back to
//                 index.html for the client's routes (both count against the reads per IP).
//              7. errorHandler is last.
//              app.locals holds what index.js and the tests reach: db, chat (the chat's handle)
//              and start() for the background jobs (discord, games, calls, polls, recap,
//              reference); a start() returns what stops the job, or null when it does not run
//              (not set up, no key, no call service, or config.backgroundJobs off).
// ============================================================

import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import { bootstrapRoutes } from './accounts/bootstrap.js';
import { botAdminRoutes, priceBotAdminRoutes } from './bots/adminAuthorizeRoutes.js';
import { botRoutes } from './bots/routes.js';
import { referenceRoutes } from './reference/routes.js';
import { createReferenceSync } from './reference/sync.js';
import { startWeeklyRecap } from './recap/job.js';
import { adminRecapRoutes } from './recap/routes.js';
import { adminAuditRoutes } from './admin/auditRoutes.js';
import { callJoinRoutes } from './calls/joinRoutes.js';
import { callReminderRoutes } from './calls/reminderRoutes.js';
import { sendCallReminders, startCallReminders } from './calls/reminders.js';
import { callEventRoutes } from './calls/eventRoutes.js';
import { callRecordingRoutes } from './calls/recordingRoutes.js';
import { pollRoutes } from './polls/routes.js';
import { pushRoutes } from './push/routes.js';
import { pushSender } from './push/send.js';
import { adminProfileRoutes } from './profiles/adminRoutes.js';
import { memberProfileRoutes, ownProfileRoutes } from './profiles/routes.js';
import { createGameResults } from './games/memberSummary.js';
import { startPollJobs } from './polls/store.js';
import { recordingSharePage } from './calls/recordingShare.js';
import { resumeRecordingStarts } from './calls/recordingStart.js';
import { chapterRoutes } from './calls/chapterRoutes.js';
import { recordingPreviewRoutes } from './calls/recordingPreviewRoutes.js';
import { callRoutes } from './calls/routes.js';
import { callShareRoutes, publicSharedCallRoutes } from './calls/sharedRoutes.js';
import { callSpotlightRoutes } from './calls/spotlightRoutes.js';
import { callStageRoutes } from './calls/stageRoutes.js';
import { createCallService } from './calls/service.js';
import { adminDiscordRoutes } from './discord/adminRoutes.js';
import { createDiscord } from './discord/index.js';
import { startStaleCalls } from './calls/staleCalls.js';
import { mountChat } from './chat/mount.js';
import { adminEmbedRoutes } from './embed/adminRoutes.js';
import { embedTokenAuth } from './embed/auth.js';
import { createEmbedOrigins } from './embed/origins.js';
import { embedRoutes } from './embed/routes.js';
import { adminUserRoutes } from './admin/userRoutes.js';
import { accountRoutes } from './accounts/routes.js';
import { adminGameRoutes } from './games/adminRoutes.js';
import { embeddedGameRoutes } from './games/embeddedRoutes.js';
import { createOpenRounds } from './games/openRounds.js';
import { gameRoutes } from './games/routes.js';
import { allow } from './http/access.js';
import { adminInfoRoutes } from './info/adminRoutes.js';
import { infoRoutes } from './info/routes.js';
import { seasonRoutes } from './season/routes.js';
import { keyHandoverRoutes } from './keys/handover.js';
import { keyRoutes } from './keys/routes.js';
import { csrfGuard } from './http/csrf.js';
import { errorHandler, sendError } from './http/errors.js';
import { makeLimiter } from './http/rateLimit.js';
import { requestLog } from './http/requestLog.js';
import { securityHeaders } from './http/securityHeaders.js';
import { currentUser, sessionMiddleware } from './http/session.js';
import { adminSettingRoutes } from './settings/adminRoutes.js';
import { outageAddressChanged, outageAlertRoutes } from './alerts/routes.js';
import { bannerSettingRoutes } from './settings/bannerRoutes.js';
import { bindSettingsConfig } from './settings/store.js';
import { twoFactorGate } from './twofa/gate.js';
import { twoFactorRoutes } from './twofa/routes.js';
import { jsonBody } from './http/bodies.js';

// previewNetwork: how link previews and the Discord steps' "Icon from link" reach the internet
// (tests replace it); botImageNetwork:
// how the event bot's images are fetched (tests, and development's fixture,
// bots/fixtureNetwork.js); gameStatusNetwork: how the games' sign-up status URLs are read (tests,
// and development's fake status, games/statusFixture.js); callService: the call service (calls/service.js; tests hand in a
// stand-in), built from config by default; discordFetch: how the server reaches Discord's API
// (tests hand in a pretend Discord; discord/).
/**
 * @param {{ buildInfo: any, config: any, db: any, previewNetwork?: any, botImageNetwork?: any,
 *   gameStatusNetwork?: any, callService?: any, discordFetch?: any }} options
 */
export function createApp({
  buildInfo,
  config,
  db,
  previewNetwork,
  botImageNetwork,
  gameStatusNetwork,
  callService = createCallService(config.calls),
  discordFetch = globalThis.fetch,
}) {
  // Settings whose default is a config (env) value read it from here (settings/store.js).
  bindSettingsConfig(db, config);
  const app = express();
  app.disable('x-powered-by');
  // For code that has only the request (the chat viewer's Discord steps, chat/viewer.js).
  app.locals.db = db;
  // Behind a reverse proxy, req.ip and req.protocol come from its X-Forwarded-* headers.
  app.set('trust proxy', config.trustProxy);
  // The foreign sites approved for the embedded chat: its CSP, tokens and sockets (embed/).
  const embedOrigins = createEmbedOrigins(db, config);
  if (config.requestLog) app.use(requestLog());
  app.use(securityHeaders(config, embedOrigins));

  const api = express.Router();
  // Direct messages may carry a link preview's small image inside the ciphertext (docs/CHAT.md):
  // their own, larger limit, parsed before the general one (which then skips the body).
  api.use('/chat/direct', jsonBody('160kb'));
  api.use(jsonBody('100kb'));
  // Every read under /api per IP; writes have their own, stricter limits per route.
  const readsPerIp = makeLimiter(config.rateLimits.apiRead);
  api.use((req, res, next) => (req.method === 'GET' ? readsPerIp(req, res, next) : next()));
  api.use(csrfGuard(config));
  // One session middleware for HTTP and the chat WebSocket upgrade.
  const sessions = sessionMiddleware(db, config);
  api.use(sessions);
  api.use(currentUser(db));
  // An embed token (the chat on an approved foreign site) acts on the chat routes only.
  api.use(embedTokenAuth(db, embedOrigins, config));
  api.use(twoFactorGate(db, config));

  // The whole chat area (docs/CHAT.md). Its handle: index.js attaches the socket and starts
  // it; account routes tell it about ended sessions and changed accounts.
  const chat = mountChat({
    app,
    api,
    db,
    config,
    sessionParser: sessions,
    previewNetwork,
    embedOrigins,
  });
  app.locals.chat = chat;

  // Discord login and roles (docs/AUTH.md, "Discord"): only while set up; otherwise its paths
  // fall through to the API's 404.
  const discord = createDiscord(db, config, {
    fetchImpl: discordFetch,
    chatSessions: chat.sessions,
  });
  if (discord) {
    api.use('/auth/discord', discord.routes());
    // The admins' steps: names, order, role ids, icons (stored through the chat's media).
    api.use('/admin/discord', adminDiscordRoutes(db, chat.images, previewNetwork, chat.sessions));
  }
  app.locals.discord = { start: (log) => discord?.start(log) ?? null };

  api.get('/health', allow('public'), (_req, res) => {
    res.json({ ok: true, version: buildInfo.version, commit: buildInfo.commit });
  });
  api.use('/auth', accountRoutes(db, config, chat, discord));
  api.use('/auth', bootstrapRoutes(db, config));
  api.use('/2fa', twoFactorRoutes(db, config, chat.sessions));
  api.use('/keys', keyRoutes(db, config));
  api.use('/admin/users', adminUserRoutes(db, config, chat, discord));
  // Member profiles (profiles/, docs/AUTH.md "Member profiles"): members only.
  api.use('/admin/users', adminProfileRoutes(db, chat));
  api.use('/members', memberProfileRoutes(db, config, chat, createGameResults(config.games)));
  api.use('/profile', ownProfileRoutes(db, config, chat));
  api.use('/admin/audit', adminAuditRoutes(db));
  api.use('/info', infoRoutes(db));
  // The season in play and the halving days, for the games (season/routes.js).
  api.use('/public', seasonRoutes(db));
  api.use('/admin/info', adminInfoRoutes(db));
  const bots = botRoutes(config, chat.images, botImageNetwork);
  api.use('/prices', bots.prices);
  api.use('/bot-events', bots.events);
  // The host's nginx asks this before every request to the event bot's admin page (/bot-admin/).
  api.use('/bot-admin', botAdminRoutes(db, config));
  api.use('/price-bot-admin', priceBotAdminRoutes(db, config));
  api.use('/reference-prices', referenceRoutes(db, config));
  // The embedded games' sign-in and account feed (games/embeddedRoutes.js), before the list.
  api.use('/games', embeddedGameRoutes(db, config, chat.images.url));
  // The games' open sign-ups (docs/OPEN-ROUNDS.md), shown with each game's card.
  const openRounds = createOpenRounds(db, {
    download: chat.images.download,
    network: gameStatusNetwork,
    siteOrigin: config.publicOrigin,
    embedded: config.games.embedded,
  });
  api.use('/games', gameRoutes(db, openRounds));
  api.use('/admin/games', adminGameRoutes(db, openRounds));
  app.locals.games = { start: () => (config.backgroundJobs ? openRounds.start() : null) };
  api.use('/admin/settings', adminSettingRoutes(db, outageAddressChanged(config)));
  api.use('/admin/outage-alert', outageAlertRoutes(db, config));
  // Organisers change the site banner, and only it (docs/SETTINGS.md, "Who").
  api.use('/banner', bannerSettingRoutes(db));
  api.use('/embed', embedRoutes(db, config, embedOrigins, chat.sessions));
  api.use('/admin/embed-origins', adminEmbedRoutes(db, config, embedOrigins, chat.sessions));
  // Call reminders reach a member's open pages over the chat's live connection.
  const notifyMember = chat.notify.member;
  // A new device asks the member's unlocked ones for the key (keys/handover.js).
  api.use('/keys', keyHandoverRoutes(db, config, notifyMember));
  // Web push when a call starts (push/, docs/CALLS.md); none while no VAPID keys are set.
  api.use('/push', pushRoutes(db, config));
  const pusher = config.push ? pushSender(db, config.push) : null;
  // Not awaited: the call's start answers at once; push/send.js never throws.
  const wentLive = (call) => {
    sendCallReminders(db, notifyMember);
    pusher?.callStarted(call);
  };
  // Before callRoutes: its /:id would take /bot-occurrences.
  api.use('/calls', callEventRoutes(db, config, callService, chat));
  // Before callRoutes too: its /:id would take /recordings (the archive).
  api.use('/calls', callRecordingRoutes(db, config, callService, chat));
  api.use('/calls', chapterRoutes(db, config, callService));
  api.use('/calls', recordingPreviewRoutes(db, config, callService, chat));
  api.use('/calls', callRoutes(db, config, callService, chat, wentLive));
  api.use('/calls', callReminderRoutes(db, config, callService));
  api.use('/calls', callJoinRoutes(db, config, callService, chat));
  api.use('/calls', callStageRoutes(db, config, callService, chat));
  api.use('/calls', callSpotlightRoutes(db, config, callService));
  api.use('/calls', callShareRoutes(db, config, callService, chat));
  // Which call is shared with the games now (calls/sharedRoutes.js).
  api.use('/public', publicSharedCallRoutes(db, callService));
  // start() returns the function that stops both jobs, or null when neither runs.
  app.locals.calls = {
    start: (log) => {
      // Recordings still starting when the server stopped are watched again.
      if (callService && config.calls?.recording) resumeRecordingStarts(db, callService);
      const stops = [
        startStaleCalls(db, config, callService, chat, log),
        callService ? startCallReminders(db, config, notifyMember, log) : null,
      ].filter(Boolean);
      return stops.length ? () => stops.forEach((stop) => stop()) : null;
    },
  };
  // Polls (polls/, docs/POLLS.md): changes reach members' pages over the chat's connection.
  api.use('/polls', pollRoutes(db, config, chat));
  // The polls job (polls/store.js): an ended poll's ballot links go within seconds.
  app.locals.polls = { start: () => (config.backgroundJobs ? startPollJobs(db) : null) };
  // The weekly recap (recap/): posted by the site on Mondays, or now by an admin (audited).
  const recap = { db, config, chat, callsConfigured: Boolean(callService) };
  api.use('/admin/recap', adminRecapRoutes(recap));
  app.locals.recap = { start: (log) => startWeeklyRecap({ ...recap, log }) };
  // The ETH, POL and BTC prices job (reference/sync.js): only with a CoinGecko key and timers on.
  app.locals.reference = {
    start: () =>
      config.coingecko && config.backgroundJobs ? createReferenceSync(db, config).start() : null,
  };

  // Unknown API paths answer JSON, never the HTML page.
  api.use((_req, res) => sendError(res, 404, 'not_found', 'No such API endpoint.'));
  app.use('/api', api);

  // One process in production: the same server hands out the built client.
  if (existsSync(config.clientDist)) {
    // Vite names every file in assets/ by a hash of its content: a changed file gets a new
    // name, so browsers may keep these for a year without asking again (docs/DESIGN.md,
    // "Speed"). Everything else (index.html, /brand/, theme-init.js) is checked on each visit.
    app.use(
      '/assets',
      express.static(path.join(config.clientDist, 'assets'), { immutable: true, maxAge: '365d' })
    );
    // The bot admin pages' theme stylesheet has a fixed name, so it is checked on every use: a
    // site update reaches the bots (client/botAdminThemePlugin.js; docs/BOTS.md).
    app.use(
      express.static(config.clientDist, {
        setHeaders: (res, file) => {
          if (path.basename(file) === 'bot-admin-theme.css')
            res.setHeader('Cache-Control', 'no-cache');
        },
      })
    );
    // A recording's share page: index.html with its preview card's meta tags (recordingShare.js).
    // Each answer reads that file and the database, so it counts against the same reads per IP
    // as /api (flagged by CodeQL, "Missing rate limiting").
    app.get(
      '/recordings/:id',
      allow('public'),
      readsPerIp,
      recordingSharePage(db, config, callService)
    );
    // Any other GET is a client route (/events, /info/faq, ...): the client decides, and
    // shows its own 404 page for paths it does not know. It reads index.html from disk, so it
    // counts against the same reads per IP (CodeQL "Missing rate limiting", decided 2026-12-23).
    app.get('/{*clientRoute}', allow('public'), readsPerIp, (_req, res) => {
      res.sendFile(path.join(config.clientDist, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
