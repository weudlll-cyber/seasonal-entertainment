/* eslint-disable max-lines -- the scan is one pass whose steps share one state and read best in order */
/**
 * @file   .claude/hooks/shell-scan.mjs
 * @brief  Splits one shell command into its words and finds what is outside quotes that makes it
 *         more than one command (for ./command-guard.mjs).
 *
 * Responsibility: `scan(text, powershell)` walks the text once. Single quotes hold everything,
 *                 double quotes everything but their escape; the escape is a backslash for Bash and
 *                 a backtick for PowerShell, and at the end of a line it continues the command. It
 *                 answers the words (quotes taken off), the separators found outside quotes (`&&`,
 *                 `||`, `;`, a pipe, a second line, a command after a heredoc) and a problem where
 *                 the text cannot be read reliably (an unbalanced quote, a heredoc that does not
 *                 end). A heredoc (Bash only) has its body skipped and is one command when it is
 *                 the only one; a `#` at the start of a word is a comment to the end of the line.
 *                 It also finds the command substitutions: the text of every `$(...)`
 *                 (Bash and PowerShell, outside single quotes, also inside double quotes, where the shell
 *                 runs it) and of every pair of backticks (Bash only; for PowerShell the backtick is the
 *                 escape), nested ones inside their outer one, as `substitutions`, for the guard to
 *                 judge as command lines of their own. An unclosed one is a problem.
 *                 It also splits the words into `segments` (one per command), puts the
 *                 redirections into `redirects`, and a lone Bash `&` is a separator. A Bash `$'...'` or
 *                 `$"..."` outside quotes puts `$()` into its word, the mark of an expansion.
 * Copies:         copied unchanged from seasonal-kit (docs/templates/claude/); change it in the kit only.
 * Depends on:     nothing
 * Source:         new (owner decision 2026-12-03; substitutions 12-05; segments 12-22).
 */

const NEWLINE = String.fromCharCode(10);
const BACKSLASH = String.fromCharCode(92);

/**
 * @typedef {{
 *   words: string[], segments: string[][], redirects: string[], separators: string[],
 *   substitutions: string[], problem: string | null
 * }} Scanned
 * @typedef {{
 *   text: string, i: number, word: string | null, quote: string | null, powershell: boolean,
 *   pending: string[], out: Scanned
 * }} State
 */

/**
 * A heredoc operator at `at` (`<<`, `<<-`, not `<<<`): its delimiter and where it ends, or null.
 * @param {string} text
 * @param {number} at
 * @returns {{ delimiter: string, end: number } | null}
 */
