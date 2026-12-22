// ============================================================
// File:        command-guard.mjs
// Path:        .claude/hooks/command-guard.mjs
// Project:     Seasonal Entertainment
// Description: Claude Code PreToolUse hook (registered in .claude/settings.json) that enforces
//              the command rules technically (decided 2026-12-03): one command per tool call
//              (a chain of read-only commands is allowed, decided 2026-12-22), no git worktrees, no force-push and no history rewrite, no Agent/Task call with
//              isolation "worktree". Reads the hook JSON on stdin; exit 2 plus a one-line reason
//              on stderr blocks the call, exit 0 lets it pass. A command that cannot be parsed
//              reliably (unbalanced quotes, an unterminated heredoc) is blocked as well.
//              Plain Node, no dependencies, the same on Windows and Linux.
// ============================================================

import { fileURLToPath } from 'node:url';

const ONE_COMMAND = 'Run one command per tool call: no &&, ||, ;, pipe or second command line.';
const NO_WORKTREE = 'Worktrees are not allowed here: work in the repository folder itself.';
const NO_FORCE = 'No force-push: push with a plain "git push" and fix problems with a new commit.';
const NO_REWRITE =
  'No history rewrite (filter-branch, filter-repo, replace): add a new commit instead.';
const UNPARSABLE = 'The command has unbalanced quotes or an unterminated heredoc: fix the quoting.';

// What a quote-aware pass over one command line finds: its words (quotes removed) and the first
// rule it breaks. `tool` decides the escape character: a backslash in Bash, a backtick in
// PowerShell (where a backslash is just a path separator).
function scan(command, tool) {
  const escape = tool === 'PowerShell' ? '`' : '\\';
  const segments = [[]];
  let word = null;
  let quote = null;
  let i = 0;
  const heredocs = [];
  const endWord = () => {
    if (word !== null) segments.at(-1).push(word);
    word = null;
  };

  while (i < command.length) {
    const c = command[i];

    if (quote) {
      if (c === quote) quote = null;
      // Inside "..." the escape character protects a quote; inside '...' nothing is special.
      else if (c === escape && quote === '"' && i + 1 < command.length) word += command[++i];
      else word += c;
      i++;
      continue;
    }

    // A PowerShell here-string (@' ... '@ or @" ... "@) is one quoted block.
    if (
      c === '@' &&
      (command[i + 1] === "'" || command[i + 1] === '"') &&
      /^[ \t]*\r?\n/.test(command.slice(i + 2))
    ) {
      const close = command.indexOf(`\n${command[i + 1]}@`, i + 2);
      if (close === -1) return { error: UNPARSABLE };
      word = (word ?? '') + command.slice(i, close + 3);
      i = close + 3;
      continue;
    }

    if (c === escape && i + 1 < command.length) {
      // An escaped line end continues the command on the next line.
      if (command[i + 1] === '\n') i += 2;
      else if (command[i + 1] === '\r' && command[i + 2] === '\n') i += 3;
      else {
        word = (word ?? '') + command[i + 1];
        i += 2;
      }
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      word ??= '';
      i++;
      continue;
    }
    // A comment runs to the end of the line; a "#" inside a word (a URL fragment) is no comment.
    if (c === '#' && word === null) {
      while (i < command.length && command[i] !== '\n') i++;
      continue;
    }
    // An operator ends a segment; whether the chain is allowed is decided by blockReason.
    if ((c === '&' && command[i + 1] === '&') || c === '|' || c === ';') {
      endWord();
      segments.push([]);
      i += c !== ';' && command[i + 1] === c ? 2 : 1;
      continue;
    }

    if (c === '<' && command[i + 1] === '<' && command[i + 2] !== '<') {
      const m = /^<<-?[ \t]*(?:'([^']+)'|"([^"]+)"|([A-Za-z_][\w]*))/.exec(command.slice(i));
      if (m) heredocs.push(m[1] ?? m[2] ?? m[3]);
    }

    if (c === '\n' || c === '\r') {
      endWord();
      // The heredoc bodies start on the next line and end at a line holding only the delimiter.
      let start = command[i] === '\r' ? i + 2 : i + 1;
      for (const delimiter of heredocs) {
        let closed = false;
        while (!closed && start <= command.length) {
          const end = command.indexOf('\n', start);
          const line = command.slice(start, end === -1 ? command.length : end);
          start = end === -1 ? command.length + 1 : end + 1;
          closed = line.trim() === delimiter;
        }
        if (!closed) return { error: UNPARSABLE };
      }
      // Only blank space may follow the first line (or the closed heredocs).
      if (command.slice(start).trim() !== '') return { error: ONE_COMMAND };
      break;
    }

    if (c === ' ' || c === '\t') endWord();
    else word = (word ?? '') + c;
    i++;
  }
  if (quote) return { error: UNPARSABLE };
  endWord();
  return { segments: segments.filter((words) => words.length > 0) };
}

