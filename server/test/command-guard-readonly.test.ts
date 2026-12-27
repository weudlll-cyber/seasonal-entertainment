/**
 * @file   tests/command-guard-readonly.test.ts
 * @brief  The read-only chains of the command guard (.claude/hooks/readOnly.mjs).
 *
 * Responsibility: a chain (`&&`, `||`, `;`, a pipe, a second line, a background `&`) passes when
 *                 every command in it is on the read-only list and no redirection writes a file;
 *                 every blocked variant keeps its block: a command that is not on the list, a write
 *                 redirection, `sed -i`, `find -exec`, `git branch -D`, a push, a worktree behind
 *                 an allowed chain, a write inside a substitution of a chain, a process
 *                 substitution, an expansion where an option could hide. Single commands are not
 *                 judged by the list (tests/command-guard.test.ts).
 * Copies:         copied unchanged from seasonal-kit (docs/templates/claude/); change it in the kit only.
 * Depends on:     vitest
 * Source:         new (owner decision 2026-12-22: read-only commands may be chained).
 */
import { describe, expect, it } from 'vitest';

import { check, scan } from '../../.claude/hooks/command-guard.mjs';
import { notReadOnly, redirectOk } from '../../.claude/hooks/readOnly.mjs';

const NL = '\n';
const bash = (command: string): string | null =>
  check({ tool_name: 'Bash', tool_input: { command } });
const ps = (command: string): string | null =>
  check({ tool_name: 'PowerShell', tool_input: { command } });
const alone = /^Run one command per tool call: a chain passes only when .* run .* alone\.$/;

describe('chains of read-only commands pass', () => {
  it.each([
    'git status && git log --oneline -5',
    'git status || git diff',
    'git status; git log',
    'git log --oneline | head -5',
    'git log | grep fix | wc -l',
    'git status' + NL + 'git log',
    'git diff --stat 2>&1 | tail -3',
    'git show origin/master:docs/OPEN.md 2>/dev/null | head',
    'git ls-files | rg "\\.ts$" | sort | uniq -c',
    'git -C repo log --oneline && git --no-pager diff',
    'git branch && git branch -a && git branch -vv && git branch --list "fix/*"',
    'git branch --merged master | cat',
    'git tag && git tag -l "v0.*" && git tag --sort=-v:refname | head -3',
    'git remote -v && git remote get-url origin',
    'git config --get user.name && git config --list --local',
    'git stash list && git stash show -p',
    'git rev-parse HEAD && git describe --tags && git merge-base HEAD origin/master',
    'git grep -n foo -- src | wc -l',
    'git cat-file -p HEAD && git blame -L 1,5 README.md && git shortlog -sn',
    'ls src && cat package.json | head -3',
    'find src -name "*.ts" | wc -l',
    'find . -type f -newer x | sort -u',
    "sed -n '1,5p' file.txt | cat",
    "sed -n '/foo/,/bar/p' file.txt && sed 's/a/b/g' file.txt",
    "sed -e 's|a|b|' -e '3d' file.txt | tail -2",
    'rg -n "foo" src | cut -d: -f1 | uniq',
    'echo a && printf "%s" b && pwd && which node && date +%Y && stat file && file x',
    'diff a b; basename /x/y; dirname /x/y; realpath .',
    'cat < in.txt | wc -l',
    'ls & ls',
    'wc -l < a.txt; tr a b <<< "abc"',
    'cat <<EOF | wc -l' + NL + 'a; rm x' + NL + 'EOF',
    'echo $(git rev-parse HEAD) && ls',
    'ls && echo "$(git status | head -1)"',
    'ls "a|b" && echo "x > y"',
    'ls /nonexistent >/dev/null 2>&1; echo done',
    'bash -c "git status && git log"',
  ])('lets %j through', (command) => {
    expect(bash(command)).toBeNull();
  });

  it('judges PowerShell chains by the same list', () => {
    expect(ps('git status; git log')).toBeNull();
    expect(ps('git status && git log 2>&1 | head -3')).toBeNull();
    expect(ps('ls; Remove-Item x')).toMatch(alone);
    expect(ps('git status > out.txt; ls')).toMatch(alone);
  });
});

