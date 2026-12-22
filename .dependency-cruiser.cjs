/**
 * File:        .dependency-cruiser.cjs
 * Path:        .dependency-cruiser.cjs
 * Project:     Seasonal Entertainment
 * Description: Dependency rules for dependency-cruiser, run nightly and report only
 *              (.github/workflows/static.yml, kit K165). All rules `warn`, so the nightly run
 *              stays green: no import cycle; a source file imports no test file; the client
 *              imports nothing from the server's folder and the server nothing from the
 *              client's (they share only the `shared` package).
 * Source:      seasonal-kit docs/templates/dependency-cruiser.cjs (v0.66.11), folders adapted
 */
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'warn',
      comment: 'An import cycle makes load order matter.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-test-import',
      severity: 'warn',
      comment: 'A source file never imports a test file.',
      from: { pathNot: '\\.(test|spec)\\.m?jsx?$|^client/e2e/' },
      to: { path: '\\.(test|spec)\\.m?jsx?$' },
    },
    {
      name: 'client-not-server',
      severity: 'warn',
      comment: 'The client and the server share a package, never each other’s code.',
      from: { path: '^client/src/', pathNot: '\\.(test|spec)\\.m?jsx?$' },
      to: { path: '^server/src/' },
    },
    {
      name: 'server-not-client',
      severity: 'warn',
      comment: 'The server never imports the client.',
      from: { path: '^server/src/', pathNot: '\\.(test|spec)\\.m?jsx?$' },
      to: { path: '^client/src/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)dist/' },
  },
};
