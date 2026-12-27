#!/usr/bin/env node
/**
 * @file   .claude/hooks/command-guard.mjs
 * @brief  A PreToolUse hook that enforces the command rules in every Claude Code session of this
 *         repository: one command per call, no worktrees, no force-push or history rewrite, no
 *         reading a .env file, no git option that runs a program.
 *
 * Responsibility: reads the hook's JSON from stdin and answers with the exit code: 0 lets the call
 *                 through, 2 blocks it with one line on stderr that tells the agent what to do
 *                 instead. For the Bash and PowerShell tools it blocks:
 *                 - a chain: a command that has outside single and double quotes any of `&&`, `||`,
 *                   `;`, a pipe, a second line or a background `&` (./shell-scan.mjs reads the
 *                   command; a heredoc is one command only when it is the only command), unless
 *                   EVERY command in it, and in a command substitution inside it, is on the
 *                   read-only list in ./readOnly.mjs and no redirection writes a file (`2>&1` and
 *                   `>/dev/null` are fine); a chain with any other command is blocked with the
 *                   order to run it alone;
 *                 - `git worktree` (any subcommand), `git push` with `--force`, `-f` (also inside a
 *                   cluster such as `-fu`), `--force-with-lease` or a `+refspec`, and
 *                   `git filter-branch`, `git filter-repo` and `git replace`;
 *                 - a reading command given a .env file (./envRead.mjs: cat, head, tail, less, type,
 *                   Get-Content, grep, rg, sed, cp and the like; also `< .env`, a glob that matches
 *                   one, `git show HEAD:.env`); `.env.example` stays readable;
 *                 - a git option or setting that runs a program or that the guard cannot read
 *                   (./readOnly.mjs `gitRunsProgram`: `-c` of a key that is not harmless,
 *                   `--config-env`, a `git config` that writes such a key, `--exec` and
 *                   `--upload-pack` forms, `submodule foreach`, `bisect run`).
 *                 These blocks apply to every command of a chain, to the text of a command
 *                 substitution (`$(...)` or a pair of backticks; for PowerShell `$(...)` only), to
 *                 a string given to a shell (`bash -c`, `sh -c`, `pwsh -Command`, `cmd /c`), and
 *                 behind a wrapper (`sudo`, `env`, `nice`, ...): a wrapper's own options hide
 *                 nothing, every later word is judged as the start of the command too. For the
 *                 Agent and Task tools it blocks `isolation: "worktree"`, and the EnterWorktree
 *                 tool is blocked. A command that cannot be read reliably (an unbalanced quote, a
 *                 heredoc that does not end, a string or substitution nested more than three deep)
 *                 is blocked, and so is hook input that is not JSON: it fails closed. Everything
 *                 else passes. No dependencies; Node only, the same on Windows and Linux. `check`
 *                 is exported for the tests.
 * Copies:         copied unchanged from seasonal-kit (docs/templates/claude/); change it in the kit only.
 * Depends on:     ./shell-scan.mjs, ./readOnly.mjs, ./envRead.mjs, node:fs, node:url
 * Source:         new (owner decision 2026-12-03: the rules are enforced by a hook, not only by
 *                 instructions; read-only chains: 2026-12-22; K273: 2026-12-27).
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { gitReadsEnv, inputsEnv, readsEnv } from './envRead.mjs';
import { gitRunsProgram, notReadOnly, redirectOk } from './readOnly.mjs';
import { scan } from './shell-scan.mjs';

export { scan };

// A chain (&&, ||, ;, a pipe, a second line) passes only when every command in it is on the read-only
// list in ./readOnly.mjs and nothing writes a file; anything else runs alone, one command per call.
const chainBlocked = (/** @type {string} */ what) =>
  `Run one command per tool call: a chain passes only when every command in it is read-only (git status/log/diff/show, ls, cat, rg, wc, ...) and writes no file; run ${what} alone.`;
const UNREADABLE =
  'Cannot read this command reliably (an unbalanced quote or a heredoc that does not end): send one plain command.';
const TOO_DEEP =
  'Cannot read this command reliably (command strings or substitutions nested more than three deep): send one plain command.';
