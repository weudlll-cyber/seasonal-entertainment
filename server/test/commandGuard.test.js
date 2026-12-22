// ============================================================
// File:        commandGuard.test.js
// Path:        server/test/commandGuard.test.js
// Project:     Seasonal Entertainment
// Description: Guards the PreToolUse hook .claude/hooks/command-guard.mjs (decided 2026-12-03):
//              one command per call (&&, ||, ;, pipe, a second line - but not inside quotes and
//              not a lone heredoc; a chain of read-only commands is allowed, 2026-12-22), no git
//              worktree, no force-push, no history rewrite, no worktree isolation for helper
//              agents, and a block when the quotes do not balance.
//              The last test runs the file as Claude Code does: JSON on stdin, exit code 2 and a
//              one-line reason on stderr.
// ============================================================

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { blockReason } from '../../.claude/hooks/command-guard.mjs';

const HOOK = fileURLToPath(new URL('../../.claude/hooks/command-guard.mjs', import.meta.url));
const bash = (command) => blockReason({ tool_name: 'Bash', tool_input: { command } });
const powershell = (command) => blockReason({ tool_name: 'PowerShell', tool_input: { command } });

describe('allowed', () => {
  it.each([
    ['a single command', 'npm test --workspace server -- --reporter=dot'],
    ['| ; && inside double quotes', 'grep "a|b;c&&d||e" file.txt'],
    ['| ; && inside single quotes', "grep 'a|b;c&&d' file.txt"],
    ['an apostrophe inside double quotes', `echo "it's | fine"`],
    ['a redirect of both streams', 'npm run verify > reports/logs/v.log 2>&1'],
    ['a multi-line commit message in quotes', 'git commit -m "Title\n\nBody; more && more"'],
    ['a plain push', 'git push origin chore/command-guard'],
    ['a push with upstream', 'git push -u origin chore/command-guard'],
    ['git branch -d', 'git branch -d chore/command-guard'],
    ['a trailing newline', 'git status\n'],
    ['a # inside a word', 'curl https://example.org/page#top'],
    ['an escaped semicolon', 'find . -name x -exec echo {} \\;'],
    ['git with an option before the subcommand', 'git -C . status'],
  ])('%s', (_label, command) => {
    expect(bash(command)).toBeNull();
  });

  it('a single heredoc, also with a redirect and quoted delimiter', () => {
    expect(bash("cat <<'EOF'\nline; one && two | three\nEOF\n")).toBeNull();
    expect(bash('cat > file.txt <<EOF\nbody\nEOF')).toBeNull();
    expect(bash('git commit -F - <<-EOF\n\tmessage\n\tEOF')).toBeNull();
  });

  it('a PowerShell here-string and a backslash path', () => {
    expect(powershell("Set-Content -Path x.txt -Value @'\na; b | c\n'@")).toBeNull();
    expect(powershell('Get-Content C:\\Users\\x\\file.txt')).toBeNull();
    expect(powershell('& git status')).toBeNull();
  });

  it('other tools and a normal helper agent', () => {
    expect(blockReason({ tool_name: 'Read', tool_input: { file_path: 'a; b' } })).toBeNull();
    expect(blockReason({ tool_name: 'Agent', tool_input: { prompt: 'x' } })).toBeNull();
    expect(blockReason({ tool_name: 'Task', tool_input: { isolation: 'none' } })).toBeNull();
  });
});

describe('blocked: more than one command', () => {
  it.each([
    ['&&', 'npm run lint && npm test'],
    ['||', 'npm run lint || echo failed'],
    ['a semicolon', 'cd server; npm test'],
    ['a pipe', 'npm test | tail -5'],
    ['a second line', 'git status\ngit log'],
    ['a second line after a CRLF', 'git status\r\ngit log'],
    ['a command after a heredoc', 'cat <<EOF\nbody\nEOF\ngit status'],
    ['a command after a quote ended', 'echo "a" && npm test'],
    ['a pipe after a quoted word', 'grep "a|b" file | tee out.txt'],
    ['a write chained to a read', 'git status && git add .'],
    ['a redirect in a chain', 'git log | cat > out.txt'],
    ['a substitution in a chain', 'git log && ls $(rm -r x)'],
    ['a chained git write', 'git status; git push'],
  ])('%s', (_label, command) => {
    expect(bash(command)).toMatch(/one command per tool call/i);
  });

  it('the same in PowerShell', () => {
    expect(powershell('Get-Date; Get-Location')).toMatch(/one command/i);
    expect(powershell('Get-Process | Select-Object -First 1')).toMatch(/one command/i);
    expect(powershell('git status && git add .')).toMatch(/one command/i);
  });

  it('an escaped quote does not hide a separator', () => {
    expect(bash('echo "a\\" ; b" ; rm x')).toMatch(/one command/i);
  });
});

