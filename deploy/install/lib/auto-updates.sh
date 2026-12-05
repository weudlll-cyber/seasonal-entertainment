# shellcheck shell=bash
# ============================================================
# File:        auto-updates.sh
# Path:        deploy/install/lib/auto-updates.sh
# Project:     Seasonal Entertainment
# Description: Automatic security updates and the 04:30 reboot (docs/DEPLOYMENT.md, "Automatic
#              security updates and reboot"; decided 2026-12-03): on every install and --update
#              unattended-upgrades is installed when missing and enabled (20auto-upgrades: package
#              lists and upgrades daily), and 51-auto-reboot makes the reboot a security update
#              needs happen at 04:30, after the backups of 03:30 and 03:33, also with users
#              logged in. A file that is already identical is left alone; a differing one is
#              replaced and the run says so in one line. Never touched: Allowed-Origins (the
#              distribution's own origins stay; Docker's repository and release upgrades are
#              never automatic: Docker and every other pending update are installed by the
#              owner's monthly --maintain round, maintain.sh), apt upgrade, a reboot,
#              do-release-upgrade.
#              --status says whether a reboot is waiting (and for which packages) and whether the
#              automatic reboot is configured. A system without apt skips all of it with one line.
# ============================================================

APT_CONF_DIR="${APT_CONF_DIR:-/etc/apt/apt.conf.d}"
REBOOT_REQUIRED_FILE="${REBOOT_REQUIRED_FILE:-/var/run/reboot-required}"
AUTO_REBOOT_TIME=04:30

# The two files' text, exactly as set by hand on the server on 2026-12-03.
auto_upgrades_text() {
  printf '%s\n' 'APT::Periodic::Update-Package-Lists "1";' 'APT::Periodic::Unattended-Upgrade "1";'
}
auto_reboot_text() {
  printf '%s\n' \
    'Unattended-Upgrade::Automatic-Reboot "true";' \
    'Unattended-Upgrade::Automatic-Reboot-WithUsers "true";' \
    "Unattended-Upgrade::Automatic-Reboot-Time \"$AUTO_REBOOT_TIME\";"
}

# write_apt_conf NAME TEXT: the file in APT_CONF_DIR with exactly TEXT, mode 644; nothing is
# written when it is identical, one line says so when a different one is replaced.
write_apt_conf() {
  local file="$APT_CONF_DIR/$1" text="$2"
  if [[ -f "$file" ]]; then
    [[ "$(cat "$file")" != "${text%$'\n'}" ]] || return 0
    say "automatic updates: $file differed and is replaced"
  fi
  install -d -m 755 "$APT_CONF_DIR"
  printf '%s\n' "${text%$'\n'}" >"$file"
  chmod 644 "$file"
}

setup_auto_updates() {
  if ! command -v apt-get >/dev/null; then
    say "automatic updates: skipped (this system has no apt)"
    return 0
  fi
  if ! dpkg -s unattended-upgrades >/dev/null 2>&1; then
    apt_update_once
    apt_install unattended-upgrades
  fi
  write_apt_conf 20auto-upgrades "$(auto_upgrades_text)"
  write_apt_conf 51-auto-reboot "$(auto_reboot_text)"
  systemctl enable --now apt-daily.timer apt-daily-upgrade.timer >/dev/null 2>&1 || true
  say "automatic updates: security updates every night; a reboot they need at $AUTO_REBOOT_TIME (Docker and the other updates come with the monthly --maintain round; release upgrades stay manual)"
}

# For --status: two lines.
auto_updates_status() {
  local pkgs=''
  if [[ -f "$REBOOT_REQUIRED_FILE" ]]; then
    [[ ! -f "$REBOOT_REQUIRED_FILE.pkgs" ]] || pkgs="$(sort -u "$REBOOT_REQUIRED_FILE.pkgs" | tr '\n' ' ' | sed 's/ $//')"
    say "Reboot pending: yes${pkgs:+ ($pkgs)}"
  else
    say "Reboot pending: no"
  fi
  if [[ "$(cat "$APT_CONF_DIR/51-auto-reboot" 2>/dev/null)" == "$(auto_reboot_text)" ]]; then
    say "Automatic reboot at $AUTO_REBOOT_TIME: configured"
  else
    say "Automatic reboot at $AUTO_REBOOT_TIME: NOT configured (run the installer, or --update)"
  fi
}
