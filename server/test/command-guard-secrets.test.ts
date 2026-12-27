/**
 * @file   tests/command-guard-secrets.test.ts
 * @brief  The command guard's blocks of 2026-12-27: .env files, git programs and settings, and the
 *         read-only list's gaps (.claude/hooks/command-guard.mjs, readOnly.mjs, shell-scan.mjs).
 *
 * Responsibility: G1 a reading command given a .env file is blocked in every form (a path, a glob,
 *                 `< .env`, a git revision path, inside a pipe, a substitution or a shell string, in
 *                 PowerShell too) and `.env.example` stays readable; G2 a git `-c`, `--config-env`,
 *                 a `git config` of a key that is not harmless, and the options that name a program
 *                 are blocked, the harmless settings pass; G3 the gaps the games' audits found in the
 *                 older copies of the guard (`rg --pre`, `--hostname-bin`, `git grep -O`, `sort
 *                 --compress-program`, `uniq` with an output file, the EnterWorktree matcher) each
 *                 stay blocked; G4 the gaps found here (abbreviated long options, a brace list that
 *                 makes an option, a `$'...'` word) are blocked and plain patterns still pass.
 * Copies:         copied unchanged from seasonal-kit (docs/templates/claude/); change it in the kit only.
 * Depends on:     vitest
 * Source:         new (owner decision 2026-12-27: the guard blocks what it cannot read safely).
 */
import { describe, expect, it } from 'vitest';

import { check, scan } from '../../.claude/hooks/command-guard.mjs';
import { gitRunsProgram, isLong } from '../../.claude/hooks/readOnly.mjs';

const bash = (command: string): string | null =>
  check({ tool_name: 'Bash', tool_input: { command } });
const ps = (command: string): string | null =>
  check({ tool_name: 'PowerShell', tool_input: { command } });
const NO_ENV = /^No reading a \.env file/;
const NO_PROGRAM = /^No git option or setting that runs a program/;
const alone = /^Run one command per tool call: a chain passes only when .* run .* alone\.$/;

describe('G1: a .env file is not read', () => {
  it.each([
    'cat .env',
    'cat ./.env',
    'cat app/.env.local',
    'head -n 3 .env',
    'tail .env.production',
    'less .env',
    'more .env',
    'type .env',
    'grep KEY .env',
    'rg KEY .env',
    'sed -n 1p .env',
    'awk 1 .env',
    'sort .env',
    'cp .env elsewhere',
    'cat .ENV',
    'cat .env.examplex',
    'cat -n .env',
    'grep --file=.env x',
    'grep -f .env x',
    'rg -e KEY .env',
    'rg -g "*.ts" KEY .env',
    'cat .env | head -3',
    'git log | cat .env',
    'echo $(cat .env)',
    'echo "$(head .env)"',
    'echo `cat .env`',
    'ls && echo $(cat .env)',
    'sudo cat .env',
    'bash -c "cat .env"',
    'cat < .env',
    'cat <.env',
    'wc -l <.env',
    'git show HEAD:.env',
    'git show :.env',
    'git diff -- .env',
    'git log -p -- .env.local',
    'git cat-file -p HEAD:app/.env',
    'git grep KEY HEAD -- .env',
    'cat .e*',
    'cat .env*',
    'cat .en?',
    'cat .e[n]v',
    'cat .[e]nv',
    'cat .e$X',
    'cat $F',
    'cat "$DIR/$F"',
    'cat $(echo .env)',
  ])('blocks %j', (command) => {
    expect(bash(command)).toMatch(NO_ENV);
  });
});

describe('G1: PowerShell too, and what stays readable', () => {
  it('blocks it in PowerShell', () => {
    for (const command of [
      'Get-Content .env',
      'gc .env',
      'Get-Content -Path .env',
      'Get-Content -Path:.env',
      'Get-Content C:\\work\\app\\.env',
      'Select-String KEY .env',
      'type .env',
    ]) {
      expect(ps(command)).toMatch(NO_ENV);
    }
  });

  it.each([
    'cat .env.example',
    'cat ./docs/.env.example',
    'cat app\\.env.example',
    'head .env.example',
    'git show HEAD:.env.example',
    'git diff -- .env.example',
    'cat .envrc',
    'cat environment.md',
    'cat src/env.ts',
    'grep -n env src/a.ts',
    'grep "\\.env" .gitignore',
    "rg -g '!.env*' foo",
    'rg -n "x$" src',
    'echo .env',
    'wc -l .env',
    'ls -a',
    'git status',
    'head -n 5 file.txt',
    'cat > notes.md',
  ])('lets %j through', (command) => {
    expect(bash(command)).toBeNull();
  });

  it('lets .env.example through in PowerShell', () => {
    expect(ps('Get-Content .env.example')).toBeNull();
    expect(ps('Get-Content README.md')).toBeNull();
  });
});