describe('allowed: a chain of read-only commands (decided 2026-12-22)', () => {
  it.each([
    ['git status and log', 'git status && git log --oneline -3'],
    ['a pipe into wc', 'git ls-files | wc -l'],
    ['grep, head, ls', 'ls docs; grep -n x CLAUDE.md || cat README.md | head -5'],
    ['rg into tail', 'rg -n "a|b" client | tail -20'],
  ])('%s', (_label, command) => {
    expect(bash(command)).toBeNull();
  });

  it('still blocks a worktree, a force push and a rewrite inside a chain', () => {
    expect(bash('git status && git worktree add x')).toMatch(/worktree/i);
    expect(bash('ls; git push --force')).toMatch(/no force-push/i);
    expect(bash('ls; git filter-repo')).toMatch(/history rewrite/i);
  });
});

describe('blocked: git rules', () => {
  it.each([
    ['worktree add', 'git worktree add ../x'],
    ['worktree list', 'git worktree list'],
    ['worktree behind an option', 'git -C . worktree prune'],
    ['worktree behind an assignment', 'GIT_DIR=.git git worktree add x'],
    ['worktree via a path', '/usr/bin/git worktree add x'],
  ])('%s', (_label, command) => {
    expect(bash(command)).toMatch(/worktree/i);
  });

  it.each([
    ['--force', 'git push --force origin x'],
    ['-f', 'git push -f origin x'],
    ['-f after the branch', 'git push origin x -f'],
    ['--force-with-lease', 'git push --force-with-lease origin x'],
    ['--force-with-lease=ref', 'git push --force-with-lease=x:abc origin x'],
    ['a +refspec', 'git push origin +x:x'],
    ['a quoted +refspec', 'git push origin "+x"'],
    ['a clustered -uf', 'git push -uf origin x'],
  ])('push with %s', (_label, command) => {
    expect(bash(command)).toMatch(/no force-push/i);
  });

  it.each([
    ['filter-branch', 'git filter-branch --all'],
    ['filter-repo', 'git filter-repo --path x'],
    ['replace', 'git replace a b'],
  ])('%s', (_label, command) => {
    expect(bash(command)).toMatch(/history rewrite/i);
  });
});

describe('blocked: helper agents and unparsable commands', () => {
  it('Agent and Task with isolation "worktree"', () => {
    for (const tool_name of ['Agent', 'Task']) {
      expect(blockReason({ tool_name, tool_input: { isolation: 'worktree' } })).toMatch(
        /worktree/i
      );
    }
  });

  it.each([
    ['an open double quote', 'echo "abc'],
    ['an open single quote', "echo 'abc"],
    ['an unterminated heredoc', 'cat <<EOF\nbody'],
    ['an unterminated here-string', "Set-Content x @'\nbody"],
  ])('%s', (_label, command) => {
    expect(bash(command)).toMatch(/unbalanced quotes|unterminated heredoc/);
    expect(powershell(command)).toMatch(/unbalanced quotes|unterminated heredoc/);
  });
});

describe('as a hook process', () => {
  const run = (input) =>
    spawnSync(process.execPath, [HOOK], { input, encoding: 'utf8', timeout: 20_000 });

  it('exit 2 with one line on stderr for a blocked call, exit 0 and silence otherwise', () => {
    const blocked = run(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'a && b' } }));
    expect(blocked.status).toBe(2);
    expect(blocked.stderr.trim().split('\n')).toHaveLength(1);
    expect(blocked.stderr).toMatch(/one command per tool call/i);

    const passed = run(
      JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'git status' } })
    );
    expect([passed.status, passed.stderr]).toEqual([0, '']);
  });

  it('input that is not JSON is blocked, not waved through', () => {
    expect(run('not json').status).toBe(2);
  });
});