function heredocAt(text, at) {
  if (text.slice(at, at + 2) !== '<<' || text[at + 2] === '<') return null;
  const found = /^<<-?[ \t]*(["']?)([A-Za-z0-9_.-]+)\1/.exec(text.slice(at));
  return found?.[2] === undefined ? null : { delimiter: found[2], end: at + found[0].length };
}

/**
 * Where the heredoc bodies that start after the newline at `at` end: just past the last
 * terminator line, or -1 where one does not end.
 * @param {string} text
 * @param {number} at
 * @param {string[]} delimiters
 * @returns {number}
 */
function bodiesEnd(text, at, delimiters) {
  let cursor = at + 1;
  for (const delimiter of delimiters) {
    for (;;) {
      if (cursor > text.length) return -1;
      const newline = text.indexOf(NEWLINE, cursor);
      const line = text.slice(cursor, newline === -1 ? text.length : newline);
      cursor = newline === -1 ? text.length + 1 : newline + 1;
      if (line.trim() === delimiter) break;
    }
  }
  return Math.min(cursor, text.length);
}

/** @param {State} s */
function finish(s) {
  if (s.word !== null) {
    s.out.words.push(s.word);
    s.out.segments[s.out.segments.length - 1]?.push(s.word);
  }
  s.word = null;
}

/** A separator was found: the words that follow are the next command's. */
function cut(/** @type {State} */ s, /** @type {string} */ separator) {
  s.out.separators.push(separator);
  s.out.segments.push([]);
}

/**
 * @param {State} s
 * @param {string} more
 */
function append(s, more) {
  s.word = (s.word ?? '') + more;
}

/** @param {State} s */
const escapeOf = (s) => (s.powershell ? '`' : BACKSLASH);

/**
 * Where the `(` of a `$(` at `at` closes: the index of its `)`, or -1. Parentheses inside quotes
 * do not count; nested substitutions count as the text they are.
 * @param {string} text
 * @param {number} at where the `(` is
 * @returns {number}
 */
function closeParen(text, at) {
  let depth = 0;
  let quote = null;
  for (let i = at; i < text.length; i += 1) {
    const c = text[i];
    if (quote !== null) {
      if (c === BACKSLASH && quote === '"') i += 1;
      else if (c === quote) quote = null;
    } else if (c === "'" || c === '"') {
      quote = c;
    } else if (c === '(') {
      depth += 1;
    } else if (c === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * A command substitution at the cursor, outside single quotes: its text goes to `substitutions`
 * and the cursor passes it. True where there was one.
 * @param {State} s
 * @returns {boolean}
 */
function substitution(s) {
  const c = s.text[s.i] ?? '';
  const dollar = c === '$' && s.text[s.i + 1] === '(';
  const tick = c === '`' && !s.powershell;
  if (!dollar && !tick) return false;
  const close = dollar ? closeParen(s.text, s.i + 1) : s.text.indexOf('`', s.i + 1);
  if (close === -1) {
    s.out.problem = 'an unclosed command substitution';
    s.i = s.text.length;
    return true;
  }
  s.out.substitutions.push(s.text.slice(s.i + (dollar ? 2 : 1), close));
  append(s, '$()');
  s.i = close + 1;
  return true;
}

// `$'...'` and `$"..."` (Bash, outside quotes): the shell turns the escapes inside into other
// characters (`$'\x2do'` is `-o`), so the word is not the text that is written. It is marked as an
// expansion (`$()`) for the read-only list, which refuses it where an option could hide.
/**
 * @param {State} s
 * @returns {boolean}
 */
function ansiQuote(s) {
  const next = s.text[s.i + 1];
  if (s.powershell || s.text[s.i] !== '$' || (next !== "'" && next !== '"')) return false;
  append(s, '$()');
  s.i += 1;
  return true;
}

// Inside quotes: single quotes hold everything, double quotes everything but their escape; the
// shell still runs a command substitution inside double quotes.
/** @param {State} s */
function quoted(s) {
  const c = s.text[s.i] ?? '';
  if (s.quote === '"' && c === escapeOf(s) && s.i + 1 < s.text.length) {
    append(s, s.text[s.i + 1] ?? '');
    s.i += 2;
    return;
  }
  if (s.quote === '"' && substitution(s)) return;
  if (c === s.quote) s.quote = null;
  else append(s, c);
  s.i += 1;
}

// A newline outside quotes: the start of a heredoc's bodies, or a second line.
/** @param {State} s */
function newline(s) {
  finish(s);
  if (s.pending.length === 0) {
    if (s.text.slice(s.i).trim() !== '') cut(s, 'a second line');
    s.i += 1;
    return;
  }
  const end = bodiesEnd(s.text, s.i, s.pending);
  s.pending.length = 0;
  if (end === -1) s.out.problem = 'a heredoc that does not end';
  else if (s.text.slice(end).trim() !== '') cut(s, 'a command after the heredoc');
  s.i = end === -1 ? s.text.length : end;
}

// `&&`, `||`, a pipe or a semicolon: true where it was one.
/** @param {State} s */
function operator(s) {
  const c = s.text[s.i] ?? '';
  const double = (c === '&' || c === '|') && s.text[s.i + 1] === c;
  if (!double && c !== '|' && c !== ';') return false;
  finish(s);
  cut(s, double ? c + c : c);
  s.i += double ? 2 : 1;
  return true;
}

// A redirection (`2>&1`, `>f`, `<f`, `&>f`; a leading fd digit belongs to it) or, in Bash, a lone
// `&` (a background command, a separator): true where there was one.
const REDIRECT = /^(?:&>>?|>>?&?|<<<|<\(|<&?)[^\s;|&<>()]*/;
/** @param {State} s */
function redirect(s) {
  const found = REDIRECT.exec(s.text.slice(s.i));
  if (found === null) {
    if (s.text[s.i] !== '&' || s.powershell) return false;
    finish(s);
    cut(s, '&');
    s.i += 1;
    return true;
  }
  const fd = s.word !== null && /^\d+$/.test(s.word) ? s.word : '';
  if (fd === '') finish(s);
  s.word = null;
  s.out.redirects.push(fd + found[0]);
  s.i += found[0].length;
  return true;
}

// A heredoc operator (Bash only): true where there was one.
/** @param {State} s */
function heredoc(s) {
  const found = s.powershell ? null : heredocAt(s.text, s.i);
  if (found === null) return false;
  finish(s);
  s.pending.push(found.delimiter);
  s.i = found.end;
  return true;
}

// A quote opens, or an escape takes the next character: true where one did.
/** @param {State} s */
function quoteOrEscape(s) {
  const c = s.text[s.i] ?? '';
  if (c === "'" || c === '"') {
    s.quote = c;
    s.word ??= '';
    s.i += 1;
    return true;
  }
  if (c !== escapeOf(s) || s.i + 1 >= s.text.length) return false;
  // A backslash or backtick at the end of a line continues the command.
  if (s.text[s.i + 1] !== NEWLINE) append(s, s.text[s.i + 1] ?? '');
  s.i += 2;
  return true;
}

// A comment runs to the end of its line; it starts where a word could.
/** @param {State} s */
function comment(s) {
  const starts =
    s.text[s.i] === '#' && s.word === null && (s.i === 0 || /\s/.test(s.text[s.i - 1] ?? ''));
  if (!starts) return false;
  while (s.i < s.text.length && s.text[s.i] !== NEWLINE) s.i += 1;
  return true;
}

// One step outside quotes.
/** @param {State} s */
function outside(s) {
  const c = s.text[s.i] ?? '';
  if (substitution(s) || ansiQuote(s) || quoteOrEscape(s) || comment(s) || heredoc(s)) return;
  if (operator(s)) return;
  if (redirect(s)) return;
  if (c === NEWLINE) {
    newline(s);
  } else if (/[ \t\r]/.test(c)) {
    finish(s);
    s.i += 1;
  } else {
    append(s, c);
    s.i += 1;
  }
}

/**
 * @param {string} text
 * @param {boolean} powershell
 * @returns {Scanned}
 */
export function scan(text, powershell) {
  /** @type {State} */
  const s = {
    text,
    i: 0,
    word: null,
    quote: null,
    powershell,
    pending: [],
    out: {
      words: [],
      segments: [[]],
      redirects: [],
      separators: [],
      substitutions: [],
      problem: null,
    },
  };
  while (s.i < text.length) {
    if (s.quote === null) outside(s);
    else quoted(s);
  }
  finish(s);
  if (s.quote !== null) s.out.problem = 'an unbalanced quote';
  if (s.pending.length > 0) s.out.problem = 'a heredoc that does not end';
  return s.out;
}
