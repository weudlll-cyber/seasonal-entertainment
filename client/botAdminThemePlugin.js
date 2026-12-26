// ============================================================
// File:        botAdminThemePlugin.js
// Path:        client/botAdminThemePlugin.js
// Project:     Seasonal Entertainment
// Description: The theme stylesheet of the embedded bot admin pages (docs/BOTS.md, "Theme for
//              the embedded bot pages"; decided 2026-12-06), served at the fixed same-origin
//              address /bot-admin-theme.css: the site's own tokens (src/styles/tokens.css, the
//              light set on :root and the dark set on :root[data-theme="dark"]), its Luxora
//              Grotesk @font-face rules (src/styles/fonts.css) with the font files at the stable
//              addresses /bot-admin-theme/fonts/<file>.woff2, and the component layer under
//              html.se-embed (src/styles/botAdminTheme.css). Made from those files each time
//              (the dev server on every request, a build once), never a copy kept by hand, and
//              with no content hash in any name: the bots link it by its fixed address. The server
//              sends it with Cache-Control: no-cache (server/src/app.js) so a site update reaches
//              the bots; the dev server does the same.
// ============================================================

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const clientDir = path.dirname(fileURLToPath(import.meta.url));
const styles = (file) => readFileSync(path.join(clientDir, 'src', 'styles', file), 'utf8');
const fontDir = path.join(clientDir, 'src', 'assets', 'fonts');

const THEME_FILE = 'bot-admin-theme.css';
const THEME_URL = `/${THEME_FILE}`;
// Where the fonts are served; the build writes them to the same place under dist/.
const FONT_URL = '/bot-admin-theme/fonts/';

const fontFiles = () => readdirSync(fontDir).filter((file) => file.endsWith('.woff2'));

// The stylesheet's text: tokens, then the font faces (their addresses made stable), then the
// component layer.
export function botAdminThemeCss() {
  const fonts = styles('fonts.css').replaceAll('../assets/fonts/', FONT_URL);
  return [
    "/* Generated from the site's own styles (client/botAdminThemePlugin.js): do not edit. */",
    styles('tokens.css'),
    fonts,
    styles('botAdminTheme.css'),
  ].join('\n');
}

export function botAdminThemePlugin() {
  return {
    name: 'se-bot-admin-theme',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? '';
        if (url === THEME_URL) {
          res.setHeader('Content-Type', 'text/css; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          return res.end(botAdminThemeCss());
        }
        if (!url.startsWith(FONT_URL)) return next();
        const font = url.slice(FONT_URL.length);
        if (!fontFiles().includes(font)) return next();
        res.setHeader('Content-Type', 'font/woff2');
        res.end(readFileSync(path.join(fontDir, font)));
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: THEME_FILE, source: botAdminThemeCss() });
      for (const font of fontFiles()) {
        this.emitFile({
          type: 'asset',
          fileName: `${FONT_URL.slice(1)}${font}`,
          source: readFileSync(path.join(fontDir, font)),
        });
      }
    },
  };
}
