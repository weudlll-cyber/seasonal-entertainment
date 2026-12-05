#!/bin/bash
# ============================================================
# File:        maintain.test.sh
# Path:        deploy/test/maintain.test.sh
# Project:     Seasonal Entertainment
# Description: Tests of --maintain and --check-all (deploy/install/lib/maintain.sh; docs/DEPLOYMENT.md,
#              "Monthly maintenance"). apt-get, systemctl, docker, ufw, sbr, uname and the backup
#              are stubs that write what they were asked to a log: nothing is ever upgraded or
#              rebooted. Checked: the backup comes first and a failed backup stops everything
#              before apt is touched; apt runs with the kept-config flags, --with-new-pkgs and
#              needrestart in automatic mode; an upgrade that would remove a package stops; the
#              list of upgraded and held-back packages is printed with apt's reason; a needed
#              reboot prints the two commands and does not reboot or check; without one the check
#              runs at once; nftables upgraded with its service on restarts Docker and reloads ufw
#              (and does nothing with the service off); the check's summary and its exit code
#              (a game down, a container stopped, a pending reboot, sbr failing, all healthy).
#              Plain checks, no framework. Run: bash deploy/test/maintain.test.sh; CI runs it.
#              Exit code 1 on any failure.
# ============================================================

set -u

LIB="$(cd "$(dirname "${BASH_SOURCE[0]}")/../install/lib" && pwd)"
# shellcheck source=SCRIPTDIR/../install/lib/common.sh
source "$LIB/common.sh"
# shellcheck source=SCRIPTDIR/../install/lib/games.sh
source "$LIB/games.sh"
# shellcheck source=SCRIPTDIR/../install/lib/auto-updates.sh
source "$LIB/auto-updates.sh"
# shellcheck source=SCRIPTDIR/../install/lib/maintain.sh
source "$LIB/maintain.sh"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
failures=0
ok() { echo "ok   $1"; }
bad() { echo "FAIL $1"; failures=$((failures + 1)); }

INSTALL_DIR=/opt/seasonal-entertainment
SITE_DOMAIN=example.org
CALLS_DOMAIN=''
# The games' answers, read by games.sh (exported: shellcheck cannot see that use).
export BINGO=yes MINI_GAMES=yes RACE=no CASES=no
STATE_FILE="$work/install.conf"
: >"$STATE_FILE"
REBOOT_REQUIRED_FILE="$work/reboot-required"
LOG="$work/log"
PLAN="$work/plan"

# --- The pretended server. Everything it is asked is appended to $LOG. ---
load_state() { :; }
run_step() { shift; "$@"; }
update_safety_copy() {
  echo "backup" >>"$LOG"
  [[ -z "${BACKUP_FAILS:-}" ]] || die "the copy before the update failed; nothing was changed"
}
apt_update_once() { echo "apt-update" >>"$LOG"; }
# apt-get: -s prints the plan; anything else is the real upgrade, recorded with its environment.
apt-get() {
  if [[ " $* " == *" -s "* ]]; then cat "$PLAN"; return "${PLAN_STATUS:-0}"; fi
  echo "apt-get $* [NEEDRESTART_MODE=${NEEDRESTART_MODE:-} DEBIAN_FRONTEND=${DEBIAN_FRONTEND:-}]" >>"$LOG"
  return "${UPGRADE_STATUS:-0}"
}
wait_health() { echo "wait-health" >>"$LOG"; }
calls_answer() { return 0; }
status() { echo "[install] (the --status output)"; }
ufw_active() { return "${UFW_ON:-1}"; }
ufw() { echo "ufw $*" >>"$LOG"; }
systemctl() {
  case "$1" in
    is-enabled | is-active) return "${NFT_SERVICE:-1}" ;;
    restart) echo "systemctl $*" >>"$LOG" ;;
  esac
}
reboot() { echo "REBOOTED" >>"$LOG"; }
uname() { echo "6.8.0-155-generic"; }
docker() {
  case "$1" in
    --version) echo "Docker version 27.5.1, build abc" ;;
    ps) echo "id1" ;;
    # name, state, exit code, restart policy (docker inspect's name starts with a slash)
    inspect) printf '%b' "${CONTAINERS:-/seasonal-site-site-1 running 0 always\n/seasonal-site-caddy-1 running 0 always\n}" ;;
  esac
}
# What the site and the games answer: every address, unless one is listed in DOWN.
site_healthy() { [[ "${DOWN:-}" != *site* ]]; }
curl_here() { [[ " ${DOWN:-} " != *" $2 "* ]]; }