describe('a chain with a command that is not read-only is blocked: run it alone', () => {
  it.each([
    ['git status && pnpm build', '"pnpm"'],
    ['ls && npm test', '"npm"'],
    ['ls; npx vitest', '"npx"'],
    ['git log | xargs rm', '"xargs"'],
    ['git status && node -e "1"', '"node"'],
    ['ls && python script.py', '"python"'],
    ["ls | awk '{print $1}'", '"awk"'],
    ['cd x && git status', '"cd"'],
    ['ls && rm x', '"rm"'],
    ['ls && git push', '"git push"'],
    ['ls && git commit -m x', '"git commit"'],
  ])('blocks %j', (command, name) => {
    expect(bash(command)).toMatch(alone);
    expect(bash(command)).toContain(name);
  });
});

describe('a chain with a git, sed, find, sort, rg or date form that writes is blocked', () => {
  it.each([
    ['git status && git branch -D old', '"git branch"'],
    ['git status && git branch -m a b', '"git branch"'],
    ['git status && git branch newname', '"git branch"'],
    ['git status && git branch --set-upstream-to=o/x', '"git branch"'],
    ['git status && git tag v1', '"git tag"'],
    ['git status && git tag -d v1', '"git tag"'],
    ['git status && git remote add o url', '"git remote"'],
    ['git status && git config user.name x', '"git config"'],
    ['git status && git config --unset user.name', '"git config"'],
    ['git status && git stash', '"git stash"'],
    ['git status && git stash pop', '"git stash"'],
    ['git status && git log --output=f', '"git log"'],
    ['git status && git diff --output f', '"git diff"'],
    ['git status && git diff --ext-diff', '"git diff"'],
    ['git status && git grep -Oless foo', '"git grep"'],
    ['git status && git fetch', '"git fetch"'],
    ['ls && sed -i s/a/b/ f', '"sed"'],
    ['ls && sed --in-place s/a/b/ f', '"sed"'],
    ['ls && sed -ni s/a/b/p f', '"sed"'],
    ["ls && sed 's/a/b/w out' f", '"sed"'],
    ["ls && sed 's/a/b/e' f", '"sed"'],
    ["ls && sed -n 'w out' f", '"sed"'],
    ['ls && sed -f script f', '"sed"'],
    ['ls && sed', '"sed"'],
    ['ls && find . -exec rm {} +', '"find"'],
    ['ls && find . -delete', '"find"'],
    ['ls && find . -fprint out', '"find"'],
    ['ls && find . -okdir rm {} ;', '"find"'],
    ['ls && sort -o out in', '"sort"'],
    ['ls && sort -ro out in', '"sort"'],
    ['ls && sort --output=out in', '"sort"'],
    ['ls && uniq in out', '"uniq"'],
    ['ls && rg --pre cmd foo', '"rg"'],
    ['ls && date -s 12:00', '"date"'],
    ['ls && date 12220000', '"date"'],
    ['ls && file -C', '"file"'],
    ['ls && tee out', '"tee"'],
    ['ls && ./ls', '"./ls"'],
    ['ls && /bin/rm x', '"/bin/rm"'],
    ['ls && git.exe status', '"git.exe"'],
    ['FOO=1 ls && ls', '"FOO=1"'],
    ['ls && sudo ls', '"sudo"'],
    ['ls && env ls', '"env"'],
    ['ls && x=1', '"x=1"'],
  ])('blocks %j', (command, name) => {
    const reason = bash(command);
    expect(reason).toMatch(alone);
    expect(reason).toContain(name);
  });
});

