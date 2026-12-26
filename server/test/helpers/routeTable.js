// ============================================================
// File:        routeTable.js
// Path:        server/test/helpers/routeTable.js
// Project:     Seasonal Entertainment
// Description: Lists every route of the app with its full path, methods and access level. Express
//              keeps a router's mount path only inside a compiled matcher, so the paths the app
//              mounts its routers at are written down here (API_MOUNTS, the api.use(...) lines of
//              app.js and chat/mount.js); each router is matched to exactly one of them, and a
//              router mounted anywhere else, or a listed mount nothing uses, throws: a new mount
//              fails every test that reads this table until it is listed.
// ============================================================

import { accessLevelOf } from '../../src/http/access.js';

// Where app.js and chat/mount.js mount routers on /api (api.use(path, router)).
export const API_MOUNTS = [
  '/2fa',
  '/admin/audit',
  '/admin/chat/media',
  '/admin/chat/rooms',
  '/admin/embed-origins',
  '/admin/games',
  '/admin/info',
  '/admin/outage-alert',
  '/admin/recap',
  '/admin/settings',
  '/admin/users',
  '/auth',
  '/banner',
  '/bot-admin',
  '/bot-events',
  '/calls',
  '/chat',
  '/chat/direct',
  '/chat/direct-reports',
  '/chat/favourites',
  '/embed',
  '/games',
  '/info',
  '/keys',
  '/members',
  '/polls',
  '/price-bot-admin',
  '/prices',
  '/profile',
  '/public',
  '/push',
  '/reference-prices',
];

// Mounted only while Discord login is set up (app.js); the test app has none.
const DISCORD_MOUNTS = ['/admin/discord', '/auth/discord'];

const matches = (layer, path) => layer.matchers.some((match) => match(path));
const parentOf = (path) => path.slice(0, path.lastIndexOf('/')) || '/';

// The one listed mount a router layer is at: the listed path it matches whose parent it does not.
function mountOf(layer) {
  const found = [...API_MOUNTS, ...DISCORD_MOUNTS].filter(
    (path) => matches(layer, path) && !matches(layer, parentOf(path))
  );
  if (found.length !== 1) {
    throw new Error(`a router is mounted at a path not in API_MOUNTS (matched: ${found})`);
  }
  return found[0];
}

// [{ method, path, level, params }] for every route under /api.
export function apiRoutes(app) {
  const routes = [];
  const used = new Set();
  const walk = (stack, prefix) => {
    for (const layer of stack) {
      if (layer.route) {
        const { path, stack: handlers, methods } = layer.route;
        if (typeof path !== 'string') throw new Error('a route path that is not a string');
        const level = accessLevelOf(handlers[0]?.handle);
        for (const method of Object.keys(methods)) {
          routes.push({ method, path: prefix + path, level, params: path.match(/:\w+/g) ?? [] });
        }
      } else if (layer.handle?.stack) {
        if (!layer.slash) {
          if (prefix) throw new Error('a router mounted inside a mounted router');
          const mount = mountOf(layer);
          used.add(mount);
          walk(layer.handle.stack, mount);
        } else walk(layer.handle.stack, prefix);
      }
    }
  };
  const api = app.router.stack.find((layer) => layer.handle?.stack && matches(layer, '/api'));
  walk(api.handle.stack, '');
  const unused = API_MOUNTS.filter((mount) => !used.has(mount));
  if (unused.length) throw new Error(`mounts in API_MOUNTS that no router uses: ${unused}`);
  return routes.map((route) => ({ ...route, path: `/api${route.path}` }));
}
