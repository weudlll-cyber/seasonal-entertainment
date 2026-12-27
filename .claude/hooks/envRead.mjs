/**
 * @file   .claude/hooks/envRead.mjs
 * @brief  Which commands read a .env file (for ./command-guard.mjs).
 *
 * Responsibility: a .env file holds secrets and no session reads it (owner decision 2026-12-27).
 *                 `readsEnv(name, args)` says whether a reading command (cat, head, tail, less, more,
 *                 type, Get-Content, grep, rg, sed, awk, cp and the like) is given one; `gitReadsEnv`
 *                 says it for the git subcommands that print a file's contents, also from history
 *                 (`git show HEAD:.env`); `inputsEnv` says it for a `< .env` written without a space,
 *                 which the scan hands over as a redirection. A file is named by its last path part
 *                 (`app/.env.local`, `HEAD:.env`, `--file=.env`), by a glob that matches one
 *                 (`.env*`, `.e?v`) or by a part the shell builds (`.e$x`; for a command that prints
 *                 whole files, any `$x`). `.env.example` is the one file that stays readable. The
 *                 first word that is not an option of a search command is its pattern, not a file.
 * Copies:         copied unchanged from seasonal-kit (docs/templates/claude/); change it in the kit only.
 * Depends on:     nothing
 * Source:         new (owner decision 2026-12-27).
 */

// Commands that print the contents of the files they are given.
const READERS = new Set([
  ...['cat', 'tac', 'nl', 'head', 'tail', 'less', 'more', 'type', 'get-content', 'gc', 'bat'],
  ...['grep', 'egrep', 'fgrep', 'rg', 'ag', 'ack', 'select-string', 'sls', 'sed', 'awk', 'gawk'],
  ...['sort', 'uniq', 'cut', 'paste', 'fold', 'rev', 'column', 'comm', 'diff', 'cmp', 'strings'],
  ...['xxd', 'od', 'hexdump', 'base64', 'jq', 'yq', 'source', '.', 'cp', 'copy', 'copy-item'],
]);
// Of those, the ones whose every argument is a file: an argument built by the shell is refused.
const DUMPERS = new Set(['cat', 'tac', 'nl', 'type', 'get-content', 'gc', 'more', 'less', 'bat']);
// Of those, the ones whose first word that is not an option is a pattern or a script.
const PATTERNED = new Set([
  ...['grep', 'egrep', 'fgrep', 'rg', 'ag', 'ack', 'select-string', 'sls'],
  ...['sed', 'awk', 'gawk', 'jq', 'yq'],
]);
const GIT_READS = new Set(['show', 'cat-file', 'diff', 'log', 'blame', 'grep']);
const ENV_NAME = /^\.env(\..*)?$/i;
const ENV_GLOB_SAMPLES = ['.env', '.env.local', '.env.production', '.env.examplex'];

/**
 * Whether a glob (`.env*`, `.e?v`) would match a .env file; one that cannot be turned into a
 * pattern counts as a match, because the guard cannot read it.
 * @param {string} base
 * @returns {boolean}
 */
function globHitsEnv(base) {
  if (!/[*?[]/.test(base) || !base.startsWith('.')) return false;
  const escaped = base.replace(/[.+^${}()|\\]/g, String.raw`\$&`);
  try {
    const pattern = new RegExp(`^${escaped.replaceAll('*', '.*').replaceAll('?', '.')}$`);
    return ENV_GLOB_SAMPLES.some((name) => pattern.test(name));
  } catch {
    return true;
  }
}

/**
 * Whether one argument names a .env file.
 * @param {string} arg
 * @param {boolean} whole the command prints every file it is given
 * @returns {boolean}
 */
function namesEnv(arg, whole) {
  const value = /^--?[A-Za-z-]*=/.test(arg) ? arg.slice(arg.indexOf('=') + 1) : arg;
  const base = value.split(/[\\/:]/).pop() ?? '';
  if (ENV_NAME.test(base)) return base.toLowerCase() !== '.env.example';
  if (/\$[({A-Za-z_]/.test(base)) return whole || base.startsWith('.');
  return globHitsEnv(base);
}

// `-e` or `-f` (`--regexp`, `--file`) gives the pattern, so then every word may be a file.
/** @param {string[]} args */
function withoutPattern(args) {
  if (args.some((a) => /^-[a-zA-Z]*[ef]|^--(regexp|file)/.test(a))) return args;
  const at = args.findIndex((a) => !a.startsWith('-'));
  return at === -1 ? args : args.filter((_, i) => i !== at);
}

/**
 * @param {string} name the command's name (lower case, no path or extension)
 * @param {string[]} args
 * @returns {boolean}
 */
export function readsEnv(name, args) {
  if (!READERS.has(name)) return false;
  const files = PATTERNED.has(name) ? withoutPattern(args) : args;
  return files.some((a) => namesEnv(a, DUMPERS.has(name)));
}

/**
 * @param {string} sub a git subcommand
 * @param {string[]} rest what follows it
 * @returns {boolean}
 */
export const gitReadsEnv = (sub, rest) =>
  GIT_READS.has(sub) && rest.some((a) => namesEnv(a, false));

/**
 * @param {string} token one redirection from the scan
 * @returns {boolean}
 */
export const inputsEnv = (token) =>
  /^<(?![<(])/.test(token) && namesEnv(token.replace(/^<&?/, ''), false);
