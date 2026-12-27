// ============================================================
// File:        App.jsx
// Path:        client/src/app/App.jsx
// Project:     Seasonal Entertainment
// Description: The client's route table inside the session provider (the two bots' admin pages,
//              /manage-events and /manage-price-bot, are BotAdminFrame with a bot from
//              pages/botAdminBots.js). Every page renders
//              inside Layout, except the embedded chat (/embed/chat, no site shell, for an
//              iframe), its login popup (/embed-login; docs/EMBED.md) and the call view inside
//              a game (/embed/call/:id, and /embed/call/shared for the call shared with the games;
//              docs/GAME-INTEGRATION.md section 9); unknown paths show
//              the 404 page. Heavier pages are loaded on first use (lazyPage: reloads once when
//              the file is gone after an update). The router itself is supplied by main.jsx (or
//              a test). Development builds also route the test pages (devPages/), the fake game
//              of npm run dev:game-status, the call view's test game (/games/call-test/) and the
//              low docked strip's (/games/strip-test/) among them.
// ============================================================

import { DEV_TEST_GAME } from '@seasonal-entertainment/shared/gameRules.js';
import { Navigate, Route, Routes } from 'react-router';
import { KeyProvider } from '../keys/KeyContext.jsx';
import AccountPage from '../pages/AccountPage.jsx';
import CallsPage from '../pages/CallsPage.jsx';
import ChatPage from '../pages/ChatPage.jsx';
import EventsPage from '../pages/EventsPage.jsx';
import GamesPage from '../pages/GamesPage.jsx';
import InfoIndexPage from '../pages/InfoIndexPage.jsx';
import LandingPage from '../pages/LandingPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import { EVENT_BOT, PRICE_BOT } from '../pages/botAdminBots.js';
import NotFoundPage from '../pages/NotFoundPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import RequireUser from '../session/RequireUser.jsx';
import { SessionProvider } from '../session/SessionContext.jsx';
import Layout from './Layout.jsx';
import LazyBoundary from './LazyBoundary.jsx';
import { lazyPage } from './staleChunks.js';

// Loaded when first opened, each as its own chunk, so the first page of a visit does not wait
// for them (docs/DESIGN.md, "Speed"): the heavier pages (the call page with the call service's
// client, the prices page with its chart, info pages with the Markdown renderer), the admin
// area, the bots' admin pages, the embedded views and the last step of a Discord sign-up.
// Layout and AdminLayout hold the boundaries (LazyBoundary) around their outlets. lazyPage
// reloads the page once when a part's file is gone after an update (staleChunks.js).
const AdminAuditPage = lazyPage(() => import('../admin/AdminAuditPage.jsx'));
const AdminChatMediaPage = lazyPage(() => import('../admin/AdminChatMediaPage.jsx'));
const AdminChatPage = lazyPage(() => import('../admin/AdminChatPage.jsx'));
const AdminDiscordPage = lazyPage(() => import('../admin/AdminDiscordPage.jsx'));
const AdminEmbeddingPage = lazyPage(() => import('../admin/AdminEmbeddingPage.jsx'));
const AdminGamesPage = lazyPage(() => import('../admin/AdminGamesPage.jsx'));
const AdminInfoListPage = lazyPage(() => import('../admin/AdminInfoListPage.jsx'));
const AdminLayout = lazyPage(() => import('../admin/AdminLayout.jsx'));
const AdminSettingsPage = lazyPage(() => import('../admin/AdminSettingsPage.jsx'));
const AdminUsersPage = lazyPage(() => import('../admin/AdminUsersPage.jsx'));
const BannerPage = lazyPage(() => import('../pages/BannerPage.jsx'));
const BotAdminFrame = lazyPage(() => import('../pages/BotAdminFrame.jsx'));
const CallPage = lazyPage(() => import('../pages/CallPage.jsx'));
const DiscordSignupPage = lazyPage(() => import('../pages/DiscordSignupPage.jsx'));
const EmbedCallPage = lazyPage(() => import('../embed/EmbedCallPage.jsx'));
const EmbedChatPage = lazyPage(() => import('../embed/EmbedChatPage.jsx'));
const EmbedLoginPage = lazyPage(() => import('../embed/EmbedLoginPage.jsx'));
const EmbedSharedCallPage = lazyPage(() => import('../embed/EmbedSharedCallPage.jsx'));
const InfoEditorPage = lazyPage(() => import('../admin/InfoEditorPage.jsx'));
const InfoPage = lazyPage(() => import('../pages/InfoPage.jsx'));
const MemberProfilePage = lazyPage(() => import('../profiles/MemberProfilePage.jsx'));
const PollsPage = lazyPage(() => import('../pages/PollsPage.jsx'));
const PricesPage = lazyPage(() => import('../prices/PricesPage.jsx'));
const RecordingPage = lazyPage(() => import('../pages/RecordingPage.jsx'));
const RecordingsPage = lazyPage(() => import('../pages/RecordingsPage.jsx'));
const StartPage = lazyPage(() => import('../pages/StartPage.jsx'));

