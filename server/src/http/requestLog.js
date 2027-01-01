// ============================================================
// File:        requestLog.js
// Path:        server/src/http/requestLog.js
// Project:     Seasonal Entertainment
// Description: Test tooling, not behaviour: one line when a request arrives and one when it is
//              answered (method, path without its query, status, milliseconds), so a browser
//              test that waits for an answer can be told apart from a request the server never
//              got (docs/BACKLOG.md, the nightly browser suite). Only while config.requestLog is
//              on, which only the browser tests' server sets (E2E_REQUEST_LOG, playwright.config.js)
//              and never in production (config.js).
// ============================================================

// write: where a line goes (the server's output by default; a test hands in its own).
export function requestLog(write = (line) => console.log(line)) {
  return (req, res, next) => {
    const started = Date.now();
    const target = `${req.method} ${req.path}`;
    write(`[request] ${target}`);
    res.on('finish', () =>
      write(`[request] ${target} ${res.statusCode} ${Date.now() - started} ms`)
    );
    next();
  };
}