plan() { printf '%s\n' "$@" >"$PLAN"; }
fresh() {
  : >"$LOG"
  rm -f "$REBOOT_REQUIRED_FILE" "$REBOOT_REQUIRED_FILE.pkgs"
  unset BACKUP_FAILS DOWN UPGRADE_STATUS PLAN_STATUS NFT_SERVICE UFW_ON CONTAINERS
  unset -f sbr 2>/dev/null
}
# maintain in a subshell (a die exits it): its output in $work/out, its exit code in $work/code.
try() { (maintain >"$work/out" 2>&1); echo $? >"$work/code"; }
# The line number of the first log line that starts with $1 (empty: none).
at() { grep -n "^$1" "$LOG" | head -n 1 | cut -d: -f1; }

UPGRADE_PLAN=(
  'Reading package lists...'
  'The following packages have been kept back:'
  '  fwupd'
  'The following upgrades have been deferred due to phasing:'
  '  libfoo1 libfoo-dev'
  'Inst docker-ce [5:27.5.0-1] (5:27.5.1-1 Docker:noble [amd64])'
  'Inst linux-image-6.8.0-155-generic (6.8.0-155.165 Ubuntu:24.04/noble-updates [amd64])'
  'Inst nftables [1.0.9-1] (1.0.9-2 Ubuntu:24.04/noble-updates [amd64])'
  'Conf nftables (1.0.9-2 Ubuntu:24.04/noble-updates [amd64])'
)

# The backup is first; a failed one stops the run before apt is touched.
fresh
plan "${UPGRADE_PLAN[@]}"
try
out="$(cat "$work/out")"
b="$(at backup)"; u="$(at apt-update)"; g="$(at 'apt-get ')"
if [[ -n "$b" && -n "$u" && -n "$g" && "$b" -lt "$u" && "$u" -lt "$g" ]]; then ok 'backup, then apt update, then the upgrade'; else bad "order: $(cat "$LOG")"; fi
if [[ "$(grep -c '^apt-get ' "$LOG")" == 1 && "$(cat "$LOG")" == *'--force-confdef'*'--force-confold'*'upgrade --with-new-pkgs'* ]]; then ok 'config files kept, --with-new-pkgs'; else bad "flags: $(cat "$LOG")"; fi
if [[ "$(cat "$LOG")" == *'NEEDRESTART_MODE=a DEBIAN_FRONTEND=noninteractive'* ]]; then ok 'needrestart automatic, no questions'; else bad "env: $(cat "$LOG")"; fi
if ! grep -qE 'full-upgrade|dist-upgrade|do-release-upgrade' "$LOG"; then ok 'never a full or release upgrade'; else bad 'a wider upgrade ran'; fi
if [[ "$out" == *'docker-ce 5:27.5.0-1 -> 5:27.5.1-1'* && "$out" == *'linux-image-6.8.0-155-generic (new) 6.8.0-155.165'* ]]; then ok 'prints what is upgraded, a new kernel included'; else bad "list: $out"; fi
if [[ "$out" == *'fwupd (kept back)'* && "$out" == *'libfoo1 (deferred by phasing)'* && "$out" == *'libfoo-dev (deferred by phasing)'* ]]; then ok 'prints what is held back, with the reason'; else bad "held: $out"; fi