describe('G2: a git program or setting the guard cannot read is blocked', () => {
  it.each([
    'git -c core.pager=x log',
    'git -c core.sshCommand=x fetch',
    'git -c alias.x=y x',
    'git -c core.pager log',
    'git -ccore.pager=x log',
    'git --config-env=core.pager=VAR log',
    'git --config-env core.pager=VAR log',
    'git --conf=x log',
    'git --exec-path=/x log',
    'git -C repo -c core.pager=x log',
    'git status && git -c core.pager=x log',
    'git config core.pager x',
    'git config --global core.sshCommand x',
    'git config alias.x "!rm"',
    'git config --unset core.pager',
    'git config --edit',
    'git config -e',
    'git config --file /x user.name y',
    'git config --file=/x user.name y',
    'git config --blob x user.name',
    'git fetch --upload-pack=x origin',
    'git fetch --upload-p=x origin',
    'git pull --upload-pack x',
    'git push --receive-pack=x origin',
    'git push --exec=x origin',
    'git ls-remote --upload-pack=x origin',
    'git archive --exec=x HEAD',
    'git clone -u x url',
    'git clone -c core.pager=x url',
    'git rebase --exec x',
    'git rebase -x x',
    'git difftool --extcmd=x',
    'git difftool -x x',
    'git submodule foreach ls',
    'git bisect run ./t',
  ])('blocks %j', (command) => {
    expect(bash(command)).toMatch(NO_PROGRAM);
  });
});

describe('G2: the harmless settings and the plain forms pass', () => {
  it.each([
    'git -c user.name=x -c user.email=y commit -m z',
    'git -c color.ui=never log',
    'git -cuser.name=x log',
    'git -c core.quotepath=off status',
    'git -c advice.detachedHead=false switch x',
    'git config user.name x',
    'git config --global core.autocrlf false',
    'git config --unset user.name',
    'git config --get core.pager',
    'git config --list',
    'git config --get-regexp "^alias"',
    'git fetch origin',
    'git pull --ff-only',
    'git push -u origin chore/x',
    'git clone url',
    'git rebase main',
    'git submodule update --init',
    'git bisect start',
    'git difftool HEAD',
    'git -C repo status',
    'git --no-pager log --exec-path',
  ])('lets %j through', (command) => {
    expect(bash(command)).toBeNull();
  });

  it('names the same in the helper, on the words after git', () => {
    expect(gitRunsProgram(['-c', 'core.pager=x', 'log'])).toBe(true);
    expect(gitRunsProgram(['-C', 'x', 'log'])).toBe(false);
    expect(gitRunsProgram([])).toBe(false);
  });
});

describe('G3: the gaps of the older copies stay closed', () => {
  it.each([
    ['ls && rg --pre cmd foo', '"rg"'],
    ['ls && rg --pre=cmd foo', '"rg"'],
    ['ls && rg --hostname-bin cmd foo', '"rg"'],
    ['git status && git grep -Oless foo', '"git grep"'],
    ['git status && git grep -nOless foo', '"git grep"'],
    ['git status && git grep --open-files-in-pager=less foo', '"git grep"'],
    ['ls && sort --compress-program=gzip in', '"sort"'],
    ['ls && sort --compress-program gzip in', '"sort"'],
    ['ls && sort -o out in', '"sort"'],
    ['ls && uniq in out', '"uniq"'],
    ['ls && uniq -c in out', '"uniq"'],
  ])('blocks %j', (command, name) => {
    const reason = bash(command);
    expect(reason).toMatch(alone);
    expect(reason).toContain(name);
  });

  it('keeps the EnterWorktree tool blocked and the matcher in settings', () => {
    expect(check({ tool_name: 'EnterWorktree', tool_input: {} })).toMatch(/^No EnterWorktree/);
  });
});