// A route outside the shell: its own boundary; nothing shows for the moment it loads.
function lazyRoute(path, Page) {
  return (
    <Route
      key={path}
      path={path}
      element={
        <LazyBoundary>
          <Page />
        </LazyBoundary>
      }
    />
  );
}

// Test-only pages: routed by the Vite dev server only. In a production build DEV is false, so
// these and the pages' code are left out entirely. devGameRoutes sit outside the shell, as a
// game does; devPageRoutes inside it.
const devGameRoutes = import.meta.env.DEV
  ? [
      lazyRoute(
        'games/call-test',
        lazyPage(() => import('../devPages/GameCallTestPage.jsx'))
      ),
      lazyRoute(
        'games/strip-test',
        lazyPage(() => import('../devPages/StripTestPage.jsx'))
      ),
    ]
  : [];
const devPageRoutes = import.meta.env.DEV
  ? [
      lazyRoute(
        'test/chat-panels',
        lazyPage(() => import('../devPages/ChatPanelsTestPage.jsx'))
      ),
      lazyRoute(
        'test/embed-chat',
        lazyPage(() => import('../devPages/EmbedDemoPage.jsx'))
      ),
      lazyRoute(
        DEV_TEST_GAME.path.slice(1),
        lazyPage(() => import('../devPages/TestGamePage.jsx'))
      ),
    ]
  : [];

export default function App() {
  return (
    <SessionProvider>
      <KeyProvider>
        <Routes>
          {lazyRoute('embed/chat', EmbedChatPage)}
          {lazyRoute('embed-login', EmbedLoginPage)}
          {/* Ahead of :id, which would take "shared" for a call number. */}
          {lazyRoute('embed/call/shared', EmbedSharedCallPage)}
          {lazyRoute('embed/call/:id', EmbedCallPage)}
          {devGameRoutes}
          <Route element={<Layout />}>
            <Route index element={<LandingPage />} />
            <Route path="info" element={<InfoIndexPage />} />
            {/* Before info/:slug: the slug "prices" is reserved on the server too. */}
            <Route path="info/prices" element={<PricesPage />} />
            <Route path="info/:slug" element={<InfoPage />} />
            <Route path="events" element={<EventsPage />} />
            <Route path="games" element={<GamesPage />} />
            <Route path="chat" element={<ChatPage />} />
            <Route path="start" element={<StartPage />} />
            <Route path="calls" element={<CallsPage />} />
            <Route path="calls/recordings" element={<RecordingsPage />} />
            <Route path="polls" element={<PollsPage />} />
            <Route path="calls/:id" element={<CallPage />} />
            <Route path="recordings/:id" element={<RecordingPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="register/discord" element={<DiscordSignupPage />} />
            <Route
              path="account"
              element={
                <RequireUser>
                  <AccountPage />
                </RequireUser>
              }
            />
            {/* Member profiles: signed-in members only (docs/AUTH.md, "Member profiles"). */}
            <Route
              path="members/:username"
              element={
                <RequireUser>
                  <MemberProfilePage />
                </RequireUser>
              }
            />
            <Route
              path="banner"
              element={
                <RequireUser role="organiser">
                  <BannerPage />
                </RequireUser>
              }
            />
            <Route
              path="manage-events"
              element={
                <RequireUser role="organiser">
                  <BotAdminFrame bot={EVENT_BOT} />
                </RequireUser>
              }
            />
            <Route
              path="manage-price-bot"
              element={
                <RequireUser role="admin">
                  <BotAdminFrame bot={PRICE_BOT} />
                </RequireUser>
              }
            />
            <Route
              path="admin"
              element={
                <RequireUser role="admin">
                  <AdminLayout />
                </RequireUser>
              }
            >
              <Route index element={<Navigate to="users" replace />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="info" element={<AdminInfoListPage />} />
              <Route path="info/:id" element={<InfoEditorPage />} />
              <Route path="games" element={<AdminGamesPage />} />
              <Route path="chat" element={<AdminChatPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
              <Route path="embedding" element={<AdminEmbeddingPage />} />
              <Route path="chat-media" element={<AdminChatMediaPage />} />
              <Route path="discord" element={<AdminDiscordPage />} />
              <Route path="audit" element={<AdminAuditPage />} />
            </Route>
            {devPageRoutes}
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </KeyProvider>
    </SessionProvider>
  );
}