fresh
plan "${UPGRADE_PLAN[@]}"
BACKUP_FAILS=1
try
if [[ "$(cat "$work/code")" -ne 0 && "$(cat "$LOG")" == backup && "$(cat "$work/out")" == *'STOPPED'* ]]; then ok 'a failed backup stops the run before apt is touched'; else bad "failed backup: $(cat "$work/code") $(cat "$LOG")"; fi

# An upgrade that would remove a package stops, with nothing upgraded.
fresh
plan 'Remv oldthing [1.0]' 'Inst newthing (2.0 Ubuntu:24.04/noble-updates [amd64])'
try
if [[ "$(cat "$work/code")" -ne 0 && "$(cat "$work/out")" == *'would REMOVE: oldthing'* && -z "$(at 'apt-get ')" ]]; then ok 'a removal stops the run, nothing upgraded'; else bad "removal: $(cat "$work/out") $(cat "$LOG")"; fi

# A needed reboot: the two commands, no reboot, no check.
fresh
plan "${UPGRADE_PLAN[@]}"
touch "$REBOOT_REQUIRED_FILE"
printf 'linux-image-6.8.0-155-generic\n' >"$REBOOT_REQUIRED_FILE.pkgs"
try
out="$(cat "$work/out")"
if [[ "$(cat "$work/code")" == 0 && "$out" == *'a reboot is needed (linux-image-6.8.0-155-generic)'* && "$out" == *'  sudo reboot'* && "$out" == *"  sudo $INSTALL_DIR/deploy/install.sh --check-all"* ]]; then ok 'a needed reboot prints the two commands'; else bad "reboot text: $out"; fi
if ! grep -q 'REBOOTED' "$LOG" && [[ "$out" != *'check-all:'* && -z "$(at wait-health)" ]]; then ok 'it does not reboot and does not check'; else bad "rebooted or checked: $(cat "$LOG")"; fi

# No reboot needed: the check runs at once, and its answer is the run's.
fresh
plan "${UPGRADE_PLAN[@]}"
try
if [[ "$(cat "$work/code")" == 0 && "$(cat "$work/out")" == *'check-all: everything is healthy'* && -n "$(at wait-health)" ]]; then ok 'no reboot needed: the check runs at once'; else bad "no reboot: $(cat "$work/out")"; fi
fresh
plan 'Inst nothing-new (1 Ubuntu:24.04/noble-updates [amd64])'
DOWN=site
try
if [[ "$(cat "$work/code")" -ne 0 ]]; then ok 'a failing check after the upgrade is the exit code'; else bad 'maintain hid a failing check'; fi

# Nothing to upgrade: no apt-get upgrade at all.
fresh
plan 'Reading package lists...'
try
if [[ -z "$(at 'apt-get ')" && "$(cat "$work/out")" == *'nothing to upgrade'* ]]; then ok 'nothing pending: no upgrade run'; else bad "nothing: $(cat "$work/out") $(cat "$LOG")"; fi

# nftables: with its service on, Docker restarts and ufw reloads; with it off, nothing.
fresh
plan "${UPGRADE_PLAN[@]}"
NFT_SERVICE=0
UFW_ON=0
try
if grep -q '^systemctl restart docker' "$LOG" && grep -q '^ufw reload' "$LOG"; then ok 'nftables upgraded, its service on: Docker restarted, ufw reloaded'; else bad "nft on: $(cat "$LOG")"; fi
fresh
plan "${UPGRADE_PLAN[@]}"
NFT_SERVICE=1
try
if ! grep -q '^systemctl restart docker' "$LOG"; then ok 'nftables service off: Docker left alone'; else bad "nft off: $(cat "$LOG")"; fi
fresh
plan 'Inst docker-ce [5:27.5.0-1] (5:27.5.1-1 Docker:noble [amd64])'
NFT_SERVICE=0
try
if ! grep -q '^systemctl restart docker' "$LOG"; then ok 'no nftables upgrade: no extra restart'; else bad "no nft upgrade: $(cat "$LOG")"; fi