// Commands that only read: a chain of them is allowed (decided 2026-12-22). Anything that writes,
// redirects or substitutes a command stays one command per call.
const READ_ONLY_GIT = new Set([
  'status',
  'log',
  'diff',
  'show',
  'grep',
  'ls-files',
  'ls-remote',
  'rev-parse',
  'blame',
  'shortlog',
  'describe',
]);
const READ_ONLY = new Set(['ls', 'cat', 'rg', 'grep', 'wc', 'head', 'tail', 'pwd', 'echo']);

function isReadOnly(words) {
  if (words.some((w) => /[<>]|\$\(|`|^--output/.test(w))) return false;
  const git = gitCall(words);
  if (git) return READ_ONLY_GIT.has(git.subcommand);
  return READ_ONLY.has((words[0] ?? '').replace(/^.*[\\/]/, '').toLowerCase());
}

// The git subcommand and its arguments, or null when the command is not a git call. Leading
// variable assignments and the PowerShell call operator are skipped, as are git's own options
// ("git -C dir worktree add").
function gitCall(words) {
  let n = 0;
  while (n < words.length && (words[n] === '&' || /^[A-Za-z_]\w*=/.test(words[n]))) n++;
  const program = (words[n] ?? '').replace(/^.*[\\/]/, '').toLowerCase();
  if (program !== 'git' && program !== 'git.exe') return null;
  const withValue = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path']);
  n++;
  while (n < words.length && words[n].startsWith('-')) n += withValue.has(words[n]) ? 2 : 1;
  return { subcommand: words[n] ?? '', args: words.slice(n + 1) };
}

const isForce = (arg) =>
  arg === '--force' ||
  arg.startsWith('--force-with-lease') ||
  arg === '--force-if-includes' ||
  /^-[A-Za-z]*f[A-Za-z]*$/.test(arg) ||
  arg.startsWith('+');

// The reason a tool call is blocked, or null when it passes.
export function blockReason({ tool_name: tool, tool_input: input = {} }) {
  if (tool === 'Agent' || tool === 'Task') {
    return input.isolation === 'worktree' ? NO_WORKTREE : null;
  }
  if (tool !== 'Bash' && tool !== 'PowerShell') return null;

  const found = scan(String(input.command ?? ''), tool);
  if (found.error) return found.error;
  for (const words of found.segments) {
    const git = gitCall(words);
    if (!git) continue;
    if (git.subcommand === 'worktree') return NO_WORKTREE;
    if (['filter-branch', 'filter-repo', 'replace'].includes(git.subcommand)) return NO_REWRITE;
    if (git.subcommand === 'push' && git.args.some(isForce)) return NO_FORCE;
  }
  if (found.segments.length > 1 && !found.segments.every(isReadOnly)) return ONE_COMMAND;
  return null;
}

// Run as a hook (not when a test imports the file): read stdin, answer with the exit code.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let raw = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) raw += chunk;
  let reason;
  try {
    reason = blockReason(JSON.parse(raw));
  } catch {
    reason = 'The hook input is not valid JSON, so the call cannot be checked.';
  }
  if (reason) {
    process.stderr.write(`${reason}\n`);
    process.exit(2);
  }
}