describe('a chain that writes or expands is blocked too', () => {
  it.each([
    'ls > out.txt && ls',
    'ls >> out.txt; ls',
    'ls 2> err.txt; ls',
    'ls 2>err.txt; ls',
    'ls &> out.txt; ls',
    'ls >out && ls',
    'cat a | sort >out',
    'ls >| out; ls',
    'ls 1>out; ls',
    'ls 2>/dev/nullx; ls',
    'ls >/dev/null/x; ls',
    'ls >(tee x); ls',
    'diff <(git log) <(git log); ls',
    'ls; >out',
    'ls$()>out; ls',
    'ls && echo hi>out',
  ])('blocks the write redirection in %j', (command) => {
    expect(bash(command)).toMatch(alone);
  });

  it.each([
    'git status && git log $x',
    'git branch --list $x; ls',
    'sed -n $s file; ls',
    'ls | sort $(echo -o) out',
    'ls && rg ${PRE} foo',
  ])('blocks an expansion where an option could hide: %j', (command) => {
    expect(bash(command)).toMatch(alone);
  });

  it('lets an expansion through for the commands that cannot be hurt by an option', () => {
    expect(bash('ls $HOME && echo "$(pwd)" && wc -l $FILE')).toBeNull();
  });

  it('judges what a chain runs inside a substitution as read-only too', () => {
    expect(bash('ls && echo $(rm x)')).toMatch(alone);
    expect(bash('ls && echo "$(git log > f)"')).toMatch(alone);
    expect(bash('ls && echo `git push`')).toMatch(alone);
    expect(bash('ls && echo $(echo $(npm test))')).toMatch(alone);
    expect(bash('echo $(ls && rm x)')).toMatch(alone);
    // A lone command keeps passing, with whatever is in its substitution, as before.
    expect(bash('echo $(rm x)')).toBeNull();
    expect(bash('echo $(git log > f)')).toBeNull();
  });

  it('judges a background & as a separator', () => {
    expect(bash('ls & rm x')).toMatch(alone);
    expect(bash('ls &rm x')).toMatch(alone);
    expect(bash('git status & git worktree add x')).toMatch(/^No git worktree/);
  });
});

describe('the older blocks apply to every command of an allowed chain', () => {
  it.each([
    ['git status && git worktree add x', /^No git worktree/],
    ['ls; git -C y worktree list', /^No git worktree/],
    ['git log | cat && git worktree prune', /^No git worktree/],
    ['ls && sudo git worktree add x', /^No git worktree/],
    ['ls && bash -c "git worktree add x"', /^No git worktree/],
    ['git status && git push --force', /^No force-push/],
    ['git push -f; git status', /^No force-push/],
    ['ls && git push origin +main', /^No force-push/],
    ['git status && git filter-branch --all', /^No history rewrite/],
    ['ls || git replace a b', /^No history rewrite/],
    ['ls && echo $(git worktree list)', /^No git worktree/],
    ['ls && echo "x', /^Cannot read/],
    ['ls && cat <<EOF' + NL + 'no end', /^Cannot read/],
    ['ls && echo $(git status', /^Cannot read/],
  ])('blocks %j', (command, reason) => {
    expect(bash(command)).toMatch(reason);
  });
});

describe('the pieces', () => {
  it('splits the words into one segment per command, and keeps redirections out of them', () => {
    const scanned = scan('git log 2>&1 | head -2 > out; ls<in', false);
    expect(scanned.segments).toEqual([['git', 'log'], ['head', '-2', 'out'], ['ls']]);
    expect(scanned.redirects).toEqual(['2>&1', '>', '<in']);
    expect(scan('ls & ls', false).separators).toEqual(['&']);
    expect(scan('& git status', true).words).toEqual(['&', 'git', 'status']);
  });

  it('names the command that is not read-only, and lets an empty one pass', () => {
    expect(notReadOnly([])).toBeNull();
    expect(notReadOnly(['git', 'push', 'x'])).toBe('git push');
    expect(notReadOnly(['git', '-C', 'x', 'log'])).toBeNull();
    expect(notReadOnly(['git', '-C'])).toBe('git -C');
    expect(notReadOnly(['git', '--paginate', 'log'])).toBe('git --paginate');
    expect(notReadOnly(['git', 'branch', '--contains'])).toBe('git branch');
    expect(notReadOnly(['git', 'branch', '--contains', '-D', 'x'])).toBe('git branch');
    expect(notReadOnly(['date', '-d', 'yesterday', '+%F'])).toBeNull();
    expect(notReadOnly(['sed', '-n', '-e', '2p', '-e', '4p', 'f'])).toBeNull();
  });

  it('allows only fd copies, /dev/null and input as redirections', () => {
    for (const ok of ['2>&1', '1>&2', '>&2', '>/dev/null', '2>/dev/null', '&>/dev/null', '<f']) {
      expect(redirectOk(ok)).toBe(true);
    }
    for (const bad of ['>', '>f', '>>f', '2>f', '&>f', '<(x', '>&', '>/dev/nullx']) {
      expect(redirectOk(bad)).toBe(false);
    }
  });
});
