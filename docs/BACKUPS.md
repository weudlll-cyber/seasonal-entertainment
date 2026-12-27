# Backups and restoring

The nightly encrypted backups, getting them to your own PC, and restoring from them. Part of the
installer in [DEPLOYMENT.md](DEPLOYMENT.md); the manual steps are in
[DEPLOYMENT-REFERENCE.md](DEPLOYMENT-REFERENCE.md).

## Backups

Every night at 03:30 `seasonal-backup.timer` runs `scripts/backup.mjs` inside the site container
(`server/src/backup/`):

- The database is copied through **SQLite's online backup API**, which stays consistent while the
  site runs, and is checked with `PRAGMA integrity_check`. The media folder is copied too,
  **without the call recordings**, together with a `manifest.json`.
- **The call recordings are backed up once each** (decided 2026-11-11; an hour of recording is
  about 450 MB, which every nightly archive would otherwise carry 14 times over): right after
  the archive, on the same timer, every finished recording without a backup yet is encrypted to
  the same key into `/var/backups/seasonal/recordings/<file>.age`
  (`server/src/backup/recordings.js`). A file already backed up is not touched again, unless it
  changed after its backup (then once more). A recording still being recorded waits for the
  next night, so every recording is in a backup after the first nightly run after it ended
  (none waits longer). A recording deleted on the site keeps its backup for **14 days**, like
  the archives (a `<file>.age.gone` mark notes when it was first missed), then it goes. The
  run's log line counts them: new, again, kept, still recording, removed.
- **Encrypted** with age to your **public** key (decision rule of 2026-10-19). Only
  `/var/backups/seasonal/<UTC time>.tar.age` stays on the server. The private key exists only on
  your PC, so neither the server nor anyone who takes the files from it can read them.
- A backup counts only once complete (`….partial` until then). Backups older than **14 days** are
  deleted, but only after a new one is complete.
- The folder `/var/backups/seasonal` is **750** (since 2026-11-04; every run sets it, so an older
  755 one is fixed): owned by uid 1000, the site container's user that writes the backups; its
  group is the read-only backup user's below (`seasonal-backup`) when that user exists, otherwise
  root's. Nobody else may even list it. A backup user made after the installer ran: run the
  installer again (or `sudo chgrp seasonal-backup /var/backups/seasonal`).
- The backups hold the whole database (2FA secrets encrypted with `SECRET_ENCRYPTION_KEY`, and
  recovery codes hashed with `RECOVERY_CODE_KEY`, neither key in them; direct messages only as
  ciphertext). The keys stay in `site.env` on the server, which a restore there does not touch.

To set up or change the key later: `sudo ./deploy/install.sh --backups`. The installer asks for
the `age1…` key, enables the timer, runs one backup and checks it.

### Backups to your PC

On a Windows PC, once (all commands are PowerShell; `deploy/pc/` holds the scripts). Linux and
macOS follow below; the server side (step 2) is the same for all three.

The PC scripts also fetch the recordings' own backups into `<your backup folder>\recordings`
(`recordings/` on Linux and macOS): each one that is not there yet or has another size; they
are never deleted on the PC, also not when the server lets one go.

**1. The age key pair.** Install the age tool, version **1.2.1** (the version the encryption is
checked against): `winget install --id FiloSottile.age --version 1.2.1`. Or download
`age-v1.2.1-windows-amd64.zip` from `https://github.com/FiloSottile/age/releases` and put
`age.exe` and `age-keygen.exe` on your PATH. Then:

```powershell
New-Item -ItemType Directory -Force "$HOME\SeasonalBackupKey" | Out-Null
age-keygen -o "$HOME\SeasonalBackupKey\backup-key.txt"   # prints "Public key: age1…"
```