# --check-all: the summary and its exit code.
fresh
out="$(check_all 2>&1)"; code=$?
if [[ "$code" == 0 && "$out" == *'check: website answers'* && "$out" == *'check: game bingo answers on /games/bingo/api/public/open-rounds'* && "$out" == *'check: game mini-games answers on /games/mini-games/readyz'* && "$out" == *'running kernel 6.8.0-155-generic'* && "$out" == *'Docker 27.5.1'* && "$out" == *'all containers are up'* && "$out" == *'everything is healthy'* ]]; then ok 'all healthy: summary and exit 0'; else bad "healthy: $code $out"; fi
if [[ "$out" != *'game race'* ]]; then ok 'only the games switched on are asked'; else bad "race asked: $out"; fi

fresh
DOWN=" /games/mini-games/readyz"
out="$(check_all 2>&1)"; code=$?
if [[ "$code" == 1 && "$out" == *'PROBLEM: game mini-games does not answer'* ]]; then ok 'a game down: exit 1'; else bad "game down: $code $out"; fi

fresh
DOWN=site
out="$(check_all 2>&1)"; code=$?
if [[ "$code" == 1 && "$out" == *'PROBLEM: website does not answer'* ]]; then ok 'the site down: exit 1'; else bad "site down: $code $out"; fi

# Containers by "name state exit-code restart-policy", as docker inspect prints them.
fresh
CONTAINERS='/seasonal-site-site-1 running 0 always
/bingo-db-1 exited 1 no
'
out="$(check_all 2>&1)"; code=$?
if [[ "$code" == 1 && "$out" == *'containers not running: bingo-db-1 (exited)'* ]]; then ok 'exited with code 1: problem, exit 1'; else bad "exit 1: $code $out"; fi

fresh
CONTAINERS='/seasonal-site-site-1 running 0 always
/sbr-prod-migrate-1 exited 0 no
'
out="$(check_all 2>&1)"; code=$?
if [[ "$code" == 0 && "$out" == *'finished (one-shot): sbr-prod-migrate-1'* && "$out" == *'all containers are up'* ]]; then ok 'exited 0, restart no: fine, listed as finished (one-shot)'; else bad "one-shot: $code $out"; fi

fresh
CONTAINERS='/bingo-db-1 exited 0 unless-stopped
'
out="$(check_all 2>&1)"; code=$?
if [[ "$code" == 1 && "$out" == *'containers not running: bingo-db-1 (exited)'* ]]; then ok 'exited 0 but unless-stopped: problem'; else bad "unless-stopped: $code $out"; fi

fresh
CONTAINERS='/bingo-db-1 restarting 1 always
'
out="$(check_all 2>&1)"; code=$?
if [[ "$code" == 1 && "$out" == *'containers not running: bingo-db-1 (restarting)'* ]]; then ok 'restarting: problem'; else bad "restarting: $code $out"; fi

fresh
touch "$REBOOT_REQUIRED_FILE"
out="$(check_all 2>&1)"; code=$?
if [[ "$code" == 1 && "$out" == *'a reboot is still pending'* ]]; then ok 'a pending reboot: exit 1'; else bad "pending reboot: $code $out"; fi

fresh
sbr() { echo "ready: no"; return 1; }
out="$(check_all 2>&1)"; code=$?
if [[ "$code" == 1 && "$out" == *'PROBLEM: sbr status reports a problem'* ]]; then ok 'sbr status failing: exit 1'; else bad "sbr: $code $out"; fi
sbr() { echo "healthy ready authorize 204"; }
out="$(check_all 2>&1)"; code=$?
if [[ "$code" == 0 && "$out" == *'check: sbr status'* ]]; then ok 'sbr status ok: shown, exit 0'; else bad "sbr ok: $code $out"; fi

[[ "$failures" -eq 0 ]] || { echo "$failures failed"; exit 1; }
echo 'all passed'
