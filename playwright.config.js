// ============================================================
// File:        playwright.config.js
// Path:        playwright.config.js
// Project:     Seasonal Entertainment
// Description: Playwright browser tests. Most run against the production shape: the built
//              client served by the real server, one process, on test port 3810, with its OWN
//              temporary database (never the dev one). A Vite dev server on 5390 proxies to
//              that server, so devProxy.spec.js tests the development path too. scripts/e2e.mjs
//              creates and deletes the database directory; a direct "npx playwright test" gets
//              one of its own in the system temp folder. Calls use the run's own LiveKit server
//              in development mode (scripts/calls-dev.mjs, pinned and checksum-checked binary);
//              the event bot is the run's own fake database (scripts/build-bot-fixtures.mjs).
//              A second server on 3811 has Discord switched on, its calls to Discord answered by
//              the server tests' pretend Discord (client/e2e/fakeDiscordPreload.mjs). Web push is on
//              with a key pair derived for the run (the account page's switch shows).
//              On CI a failing test keeps its trace and screenshot for the workflow to upload.
// ============================================================

import { createECDH, createHash } from 'node:crypto';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import {
  CALLS_PORT,
  CALLS_URL,
  DEV_PROXY_PORT,
  DEV_PROXY_URL,
  DISCORD_SERVER_PORT,
  DISCORD_SERVER_URL,
  SERVER_PORT as port,
} from './client/e2e/ports.js';
import { DISCORD_TEST } from './server/test/helpers/fakeDiscord.js';

// Without a build the server answers the API only, and every page check would fail obscurely.
if (!existsSync('client/dist/index.html')) {
  throw new Error('client/dist is missing: run "npm run build" before the browser tests.');
}

// This file is loaded by the runner and again by every worker; the env var makes them all
// agree on one directory per run.
process.env.SE_E2E_DIR ??= mkdtempSync(path.join(tmpdir(), 'se-e2e-'));

// The run's web push key pair, derived from a fixed phrase: the same in every worker, and no
// key-like literal in the repository (gitleaks). It signs nothing but this throw-away run's
// messages; real keys are made by the installer.
const e2ePush = createECDH('prime256v1');
e2ePush.setPrivateKey(createHash('sha256').update('se-e2e-web-push').digest());

// The real server's environment, set explicitly so a local .env (dev database, bootstrap token,
// bot databases, Discord) can never leak in.
const serverEnv = {
  HOST: '127.0.0.1',
  PORT: String(port),
  DATABASE_PATH: path.join(process.env.SE_E2E_DIR, 'e2e.db'),
  // The starter stickers and GIFs are copied here on start (first-start seed).
  MEDIA_DIR: path.join(process.env.SE_E2E_DIR, 'media'),
  SESSION_SECRET: 'e2e-session-secret',
  // 2FA secrets at rest (docs/AUTH.md): a fixed test key, so no development-key warning.
  SECRET_ENCRYPTION_KEY: 'ZTJlLW9ubHktc2VjcmV0LWVuY3J5cHRpb24ta2V5ISE=',
  // The recovery codes' key (docs/AUTH.md), likewise: 32 bytes as base64.
  RECOVERY_CODE_KEY: Buffer.from('e2e-only-recovery-code-key-32-by').toString('base64'),
  // A token only test runs know: the admin spec creates its admin through the real
  // bootstrap route. Not a secret: it only ever unlocks this throw-away database.
  BOOTSTRAP_TOKEN: 'e2e-bootstrap-token',
  // Every test browser comes from 127.0.0.1 and many share the run's admin account, in
  // parallel workers: the chat connection limits (docs/CHAT.md) would count them as one.
  CHAT_MAX_CONNECTIONS_PER_MEMBER: '100',
  CHAT_MAX_GUEST_CONNECTIONS_PER_IP: '1000',
  // The same for reads (GET under /api, 1200 a minute per address): a fast run of the
  // whole suite makes about 1300 in a minute, and the last tests were refused (the call
  // tests' hang on CI, 2026-10-23; docs/AUTH.md).
  API_READS_PER_MINUTE: '100000',
  // And for the price and bot-event reads (120 a minute per address): a full run on CI met
  // it on the prices page, whose history answer became "Too many attempts" (2026-11-12).
  BOT_READS_PER_MINUTE: '100000',
  // A line per request in the server's output (http/requestLog.js): a red night then shows
  // whether a request that got no answer reached the server (docs/BACKLOG.md).
  E2E_REQUEST_LOG: 'true',
  BCRYPT_COST: '4',
  COOKIE_SECURE: 'false',
  PUBLIC_ORIGIN: '',
  // LiveKit's development pair: accepted outside production only (docs/CALLS.md).
  CALLS_URL,
  CALLS_API_KEY: 'devkey',
  CALLS_API_SECRET: 'secret',
  // Recording on (no egress runs: nothing is recorded), so a recording a spec stores in the
  // database is served and shown (recordingShare.spec.js).
  CALLS_RECORDINGS_DIR: path.join(process.env.SE_E2E_DIR, 'recordings'),
  // The event bot, read-only (docs/BOTS.md): the fixture built just before. The price
  // bot stays off, so the home page keeps its season marks (seasonMarks.spec.js).
  BOT_FIXTURE_DIR: path.join(process.env.SE_E2E_DIR, 'bots'),
  EVENT_BOT_DB: path.join(process.env.SE_E2E_DIR, 'bots', 'stannouncebot.db'),
  // Web push on (docs/CALLS.md), so the account page shows its switch (push.spec.js).
  VAPID_PUBLIC_KEY: e2ePush.getPublicKey().toString('base64url'),
  VAPID_PRIVATE_KEY: e2ePush.getPrivateKey().toString('base64url'),
};