const NO_WORKTREE = 'No git worktree: work on a branch in this checkout.';
const NO_FORCE =
  'No force-push (--force, -f, --force-with-lease, +refspec): push the branch normally and never rewrite published history.';
const NO_REWRITE =
  'No history rewrite (git filter-branch, filter-repo, replace): add a new commit instead.';
const NO_ENTER_WORKTREE =
  'No EnterWorktree: work on a branch in this checkout (the same rule as git worktree).';
const NO_ISOLATION =
  'No isolation "worktree" for agents: run the agent without isolation, or do the work yourself.';
const NO_ENV =
  'No reading a .env file (it holds secrets): read .env.example, or ask the owner for the names of the variables.';
const NO_PROGRAM =
  'No git option or setting that runs a program or that the guard cannot read (-c, --config-env, core.pager, core.sshCommand, alias, --upload-pack, --exec, submodule foreach, bisect run): run the plain git command, or ask the owner to change the setting.';

// Words that only run what follows them.
const WRAPPERS = new Set([
  'sudo',
  'env',
  'command',
  'exec',
  'nohup',
  'time',
  'nice',
  'builtin',
  '&',
]);
// The option that hands a shell its command string, by shell.
const SHELLS = new Map([
  ['bash', ['-c', '-lc']],
  ['sh', ['-c', '-lc']],
  ['zsh', ['-c', '-lc']],
  ['dash', ['-c']],
  ['pwsh', ['-command', '-c']],
  ['powershell', ['-command', '-c']],
  ['cmd', ['/c', '/k']],
]);
// git's options that take the next word as their value.
const GIT_VALUED = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path']);

/** @param {string} word */
const nameOf = (word) =>
  (word.split(/[\\/]/).pop() ?? '').toLowerCase().replace(/\.(exe|cmd|bat)$/, '');

/**
 * @param {string[]} args what follows `git push`
 * @returns {boolean}
 */
function forcesPush(args) {
  return args.some(
    (a) => a.startsWith('--force') || /^-[a-zA-Z]*f[a-zA-Z]*$/.test(a) || a.startsWith('+'),
  );
}

/**
 * @param {string[]} args what follows `git`
 * @returns {string | null}
 */
function gitReason(args) {
  let at = 0;
  while (at < args.length && (args[at] ?? '').startsWith('-')) {
    at += GIT_VALUED.has(args[at] ?? '') ? 2 : 1;
  }
  const found = subReason(args[at] ?? '', args.slice(at + 1));
  return found ?? (gitRunsProgram(args) ? NO_PROGRAM : null);
}

/**
 * @param {string} sub the git subcommand
 * @param {string[]} rest what follows it
 * @returns {string | null}
 */
function subReason(sub, rest) {
  if (sub === 'worktree') return NO_WORKTREE;
  if (['filter-branch', 'filter-repo', 'replace'].includes(sub)) return NO_REWRITE;
  if (sub === 'push' && forcesPush(rest)) return NO_FORCE;
  return gitReadsEnv(sub, rest) ? NO_ENV : null;
}

// Where the command itself starts: past environment assignments and the words that only run it.
/** @param {string[]} words */
function commandAt(words) {
  let at = 0;
  const skipped = (/** @type {string} */ w) =>
    WRAPPERS.has(nameOf(w)) || /^[A-Za-z_][A-Za-z0-9_]*=/.test(w);
  while (at < words.length && skipped(words[at] ?? '')) at += 1;
  return at;
}

/**
 * A shell started to run a string: that string's reason, or null.
 * @param {string[]} words
 * @param {number} at where the shell's name is
 * @param {number} depth how many shell strings deep this command is
 * @returns {string | null}
 */
function shellReason(words, at, depth) {
  const head = nameOf(words[at] ?? '');
  const options = SHELLS.get(head);
  if (options === undefined) return null;
  const flag = words.findIndex((w, i) => i > at && options.includes(w.toLowerCase()));
  const inner = flag === -1 ? undefined : words[flag + 1];
  const powershell = head === 'pwsh' || head === 'powershell';
  if (inner === undefined) return null;
  return depth >= 3 ? TOO_DEEP : commandReason(inner, powershell, depth + 1);
}