The **public key** (`age1…`) is the installer's backup answer. The **private key file** stays on
this PC, **not** in the backup folder and **never** on the server. Keep a second copy offline as
well (a USB stick, or a password manager's secure note).

**2. A read-only backup user on the server** (as root). It may only read the backup folder over
sftp: no shell, no writing, nothing else.

```sh
useradd --system --create-home --shell /usr/sbin/nologin seasonal-backup
install -d -o root -g root -m 755 /srv/backup-chroot /srv/backup-chroot/backups
echo '/var/backups/seasonal /srv/backup-chroot/backups none bind,ro 0 0' >> /etc/fstab
systemctl daemon-reload && mount /srv/backup-chroot/backups
cat > /etc/ssh/sshd_config.d/20-seasonal-backup.conf <<'CONF'
Match User seasonal-backup
    ChrootDirectory /srv/backup-chroot
    ForceCommand internal-sftp -R
    AllowTcpForwarding no
    X11Forwarding no
    PasswordAuthentication no
CONF
sshd -t && systemctl reload ssh
```

**3. Its SSH key**, made on the PC without a passphrase (the task runs unattended, and the account
can only read encrypted files):

```powershell
ssh-keygen -t ed25519 -f "$HOME\.ssh\seasonal-backup" -N '""' -C seasonal-backup
Get-Content "$HOME\.ssh\seasonal-backup.pub"
```

On the server, put that line into `/home/seasonal-backup/.ssh/authorized_keys` (folder mode 700
and file mode 600, both owned by `seasonal-backup`).

**4. The first run by hand.** Copy `deploy\pc\` (three files) to e.g.
`$HOME\SeasonalBackupTools`. Connect once so Windows knows the host key, then fetch:

```powershell
sftp -i "$HOME\.ssh\seasonal-backup" seasonal-backup@example.org     # "yes", then: ls /backups, bye
& "$HOME\SeasonalBackupTools\Get-SeasonalBackups.ps1" -Server example.org -KeyFile "$HOME\.ssh\seasonal-backup" -LocalDir "$HOME\SeasonalBackups\website"
```

**The folder standard** (decided 2026-12-01, shared with the games): every Seasonal product keeps
its backups on the PC in one folder per product under one parent, `C:\Users\<you>\SeasonalBackups\`
(`~/SeasonalBackups/` on Linux and macOS). This site's is `website\`; the games' are named after
the game. Each pull keeps the 30 newest backups and writes its own `download.log` in its
subfolder. The scripts' default is still the parent folder, so every command and task here
passes the subfolder (`-LocalDir`, `--local-dir`). Backups an earlier version of these steps put
directly into `SeasonalBackups\` (the `.tar.age` files, `recordings\` and `download.log`) are
moved into `website\` by hand once; until then the first pull fetches them again.

It fetches every backup the PC does not have yet, into `$HOME\SeasonalBackups\website`. It keeps
the newest 30 there (`-Keep`) and logs each run to `download.log`. Run before the server's first
night, it finds none yet: it logs "server has 0 backups, 0 new" and succeeds.

**5. The daily task** (09:00, the first of the daily tasks: the games follow at 09:05, 09:10 and
so on; "run as soon as possible after a missed start" covers a PC that was off):

```powershell
$script = "$HOME\SeasonalBackupTools\Get-SeasonalBackups.ps1"
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument (
  "-NoProfile -ExecutionPolicy Bypass -File `"$script`" -Server example.org " +
  "-KeyFile `"$HOME\.ssh\seasonal-backup`" -LocalDir `"$HOME\SeasonalBackups\website`"")
$trigger = New-ScheduledTaskTrigger -Daily -At 09:00
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable
Register-ScheduledTask -TaskName 'Seasonal backups' -Action $action -Trigger $trigger -Settings $settings
```

Check with `Get-ScheduledTaskInfo -TaskName 'Seasonal backups'` (`LastTaskResult` 0 = fine) and
`Get-Content "$HOME\SeasonalBackups\website\download.log" -Tail 10`.

#### Linux and macOS

The same, with a shell (`deploy/pc/get-seasonal-backups.sh` does what `Get-SeasonalBackups.ps1`
does: the same sftp user and key, every missing backup fetched as `.partial` first, the newest
30 kept, each run logged to `download.log`, exit code 1 when something failed).

**1. age 1.2.1** from the release tarball, so the version is exactly the one the encryption is
checked against (distribution packages are often older; Homebrew's `brew install age` gives the
newest, which reads the same files). Pick `linux-amd64`, `linux-arm64`, `darwin-arm64` (Apple
silicon) or `darwin-amd64` (Intel Mac):

```sh
curl -fsSLO https://github.com/FiloSottile/age/releases/download/v1.2.1/age-v1.2.1-linux-amd64.tar.gz
tar -xzf age-v1.2.1-linux-amd64.tar.gz
sudo install -m 755 age/age age/age-keygen /usr/local/bin/
age --version                      # v1.2.1
```

**2. The key pair** (the private key file is written readable for you only):

```sh
mkdir -p ~/SeasonalBackupKey && chmod 700 ~/SeasonalBackupKey
age-keygen -o ~/SeasonalBackupKey/backup-key.txt     # prints "Public key: age1…"
```

As on Windows: the public key is the installer's backup answer, the private key file stays on
this PC (plus one offline copy), never in the backup folder and never on the server. The backup
user on the server is the same (step 2 above).

**3. Its SSH key** without a passphrase, then the first run by hand. Put the `.pub` line into the
server's `/home/seasonal-backup/.ssh/authorized_keys` as in step 3 above, and copy the script:

```sh
ssh-keygen -t ed25519 -f ~/.ssh/seasonal-backup -N '' -C seasonal-backup
cat ~/.ssh/seasonal-backup.pub
mkdir -p ~/SeasonalBackupTools
install -m 755 deploy/pc/get-seasonal-backups.sh ~/SeasonalBackupTools/
sftp -i ~/.ssh/seasonal-backup seasonal-backup@example.org     # "yes", then: ls /backups, bye
~/SeasonalBackupTools/get-seasonal-backups.sh --server example.org --key-file ~/.ssh/seasonal-backup --local-dir ~/SeasonalBackups/website
```

It fetches into `~/SeasonalBackups/website` (`--local-dir`; the folder standard shared with the
games is under the Windows steps above, and backups already in `~/SeasonalBackups/` are moved
into `website/` by hand once), keeps the newest 30 (`--keep`) and logs to
`~/SeasonalBackups/website/download.log` (`--log-file`).

**4. Check that one decrypts** (the list ends with the database):

```sh
newest="$(ls ~/SeasonalBackups/website/*.tar.age | tail -n 1)"
age -d -i ~/SeasonalBackupKey/backup-key.txt "$newest" | tar -tf - | grep '/seasonal.db$'
```

**5. The two 2FA keys** ([DEPLOYMENT.md](DEPLOYMENT.md), "What you still do yourself"), readable for you only and apart from
the backups:

```sh
mkdir -p ~/SeasonalSecrets && chmod 700 ~/SeasonalSecrets
scp root@example.org:/etc/seasonal/secret-encryption-key ~/SeasonalSecrets/secret-encryption-key
scp root@example.org:/etc/seasonal/recovery-code-key ~/SeasonalSecrets/recovery-code-key
chmod 600 ~/SeasonalSecrets/secret-encryption-key ~/SeasonalSecrets/recovery-code-key
```

**6. The daily run.** On **Linux**, with cron (`crontab -e`, one line):

```sh
0 9 * * * $HOME/SeasonalBackupTools/get-seasonal-backups.sh --server example.org --key-file $HOME/.ssh/seasonal-backup --local-dir $HOME/SeasonalBackups/website >/dev/null 2>&1
```

cron skips a run while the PC is off; the next run fetches everything missed (the server keeps
14 days). On **macOS**, a launchd agent also runs a missed start once the Mac wakes from sleep.
Save this as `~/Library/LaunchAgents/seasonal-backups.plist`, with your home folder in place of
`/Users/you`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>seasonal-backups</string>
  <key>ProgramArguments</key>
  <array>
    <string>/Users/you/SeasonalBackupTools/get-seasonal-backups.sh</string>
    <string>--server</string><string>example.org</string>
    <string>--key-file</string><string>/Users/you/.ssh/seasonal-backup</string>
    <string>--local-dir</string><string>/Users/you/SeasonalBackups/website</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict><key>Hour</key><integer>9</integer><key>Minute</key><integer>0</integer></dict>
</dict>
</plist>
```

```sh
launchctl bootstrap "gui/$(id -u)" ~/Library/LaunchAgents/seasonal-backups.plist
```

(cron works on macOS too, with the Linux line.) Check with
`tail -n 10 ~/SeasonalBackups/website/download.log`: each run ends with `done`, or with `RUN FAILED` and
the reason.

### Restoring

From a backup on the PC (only the PC can open them):

```powershell
age -d -i "$HOME\SeasonalBackupKey\backup-key.txt" -o "$HOME\restore.tar" "$HOME\SeasonalBackups\website\<time>.tar.age"
scp "$HOME\restore.tar" root@example.org:/var/backups/seasonal/restore.tar
```

On Linux or macOS:

```sh
age -d -i ~/SeasonalBackupKey/backup-key.txt -o ~/restore.tar ~/SeasonalBackups/website/<time>.tar.age
scp ~/restore.tar root@example.org:/var/backups/seasonal/restore.tar
```

The recordings come from their own backups: decrypt each into one folder and copy it over
(PowerShell; on Linux and macOS the same with `age -d` in a loop and `scp -r`):

```powershell
New-Item -ItemType Directory "$HOME\restore-recordings" | Out-Null
Get-ChildItem "$HOME\SeasonalBackups\website\recordings\*.age" | ForEach-Object {
  age -d -i "$HOME\SeasonalBackupKey\backup-key.txt" -o "$HOME\restore-recordings\$($_.BaseName)" $_.FullName }
scp -r "$HOME\restore-recordings" root@example.org:/var/backups/seasonal/restore-recordings
```

On the server:

```sh
cd /opt/seasonal-entertainment/deploy/site
docker compose run --rm --no-deps site node scripts/restore.mjs /backups/restore.tar --check
docker compose stop site
docker compose run --rm --no-deps site node scripts/restore.mjs /backups/restore.tar --force \
  --recordings /backups/restore-recordings
docker compose start site
sudo /opt/seasonal-entertainment/deploy/install.sh --update   # sets the recordings folder's rights again
rm -r /var/backups/seasonal/restore.tar /var/backups/seasonal/restore-recordings   # plain copies go
```

Then delete `restore.tar` and `restore-recordings` on the PC too.

- `--check` verifies the checksum, the SQLite integrity and the media count, and touches
  nothing.
- **The recordings**: after the database, every finished recording the restored database names
  is put back from `--recordings` (`restoreRecordings`, `server/src/backup/restore.js`); one in
  place already is kept (an archive from before 2026-11-11 still holds them). Each recording with
  no file anywhere is named ("MISSING recording …") and the restore ends with exit code 1, never
  silently. Bring the missing ones and run the same command again, or accept the gap.
- **Deleted accounts stay deleted** (decided 2026-11-02): every account deleted after the backup
  was taken is deleted again right after the restore, with its messages and files, exactly as the
  site deletes one. The site notes each deletion (account id, username, time; nothing else) in
  `/data/account-deletions.jsonl` in the site's volume (`DELETION_JOURNAL`), which no backup
  contains and which keeps 30 days. The restore names each account it deleted again
  ("deleted again: account 12 (mia), deleted …"), or says no account was deleted after the
  backup. An account found under the same id but another name is a different one and stays; the
  restored site's last admin is never deleted ("NOT deleted again: … the last admin of the
  restored site"). **On a new server** the journal is not there yet: copy
  `account-deletions.jsonl` from the old server's volume `seasonal-site_site-data` (its path:
  `docker volume inspect seasonal-site_site-data --format '{{ .Mountpoint }}'`) into the new
  one before the restore, or the accounts deleted after the backup come back.
