# shellcheck shell=bash
# ============================================================
# File:        maintain.sh
# Path:        deploy/install/lib/maintain.sh
# Project:     Seasonal Entertainment
# Description: --maintain and --check-all (docs/DEPLOYMENT.md, "Monthly maintenance"; decided
#              2026-12-05): the owner's monthly round on the first Saturday. --maintain takes the
#              backup --update takes first (update_safety_copy: the encrypted backup, or the local
#              copy without backups; a failure stops everything, nothing is changed), shows what
#              apt would do (a simulation: what is upgraded, what is kept back or deferred by
#              phasing, with the reason apt gives), stops if the upgrade would REMOVE a package,
#              then installs every pending update, not only security ones, Docker included (all
#              containers restart then): apt-get upgrade --with-new-pkgs (a new kernel is a new
#              package; never full-upgrade, never do-release-upgrade), existing config files kept
#              (--force-confdef --force-confold), needrestart restarting services by itself
#              (NEEDRESTART_MODE=a). When the nftables packages were upgraded and nftables.service
#              is on, Docker's and ufw's firewall rules may be gone (its ruleset starts with
#              "flush ruleset"): Docker is restarted and ufw reloaded to write them again. When
#              /var/run/reboot-required exists it prints the two commands to run next and does not
#              reboot; otherwise it runs --check-all at once. --check-all is read-only: the
#              website's --status, each enabled game's health address (and sbr status where that
#              command exists), the running kernel, whether a reboot is pending, Docker's version,
#              whether every container runs (a one-shot container that finished with code 0 is fine); exit code 1 when anything is not healthy. Release
#              upgrades and the nightly security updates (auto-updates.sh) are not touched here.
# ============================================================

# apt-get as the monthly round runs it: no questions, config files kept, needrestart restarts what
# needs it by itself (packages.sh's apt_get lists only, which is right for a run beside other sites).
maintain_apt() {
  DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get -y \
    -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold "$@"
}

# The simulation of the upgrade (changes nothing).
maintain_simulate() { maintain_apt -s upgrade --with-new-pkgs; }

# From a simulation on stdin: "name old -> new" for what is upgraded, "name (new) version" for what
# a new dependency brings (a new kernel).
maintain_upgrades() {
  sed -n -e 's/^Inst \([^ ]*\) \[\([^]]*\)\] (\([^ ]*\) .*/\1 \2 -> \3/p' \
    -e 's/^Inst \([^ ]*\) (\([^ ]*\) .*/\1 (new) \2/p'
}

# What apt holds back, with its own header as the reason (kept back: held, or it would need a
# removal; deferred: phasing, the distribution rolls the update out in steps).
maintain_held() {
  awk '/^The following (packages have been kept back|upgrades have been deferred due to phasing):/ {
         reason = ($0 ~ /phasing/) ? "deferred by phasing" : "kept back"; held = 1; next }
       held && /^  / { n = split($0, names, " "); for (i = 1; i <= n; i++) print names[i] " (" reason ")"; next }
       { held = 0 }'
}

# nftables.service reloads /etc/nftables.conf, which begins with "flush ruleset": that removes the
# rules Docker and ufw wrote. Ubuntu's package once left the service stopped after an upgrade
# (bug 1984043, fixed in the package), and a service that is on is restarted by it: the rules are
# written again here, whichever way it went. $1: the upgraded package names, one per line.
maintain_firewall_rules() {
  grep -qxE 'nftables|libnftables1' <<<"$1" || return 0
  systemctl is-enabled --quiet nftables.service 2>/dev/null || systemctl is-active --quiet nftables.service 2>/dev/null || return 0
  say "nftables was upgraded and its service is on: Docker's and ufw's firewall rules may be gone; restarting Docker and reloading ufw"
  systemctl restart docker || die "Docker did not restart after the nftables upgrade"
  if ufw_active; then ufw reload >/dev/null || warn "ufw reload failed"; fi
}

# Docker and the site back after the upgrade (a Docker upgrade restarts every container).
maintain_wait_site() {
  wait_health
  [[ -z "${CALLS_DOMAIN:-}" ]] || calls_answer || warn "the call service does not answer yet (--check-all asks again)"
}

# The lines of $1, each indented under the installer's own prefix.
say_list() {
  local line
  while IFS= read -r line; do say "  $line"; done <<<"$1"
}