/**
 * The reason a command (one command: its words) is blocked, or null.
 * @param {string[]} words
 * @param {number} depth
 * @returns {string | null}
 */
function wordsReason(words, depth) {
  const at = commandAt(words);
  // A wrapper's own options (`env -i`, `sudo -u x`, `nice -n 5`, `exec -a x`) and their values stand
  // before the command, and the guard does not know which word is which: every later word is judged
  // as the start of the command too.
  const hidden = at > 0 && (words[at] ?? '').startsWith('-');
  const starts = hidden ? words.map((_, i) => i).filter((i) => i >= at) : [at];
  for (const start of starts) {
    const reason = startReason(words, start, depth);
    if (reason !== null) return reason;
  }
  return null;
}

/**
 * The reason for the command that starts at the word `at`, or null.
 * @param {string[]} words
 * @param {number} at
 * @param {number} depth
 * @returns {string | null}
 */
function startReason(words, at, depth) {
  const name = nameOf(words[at] ?? '');
  if (name === 'git') return gitReason(words.slice(at + 1));
  if (readsEnv(name, words.slice(at + 1))) return NO_ENV;
  return shellReason(words, at, depth);
}

/**
 * @param {string} command
 * @param {boolean} powershell
 * @param {number} depth
 * @param {boolean} [strict] this command runs inside a chain: it must be read-only too
 * @returns {string | null}
 */
function commandReason(command, powershell, depth, strict = false) {
  const scanned = scan(command, powershell);
  if (scanned.problem !== null) return UNREADABLE;
  // A chain passes only when all of it is read-only; so does what a chain runs inside.
  const chain = strict || scanned.separators.length > 0;
  // What a `$(...)` or a pair of backticks runs is a command line too.
  if (depth >= 3 && scanned.substitutions.length > 0) return TOO_DEEP;
  for (const inner of scanned.substitutions) {
    const reason = commandReason(inner, powershell, depth + 1, chain);
    if (reason !== null) return reason;
  }
  for (const words of scanned.segments) {
    const reason = wordsReason(words, depth);
    if (reason !== null) return reason;
  }
  if (scanned.redirects.some(inputsEnv)) return NO_ENV;
  return chain ? chainReason(scanned) : null;
}

/**
 * Why a chain is blocked: a command not on the read-only list, or a redirection that writes.
 * @param {{ segments: string[][], redirects: string[] }} scanned
 * @returns {string | null}
 */
function chainReason(scanned) {
  for (const words of scanned.segments) {
    const name = notReadOnly(words);
    if (name !== null) return chainBlocked(`"${name}"`);
  }
  const write = scanned.redirects.find((token) => !redirectOk(token));
  return write === undefined ? null : chainBlocked(`the command with "${write}"`);
}

/**
 * The reason a tool call is blocked, or null where it passes.
 * @param {{ tool_name?: unknown, tool_input?: { command?: unknown, isolation?: unknown } | null }} input
 * @returns {string | null}
 */
export function check(input) {
  const tool = input.tool_name;
  const given = input.tool_input ?? {};
  if (tool === 'EnterWorktree') return NO_ENTER_WORKTREE;
  if (tool === 'Agent' || tool === 'Task') {
    return given.isolation === 'worktree' ? NO_ISOLATION : null;
  }
  if (tool !== 'Bash' && tool !== 'PowerShell') return null;
  const command = typeof given.command === 'string' ? given.command : '';
  return commandReason(command, tool === 'PowerShell', 0);
}

// Run as a hook: the JSON on stdin; exit 2 and a line on stderr to block.
function main() {
  /** @type {string | null} */
  let reason;
  try {
    /** @type {unknown} */
    const input = JSON.parse(readFileSync(0, 'utf8'));
    reason = check(/** @type {Parameters<typeof check>[0]} */ (input));
  } catch {
    reason = 'The hook input is not JSON the guard can read: it blocks what it cannot judge.';
  }
  if (reason === null) return 0;
  process.stderr.write(`command-guard: ${reason}\n`);
  return 2;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main();
}
