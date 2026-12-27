/**
 * @file   tests/command-guard.test.ts
 * @brief  The command guard, a Claude Code PreToolUse hook (.claude/hooks/command-guard.mjs).
 *
 * Responsibility: what passes (a single command; a quoted `|`, `;` and `&&`; a single heredoc whose
 *                 body holds anything; a comment; a line continuation; a quoted mention of
 *                 `git worktree`; a normal push), and what is blocked, each with its one-line reason:
 *                 `&&`, `||`, `;`, a pipe and a second line outside quotes, a command after a
 *                 heredoc, `git worktree` (also behind options, a path, an environment variable, a
 *                 wrapper and a shell's command string), a force-push in each of its forms,
 *                 `git filter-branch`, `filter-repo` and `replace`, an unbalanced quote or a heredoc
 *                 that does not end, and the Agent and Task tools with `isolation: "worktree"`.
 *                 The hook is run as Claude Code runs it, on stdin, and answers with its exit code
 *                 and one line on stderr; and settings.json registers it for its five tools. The
 *                 EnterWorktree tool is blocked, and the text of a `$(...)` or a pair of backticks
 *                 (also inside double quotes, not inside single ones) is judged as a command line of
 *                 its own: a chain, a worktree, a force-push in it is blocked, nesting is judged three
 *                 levels down and a deeper one cannot be read, an unclosed one cannot be read, and in
 *                 PowerShell `$(...)` counts and the backtick stays its escape. The settings keep
 *                 their rules: no allow entry twice, and `gh release delete` denied. A chain of
 *                 read-only commands passes (its tests are in tests/command-guard-readonly.test.ts);
 *                 the chains here use commands that are not; .env and git programs are in
 *                 tests/command-guard-secrets.test.ts.
 * Copies:         copied unchanged from seasonal-kit (docs/templates/claude/); change it in the kit only.
 * Depends on:     vitest, node:child_process, node:fs
 * Source:         new (owner decision 2026-12-03).
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { check, scan } from '../../.claude/hooks/command-guard.mjs';

const NL = '\n';
const HOOK = fileURLToPath(new URL('../../.claude/hooks/command-guard.mjs', import.meta.url));
const bash = (command: string): string | null =>
  check({ tool_name: 'Bash', tool_input: { command } });
const ps = (command: string): string | null =>
  check({ tool_name: 'PowerShell', tool_input: { command } });

describe('what passes', () => {
  it.each([
    'git status',
    'git status' + NL,
    'pnpm exec vitest run tests/a.test.ts --reporter=dot',
    'grep "a|b" file',
    "grep 'a;b' file",
    'echo "x && y || z"',
    'git commit -m "fix: a; b | c && d"',
    'git commit -m "no git worktree and no git push --force here"',
    "echo 'it is git worktree'",
    'git push origin chore/command-guard',
    'git push -u origin feat/x',
    'git push origin --delete old-branch',
    'FOO=1 git log --oneline',
    'git log --oneline 2>&1',
    'git status # then; maybe | more',
    'git log --oneline \\' + NL + '  -5',
    'echo "a \\" ; b"',
    'node -e "console.log(1 | 2)"',
    'bash -c "git status"',
    "cat > notes.md <<'EOF'" + NL + 'a | b; c && d' + NL + 'git worktree add x' + NL + 'EOF',
    'cat <<EOF > f.txt' + NL + 'one' + NL + 'EOF' + NL,
    'cat <<-EOF' + NL + '\ttabbed' + NL + '\tEOF',
  ])('lets %j through', (command) => {
    expect(bash(command)).toBeNull();
  });

  it('lets PowerShell through the same way, with the backtick as its escape', () => {
    expect(ps('Get-Process node')).toBeNull();
    expect(ps('git status')).toBeNull();
    expect(ps('echo "a `" ; b"')).toBeNull();
    expect(ps('git log `' + NL + '  --oneline')).toBeNull();
    expect(ps("Select-String 'a|b' file.txt")).toBeNull();
    expect(ps('& git status')).toBeNull();
  });

  it('lets other tools and an agent without a worktree through', () => {
    expect(check({ tool_name: 'Read', tool_input: { command: 'a && b' } })).toBeNull();
    expect(check({ tool_name: 'Agent', tool_input: {} })).toBeNull();
    expect(check({ tool_name: 'Task', tool_input: { isolation: 'remote' } })).toBeNull();
    expect(check({ tool_name: 'Bash' })).toBeNull();
    expect(check({ tool_name: 'Bash', tool_input: { command: 7 } })).toBeNull();
  });
});

describe('one command per call', () => {
  const one = /^Run one command per tool call/;
  it.each([
    'git status && pnpm build',
    'git status || git fetch',
    'git status; git commit -m x',
    'git log | xargs rm',
    'git status' + NL + 'git push',
    'git status' + NL + NL + 'rm x',
    'cd x' + NL + 'cat <<EOF' + NL + 'a' + NL + 'EOF',
    'cat <<EOF' + NL + 'a' + NL + 'EOF' + NL + 'rm x',
    'echo "ok" && touch no',
    'bash -c "a && b"',
    "sh -c 'a; b'",
    'cmd /c "a && b"',
  ])('blocks %j', (command) => {
    expect(bash(command)).toMatch(one);
  });

  it('blocks the same in PowerShell, and a string run by pwsh', () => {
    for (const command of ['a; b', 'a | b', 'a && b', 'a || b', 'a' + NL + 'b', 'ls; rm x']) {
      expect(ps(command)).toMatch(one);
    }
    expect(bash('pwsh -Command "a; b"')).toMatch(one);
  });

  it('says where it found it', () => {
    expect(scan('a && b | c; d', false).separators).toEqual(['&&', '|', ';']);
    expect(scan('a' + NL + 'b', false).separators).toEqual(['a second line']);
    expect(scan('cat <<EOF' + NL + 'x' + NL + 'EOF' + NL + 'b', false).separators).toEqual([
      'a command after the heredoc',
    ]);
  });
});

describe('no worktrees, no force-push, no history rewrite', () => {
  it.each([
    'git worktree add ../x',
    'git worktree list',
    'git -C somewhere worktree prune',
    'git --no-pager worktree list',
    'git "worktree" add x',
    '/usr/bin/git worktree add x',
    'git.exe worktree add x',
    'GIT_TRACE=1 git worktree list',
    'sudo git worktree add x',
    'bash -c "git worktree add x"',
    "sh -c 'git -C y worktree list'",
  ])('blocks %j', (command) => {
    expect(bash(command)).toMatch(/^No git worktree/);
  });

  it('blocks a worktree in PowerShell, with the call operator too', () => {
    expect(ps('& git worktree add x')).toMatch(/^No git worktree/);
    expect(ps('git worktree list')).toMatch(/^No git worktree/);
    expect(bash('pwsh -Command "git worktree list"')).toMatch(/^No git worktree/);
  });

  it.each([
    'git push --force',
    'git push -f',
    'git push origin main --force',
    'git push --force-with-lease',
    'git push --force-with-lease=main origin main',
    'git push --force-if-includes',
    'git push -fu origin x',
    'git push origin +main',
    'git push origin +main:main',
    'git -C repo push -f',
    'bash -c "git push -f"',
  ])('blocks %j', (command) => {
    expect(bash(command)).toMatch(/^No force-push/);
  });

  it.each(['git filter-branch --all', 'git filter-repo --path x', 'git replace a b'])(
    'blocks %j',
    (command) => {
      expect(bash(command)).toMatch(/^No history rewrite/);
    },
  );

  it('blocks an agent that asks for a worktree', () => {
    for (const tool_name of ['Agent', 'Task']) {
      expect(check({ tool_name, tool_input: { isolation: 'worktree' } })).toMatch(
        /^No isolation "worktree"/,
      );
    }
  });
});

describe('the EnterWorktree tool', () => {
  it('is blocked, with the reason, and the hook exits 2 on it', () => {
    expect(check({ tool_name: 'EnterWorktree', tool_input: {} })).toMatch(/^No EnterWorktree/);
    expect(check({ tool_name: 'EnterWorktree' })).toMatch(/^No EnterWorktree/);
    const done = spawnSync(process.execPath, [HOOK], {
      input: JSON.stringify({ tool_name: 'EnterWorktree', tool_input: {} }),
      encoding: 'utf8',
    });
    expect(done.status).toBe(2);
  });
});

describe('a command inside $(...) or backticks is a command line too', () => {
  it.each([
    'echo $(git status)',
    'echo "$(git status)"',
    'echo `git status`',
    "git commit -m \"$(cat <<'EOF'" + NL + 'a | b; c' + NL + 'EOF' + NL + ')"',
    "echo '$(a && b)'",
    "echo '`a; b`'",
    'echo "\\$(a; b)"',
    'echo $(echo $(git log))',
    'echo $(echo "a;b")',
    'echo $(printf ")")',
  ])('lets %j through', (command) => {
    expect(bash(command)).toBeNull();
  });

  const one = /^Run one command per tool call/;
  it.each([
    ['echo $(git status && npm test)', one],
    ['echo "$(git status; git commit -m x)"', one],
    ['echo `git status | xargs rm`', one],
    ['echo $(echo $(a || b))', one],
    ['echo $(git worktree add x)', /^No git worktree/],
    ['echo "$(git worktree list)"', /^No git worktree/],
    ['echo `git worktree list`', /^No git worktree/],
    ['x=$(git push --force origin main)', /^No force-push/],
    ['echo $(git push -fu origin x)', /^No force-push/],
    ['echo $(git filter-repo)', /^No history rewrite/],
    ['echo $(bash -c "git worktree add x")', /^No git worktree/],
    ['echo $(echo "a', /^Cannot read/],
    ['echo $(git status', /^Cannot read/],
    ['echo `git status', /^Cannot read/],
  ])('blocks %j', (command, reason) => {
    expect(bash(command)).toMatch(reason);
  });

  it('judges PowerShell’s $(...) the same, and its backtick as the escape it is', () => {
    expect(ps('Write-Output $(git status)')).toBeNull();
    expect(ps('Write-Output "a `$(b; c)"')).toBeNull();
    expect(ps('Write-Output $(git status; git push)')).toMatch(/^Run one command/);
    expect(ps('Write-Output $(git status; git log)')).toBeNull();
    expect(ps('Write-Output "$(git worktree list)"')).toMatch(/^No git worktree/);
  });

  it('judges three levels down, and cannot read what nests deeper, as for shell strings', () => {
    expect(bash('echo $(echo $(echo $(echo $(git worktree add x))))')).toMatch(/^Cannot read/);
    expect(bash('echo $(echo $(echo $(git worktree add x)))')).toMatch(/^No git worktree/);
  });
});

describe('what it cannot read', () => {
  it.each(['echo "abc', "echo 'abc", 'git commit -m "a', 'cat <<EOF' + NL + 'no end', 'cat <<EOF'])(
    'blocks %j, failing closed',
    (command) => {
      expect(bash(command)).toMatch(/^Cannot read this command reliably/);
    },
  );

  it('blocks an unbalanced quote in PowerShell too', () => {
    expect(ps("echo 'abc")).toMatch(/^Cannot read/);
  });
});

describe('the hook as Claude Code runs it', () => {
  const run = (input: string) =>
    spawnSync(process.execPath, [HOOK], {
      input,
      encoding: 'utf8',
    });
  const call = (tool_name: string, tool_input: Record<string, unknown>): string =>
    JSON.stringify({ tool_name, tool_input });

  it('exits 0 and says nothing for a command that passes', () => {
    const done = run(call('Bash', { command: 'git status' }));
    expect([done.status, done.stdout, done.stderr]).toEqual([0, '', '']);
  });

  it('exits 2 with one line on stderr for a command that is blocked', () => {
    const done = run(call('Bash', { command: 'git status && npm test' }));
    expect(done.status).toBe(2);
    expect(done.stderr.trim().split(NL)).toHaveLength(1);
    expect(done.stderr).toMatch(/^command-guard: Run one command per tool call/);
    expect(run(call('Agent', { isolation: 'worktree' })).status).toBe(2);
  });

  it('exits 2 for input that is not JSON, and for none at all', () => {
    for (const input of ['not json', '']) {
      const done = run(input);
      expect(done.status).toBe(2);
      expect(done.stderr).toMatch(/^command-guard: The hook input is not JSON/);
    }
  });
});

describe('the registration in .claude/settings.json', () => {
  const settings = JSON.parse(
    readFileSync(new URL('../../.claude/settings.json', import.meta.url), 'utf8'),
  ) as {
    hooks?: { PreToolUse?: { matcher: string; hooks: { type: string; command: string }[] }[] };
    permissions?: { deny?: string[] };
  };

  it('runs the guard before Bash, PowerShell, Agent, Task and EnterWorktree', () => {
    const entry = settings.hooks?.PreToolUse?.find((e) => e.matcher.includes('Bash'));
    expect(entry?.matcher.split('|').sort()).toEqual([
      'Agent',
      'Bash',
      'EnterWorktree',
      'PowerShell',
      'Task',
    ]);
    expect(entry?.hooks).toEqual([
      { type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/command-guard.mjs"' },
    ]);
  });

  it('keeps the permission rules that were there', () => {
    expect(settings.permissions?.deny).toContain('Bash(git worktree *)');
  });

  it('denies deleting a release on GitHub and nothing else about releases (K273)', () => {
    const rules = settings as { permissions: { allow: string[]; deny: string[] } };
    expect(rules.permissions.deny.filter((r) => r.includes('gh release'))).toEqual([
      'Bash(gh release delete*)',
    ]);
    expect(rules.permissions.allow).toContain('Bash(gh release *)');
  });

  it('lists no allow entry twice, and none that a wider one of the same command covers', () => {
    const { allow } = (settings as { permissions: { allow: string[] } }).permissions;
    expect(new Set(allow).size).toBe(allow.length);
    const wide = allow.filter((r) => r.endsWith(' *)')).map((r) => r.slice(0, -2));
    const covered = allow.filter((r) => wide.some((w) => r !== `${w} *)` && r.startsWith(`${w} `)));
    expect(covered).toEqual([]);
  });
});