describe('G4: abbreviated options, brace lists and $-quotes cannot hide an option', () => {
  it.each([
    ['ls && sort --out=f in', '"sort"'],
    ['ls && sort --o f in', '"sort"'],
    ['ls && sort --comp=gzip in', '"sort"'],
    ['ls && file --comp x', '"file"'],
    ['git status && git diff --outp=f', '"git diff"'],
    ['git status && git log --out f', '"git log"'],
    ['git status && git diff --ext', '"git diff"'],
    ['git status && git show --ext-d', '"git show"'],
    ['git status && git grep --open-files x foo', '"git grep"'],
    ['ls && find . -{delete,}', '"find"'],
    ['ls && find . {-delete,x}', '"find"'],
    ['ls && sort -{o,} f', '"sort"'],
    ["ls && sort $'-o' out", '"sort"'],
    ["ls && find . $'-delete'", '"find"'],
    ['ls && sort $"-o" out', '"sort"'],
  ])('blocks %j', (command, name) => {
    const reason = bash(command);
    expect(reason).toMatch(alone);
    expect(reason).toContain(name);
  });

  it.each([
    'ls && sort -r in',
    'git status && git diff --stat --exit-code',
    'git status && git log --output-indicator-new=+',
    'ls && rg "a{2,3}" src',
    'ls && rg -e "x{1,2}" src',
    "ls && echo $'a'",
    'ls && find . -name "*.ts"',
  ])('lets %j through', (command) => {
    expect(bash(command)).toBeNull();
  });

  it('judges a word that starts with a brace list like an option', () => {
    expect(bash('ls && rg "{a,b}" src')).toMatch(alone);
  });

  it('marks a $-quote as an expansion in the scan, and not inside double quotes or PowerShell', () => {
    expect(scan("sort $'-o' f", false).words).toEqual(['sort', '$()-o', 'f']);
    expect(scan('echo "$\'x\'"', false).words).toEqual(['echo', "$'x'"]);
    expect(scan("echo $'x'", true).words).toEqual(['echo', '$x']);
  });

  it('knows a long option and its abbreviations, and nothing shorter or longer', () => {
    expect(isLong('--output', '--output')).toBe(true);
    expect(isLong('--outp=f', '--output')).toBe(true);
    expect(isLong('--o', '--output')).toBe(true);
    expect(isLong('--', '--output')).toBe(false);
    expect(isLong('-o', '--output')).toBe(false);
    expect(isLong('--output-indicator-new', '--output')).toBe(false);
    expect(isLong('--outx', '--output')).toBe(false);
  });
});

describe('G4: a wrapper with options, and a command nested too deep, cannot hide a command', () => {
  it.each([
    ['env -i git push --force', /^No force-push/],
    ['sudo -u x git push -f', /^No force-push/],
    ['nice -n 5 git worktree add x', /^No git worktree/],
    ['exec -a x git filter-branch --all', /^No history rewrite/],
    ['sudo -- git push origin +main', /^No force-push/],
    ['env -i cat .env', NO_ENV],
    ['sudo -u x git -c core.pager=x log', NO_PROGRAM],
    ['FOO=1 env -i bash -c "git worktree add x"', /^No git worktree/],
  ])('blocks %j', (command, reason) => {
    expect(bash(command)).toMatch(reason);
  });

  it.each([
    'env -i git status',
    'nice -n 5 git log --oneline',
    'sudo -u x ls',
    'env -i cat README.md',
  ])('lets %j through', (command) => {
    expect(bash(command)).toBeNull();
  });

  it('judges three levels of shell strings and cannot read a fourth', () => {
    const nest = (levels: number) => {
      let command = 'git worktree add x';
      for (let i = 0; i < levels; i += 1) command = `bash -c ${JSON.stringify(command)}`;
      return command;
    };
    expect(bash(nest(3))).toMatch(/^No git worktree/);
    expect(bash(nest(4))).toMatch(/^Cannot read this command reliably/);
    expect(bash('echo $(echo $(echo $(echo $(ls))))')).toMatch(/^Cannot read/);
  });
});