// The browsers the site supports, desktop and phone (decided 2026-12-16): Chromium, Firefox and
// WebKit (Safari, also on an iPhone). A change is checked in Chromium alone (the default);
// the nightly browser suite (.github/workflows/browser.yml) runs the whole suite in each, one
// SE_E2E_BROWSERS value per job. "all" runs every project, a comma list picks some.
// WebKit runs with service workers blocked: Playwright's WebKit freezes or reloads pages that a
// service worker controls (found 2026-12-16: registration then hangs on /account), which no
// site code causes. The site's worker only handles web push, so push.spec.js skips WebKit.
const PROJECTS = [
  { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  { name: 'webkit', use: { ...devices['Desktop Safari'], serviceWorkers: 'block' } },
  { name: 'webkit-mobile', use: { ...devices['iPhone 15'], serviceWorkers: 'block' } },
];
const WANTED = process.env.SE_E2E_BROWSERS ?? 'chromium';

export default defineConfig({
  testDir: 'client/e2e',
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: 'list',
  // Every password form derives keys with Argon2id in the browser (about 64 MiB,
  // docs/AUTH.md); with several browsers busy at once on a heavily loaded machine that can pass
  // the default 5 s wait many times over. A real failure still fails, just later.
  expect: { timeout: 20_000 },
  timeout: 90_000,
  // Creates the run's admin (with 2FA) once, after the server is up.
  globalSetup: './client/e2e/globalSetup.js',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    // On CI only: a failing test keeps its trace and a screenshot in test-results/, which the
    // workflow uploads (ci.yml); locally nothing extra is recorded.
    ...(process.env.CI && { trace: 'retain-on-failure', screenshot: 'only-on-failure' }),
  },
  projects: PROJECTS.filter(({ name }) => WANTED === 'all' || WANTED.split(',').includes(name)),
  webServer: [
    {
      command: 'node scripts/calls-dev.mjs',
      // LiveKit answers "OK" on its HTTP port once it is up.
      url: `http://127.0.0.1:${CALLS_PORT}`,
      env: { CALLS_DEV_PORT: String(CALLS_PORT) },
      // Development mode logs every packet at debug level: far too much for the test output.
      stdout: 'ignore',
      stderr: 'ignore',
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // The bots' fake data first (the run's own folder), then the server reading it.
      command: 'node scripts/build-bot-fixtures.mjs && node server/src/index.js',
      url: `http://127.0.0.1:${port}/api/health`,
      // Set explicitly so a local .env (dev database, bootstrap token) can never leak in.
      env: serverEnv,
      // Always a fresh server, so a stale process can never answer for this build.
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // The same server with Discord switched on, its calls to Discord answered by the pretend
      // one (client/e2e/fakeDiscordPreload.mjs): the Discord round trip (discordConfirm.spec.js).
      // A database and media folder of its own; the test client id and secret are the pretend
      // Discord's, nothing real.
      command: 'node --import ./client/e2e/fakeDiscordPreload.mjs server/src/index.js',
      url: `${DISCORD_SERVER_URL}/api/health`,
      env: {
        ...serverEnv,
        PORT: String(DISCORD_SERVER_PORT),
        DATABASE_PATH: path.join(process.env.SE_E2E_DIR, 'discord.db'),
        MEDIA_DIR: path.join(process.env.SE_E2E_DIR, 'discord-media'),
        DISCORD_CLIENT_ID: DISCORD_TEST.clientId,
        DISCORD_CLIENT_SECRET: DISCORD_TEST.clientSecret,
        DISCORD_GUILD_ID: DISCORD_TEST.guildId,
        DISCORD_REDIRECT_URI: `${DISCORD_SERVER_URL}/api/auth/discord/callback`,
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // The development setup: Vite serving the client source and proxying /api and /ws.
      command: 'npm run dev --workspace client',
      url: DEV_PROXY_URL,
      env: { CLIENT_PORT: String(DEV_PROXY_PORT), API_ORIGIN: `http://127.0.0.1:${port}` },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