# --maintain
maintain() {
  local plan names held removals upgraded=''
  load_state
  [[ -f "$STATE_FILE" ]] || die "install first: --maintain is the monthly round of an installed server"
  command -v apt-get >/dev/null || die "--maintain needs apt (Ubuntu or Debian)"
  say "monthly maintenance: backup, then every pending update, then a check"
  update_safety_copy
  # shellcheck disable=SC2034 # read by apt_update_once (packages.sh): ask apt for fresh lists
  apt_updated=no
  apt_update_once
  plan="$(maintain_simulate)" || die "apt cannot work out the upgrade; nothing was changed (apt-get -s upgrade --with-new-pkgs shows why)"
  removals="$(sed -n 's/^Remv \([^ ]*\).*/\1/p' <<<"$plan" | paste -sd ' ' -)"
  [[ -z "$removals" ]] || die "the upgrade would REMOVE: $removals; nothing was changed (look at it by hand, then decide)"
  names="$(maintain_upgrades <<<"$plan")"
  held="$(maintain_held <<<"$plan")"
  if [[ -z "$names" ]]; then
    say "nothing to upgrade"
  else
    say "to upgrade ($(wc -l <<<"$names") packages):"
    say_list "$names"
  fi
  if [[ -n "$held" ]]; then
    say "not upgraded now (apt's reason in brackets; they follow in a later round):"
    say_list "$held"
  fi
  if [[ -n "$names" ]]; then
    run_step "apt-get upgrade (every pending update; Docker's containers restart when Docker is among them)" \
      maintain_apt upgrade --with-new-pkgs || die "apt-get upgrade failed; the backup above is from before it (apt-get -f install may repair it)"
    upgraded="$(cut -d' ' -f1 <<<"$names")"
    say "upgraded: $(paste -sd ' ' - <<<"$upgraded")"
  fi
  maintain_firewall_rules "$upgraded"
  if [[ -f "$REBOOT_REQUIRED_FILE" ]]; then
    say "a reboot is needed ($(sort -u "$REBOOT_REQUIRED_FILE.pkgs" 2>/dev/null | paste -sd ' ' -)). Not rebooted: run these two commands, one after the other:"
    say "  sudo reboot"
    say "  sudo $INSTALL_DIR/deploy/install.sh --check-all"
    say "(the outage watchdog may mail that the site is down, then up again, while the server restarts)"
    return 0
  fi
  maintain_wait_site
  check_all
}

# One line of --check-all: "ok" or "PROBLEM", and the count of problems.
CHECK_PROBLEMS=0
check_line() {
  if [[ "$1" == ok ]]; then say "check: $2"; else say "check: PROBLEM: $2"; CHECK_PROBLEMS=$((CHECK_PROBLEMS + 1)); fi
}

# check_containers problem|finished: the containers that are not running, from docker inspect (no
# names hard-coded). "finished": exited with code 0 and restart policy "no" (or on-failure, which
# does not restart after a success). "problem": every other one that is not running (exited with a
# code, restarting, dead, created, or exited although always/unless-stopped wants it up).
check_containers() {
  # shellcheck disable=SC2046 # one id per word is the point
  docker inspect --format '{{.Name}} {{.State.Status}} {{.State.ExitCode}} {{.HostConfig.RestartPolicy.Name}}' $(docker ps -a -q) |
    awk -v want="$1" '
      $2 == "running" { next }
      { name = $1; sub(/^\//, "", name)
        done = ($2 == "exited" && $3 == 0 && $4 != "always" && $4 != "unless-stopped")
        if ((want == "finished") == done) { printf "%s%s", sep, name; if (want == "problem") printf " (%s)", $2; sep = ", " } }'
}

# --check-all: read-only; the return code is 1 when anything is not healthy.
check_all() {
  local entry slug key bad done_ok running
  CHECK_PROBLEMS=0
  load_state
  [[ -f "$STATE_FILE" ]] || die "not installed on this server"
  status
  if site_healthy; then check_line ok "website answers on https://$SITE_DOMAIN/api/health"; else check_line bad "website does not answer on https://$SITE_DOMAIN/api/health"; fi
  for entry in "${EMBEDDED_GAMES[@]}"; do
    read -r slug key _ <<<"$entry"
    [[ "${!key:-no}" == yes ]] || continue
    if curl_here "$SITE_DOMAIN" "$(game_health_path "$slug")" >/dev/null 2>&1; then
      check_line ok "game $slug answers on $(game_health_path "$slug")"
    else
      check_line bad "game $slug does not answer on $(game_health_path "$slug")"
    fi
  done
  # Seasonal Bingo Royale's own command, where it is installed: healthy, ready, authorize 204.
  if command -v sbr >/dev/null; then
    if sbr status; then check_line ok "sbr status"; else check_line bad "sbr status reports a problem (output above)"; fi
  fi
  check_line ok "running kernel $(uname -r)$([[ -f "$REBOOT_REQUIRED_FILE" ]] && echo '; a reboot is still pending')"
  [[ ! -f "$REBOOT_REQUIRED_FILE" ]] || CHECK_PROBLEMS=$((CHECK_PROBLEMS + 1))
  if command -v docker >/dev/null; then
    check_line ok "Docker $(docker --version | sed 's/^Docker version //; s/,.*//')"
    # A one-shot container (a migration job, a cache helper) exits 0 with restart policy "no" and
    # is fine; anything else that is not running is not (checked_containers, below).
    bad="$(check_containers problem)"
    done_ok="$(check_containers finished)"
    running="$(docker ps -q | wc -l)"
    if [[ -z "$bad" ]]; then check_line ok "all containers are up ($running running)"; else check_line bad "containers not running: $bad"; fi
    [[ -z "$done_ok" ]] || check_line ok "finished (one-shot): $done_ok"
  else
    check_line bad "docker is not installed"
  fi
  if ((CHECK_PROBLEMS == 0)); then
    say "check-all: everything is healthy"
  else
    say "check-all: $CHECK_PROBLEMS problem(s), see PROBLEM above"
    return 1
  fi
}
