// ============================================================
// File:        serviceWorkerPlugin.js
// Path:        client/serviceWorkerPlugin.js
// Project:     Seasonal Entertainment
// Description: The site's service worker as served at /sw.js (docs/CALLS.md, "Push when a call
//              starts"): src/app/sw.js as it is, which checks the notification click's target by
//              the same rule as the login's ?next= (the kit's isLocalPath, written out in the
//              worker: decided 2026-11-13, 2026-12-29). The dev
//              server answers /sw.js with it; a build writes it to dist/sw.js. Text, not a
//              bundle: a classic service worker has no imports, and a module service worker
//              does not run in every browser the site supports.
// ============================================================

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const clientDir = path.dirname(fileURLToPath(import.meta.url));
const read = (...parts) => readFileSync(path.join(clientDir, ...parts), 'utf8');

export const serviceWorkerSource = () => read('src', 'app', 'sw.js');

export function serviceWorkerPlugin() {
  return {
    name: 'se-service-worker',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/sw.js') return next();
        res.setHeader('Content-Type', 'text/javascript');
        res.end(serviceWorkerSource());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorkerSource() });
    },
  };
}