- Without `--force` the restore refuses existing data. A new server always has some: the first
  start creates the starting content. With `--force` the current database and media are moved
  aside to `….before-restore-<time>` in the volume, never deleted. Delete those once the restored
  site looks right.
- **On a new server**, put the old `SECRET_ENCRYPTION_KEY` and `RECOVERY_CODE_KEY` (the
  copies you took off the old server) into `deploy/site/site.env` before the restore and
  restart the site. Without the first, 2FA users must sign in with recovery codes; without the
  second, the recovery codes issued since 2026-11-22 do not work (the older ones still do).
  The same for `VAPID_PUBLIC_KEY` and
  `VAPID_PRIVATE_KEY` ([DEPLOYMENT.md](DEPLOYMENT.md), "Web push"); otherwise members turn "When a call starts" on again.
- A restore drill now and then is the only proof a backup works: the archive, and the
  recordings with `--recordings`, until the restore reports no MISSING recording. CI decrypts one made by the
  real image with the real age tool and runs the restore check on it. On the PC, without
  touching the live site: below.

#### A restore drill on the PC

The live site stays untouched: the backup goes into a throwaway folder and is started there as
a throwaway site (first done on 2026-11-14, in Git Bash on Windows; about 17 s from decrypting to
the restored database). What the steps above do not show:

1. **A checkout without `.env`**: `scripts/restore.mjs` and `server/src/index.js` read
   `<checkout>/.env` for every variable not set already, so a development checkout would bring
   its own settings. Clone `master` into the throwaway folder. On Windows without Visual
   Studio's C++ tools, install with `npm ci --ignore-scripts`: a plain `npm ci` stops at
   `better-sqlite3`'s native build, and `better-sqlite3` and `bcrypt` load their bundled
   prebuilt binaries without it.
2. **Every path inside the throwaway folder**: `DATABASE_PATH`, `MEDIA_DIR` and
   `DELETION_JOURNAL` (there is no journal there, so the restore says no account was deleted
   after the backup), and `TEMP`/`TMP` too: given a `.tar`, the restore unpacks the decrypted
   backup into the system's temporary folder first.
3. **Decrypt** the archive and the recordings with `age -d` as above, but into the throwaway
   folder.
4. **Unpack the `.tar` yourself** (in its folder: `mkdir unpacked`, then
   `tar -xf restore.tar -C unpacked`) and give the restore the one folder inside: given the
   `.tar` itself, Git Bash's GNU tar read the throwaway folder's absolute path as escapes
   (`\14…`) and the restore stopped with "is not a backup archive".
5. `node scripts/restore.mjs <that folder> --check`, then
   `node scripts/restore.mjs <that folder> --recordings <the decrypted recordings>`, without
   `--force` (the new paths are empty). Both should end with exit code 0, the second with
   "0 MISSING". A recording backup the database no longer names (deleted on the site; the PC
   keeps every one) is simply not used.
6. **Start it**: `HOST=127.0.0.1`, an unused `PORT`, a fresh `SESSION_SECRET`,
   `SECRET_ENCRYPTION_KEY` and `RECOVERY_CODE_KEY` (never the live ones; the log then says the
   stored 2FA secrets do not open, as expected), `NODE_ENV` unset, then
   `node server/src/index.js`.
   `GET /api/health` should answer `"ok":true`.
7. **Stop it and delete the whole throwaway folder**, decrypted data included.
