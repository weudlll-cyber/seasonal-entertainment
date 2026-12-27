#!/bin/bash
# ============================================================
# File:        seasonal-watchdog.sh
# Path:        deploy/site/watchdog/seasonal-watchdog.sh
# Project:     Seasonal Entertainment
# Description: The outage watchdog on the host (docs/DEPLOYMENT.md, "An e-mail when the site is
#              down"; decided 2026-11-14), run every 2 minutes by seasonal-watchdog.timer,
#              outside the site's container, so it works while the site is down. It checks the
#              site's /api/health, where calls are set up the call service, and each embedded
#              game switched on (its health address, docs/GAME-INTEGRATION.md; decided
#              2026-11-25); after 2 failed checks in a row it sends one "down" e-mail naming
#              every part that failed, and once all answer again one "back up" e-mail, nothing
#              in between. It also sends the admin page's "Send a test e-mail" and writes back
#              how that went (as the data folder's owner, never as root there). The recipient
#              comes from a file the site writes (server/src/alerts/outageFiles.js), the mail
#              account from the root-only file the installer writes. The trade-off, accepted: the
#              files in the site's data folder (the recipient, the test request) are read as root
#              although the site's container user writes them, so what they hold is checked here
#              (ADDRESS_RE, REQUEST_RE), but whoever controls that user can name the address and,
#              with a new time stamp each time, make the host send a test mail with the mail
#              account (no rate limit). The password goes to curl on its standard input, never on
#              a command line, and is never printed. Only bash and curl (its SMTP support).
#              Settings, all from the environment (the service unit's EnvironmentFile, which the
#              installer writes, outage.sh): WATCH_SITE_URL, WATCH_CALLS_URL (empty: no call
#              service), WATCH_GAMES (slug=address pairs, empty: no game), WATCH_RESOLVE (curl
#              --resolve entries, so the public names are asked on this host), WATCH_ALERT_DIR
#              (the site's data folder), WATCH_STATE_DIR, WATCH_SMTP_FILE, WATCH_SITE_NAME,
#              WATCH_TIMEOUT (seconds per check, 10 unless set).
# ============================================================

set -u

: "${WATCH_SITE_URL:?WATCH_SITE_URL is needed}" "${WATCH_ALERT_DIR:?WATCH_ALERT_DIR is needed}"
WATCH_CALLS_URL="${WATCH_CALLS_URL:-}"
# The embedded games switched on, as "slug=address" pairs. A game switched off is simply not in
# the list: nothing about it is kept in the state, so there is nothing to clear.
WATCH_GAMES="${WATCH_GAMES:-}"
WATCH_STATE_DIR="${WATCH_STATE_DIR:-/var/lib/seasonal-watchdog}"
WATCH_SMTP_FILE="${WATCH_SMTP_FILE:-/etc/seasonal/outage-smtp}"
WATCH_SITE_NAME="${WATCH_SITE_NAME:-the site}"
WATCH_TIMEOUT="${WATCH_TIMEOUT:-10}"
# Two failed checks in a row (2 to 4 minutes): one slow answer or a restart sends nothing.
FAILS_FOR_DOWN=2
STATE="$WATCH_STATE_DIR/state"
# The public names answered by this host's own web server: what members reach, without DNS.
resolve=()
for entry in ${WATCH_RESOLVE:-}; do resolve+=(--resolve "$entry"); done
# One plain address, as the site's setting allows (settings/groups/alerts.js): one recipient,
# nothing that could start a header of its own.
ADDRESS_RE='^[^][:space:]@<>()",;:\\[]+@[^][:space:]@<>()",;:\\[]+\.[^][:space:]@<>()",;:\\[]+$'

REQUEST_RE='^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$'

kv() { sed -n "s/^$2=//p" "$1" 2>/dev/null | tail -n 1; }
now() { date -u +%Y-%m-%dT%H:%M:%SZ; }

recipient() {
  local address
  address="$(head -n 1 "$WATCH_ALERT_DIR/outage-alert-address" 2>/dev/null | tr -d '\r')"
  [[ "$address" =~ $ADDRESS_RE ]] && printf '%s' "$address"
}

# send_mail TO SUBJECT BODY: through the account in WATCH_SMTP_FILE (SMTP_HOST, SMTP_PORT,
# SMTP_USER, SMTP_PASSWORD, SMTP_FROM, SMTP_TLS: starttls, tls or none). Sets REASON on failure.
send_mail() {
  local to="$1" subject="$2" body="$3" host port user from tls url password message sent
  local -a secure=()
  host="$(kv "$WATCH_SMTP_FILE" SMTP_HOST)"
  port="$(kv "$WATCH_SMTP_FILE" SMTP_PORT)"
  user="$(kv "$WATCH_SMTP_FILE" SMTP_USER)"
  from="$(kv "$WATCH_SMTP_FILE" SMTP_FROM)"
  tls="$(kv "$WATCH_SMTP_FILE" SMTP_TLS)"
  if [[ -z "$host" ]]; then
    REASON='no mail account is set up (sudo deploy/install.sh --outage-mail)'
    return 1
  fi
  port="${port:-587}"
  from="${from:-$user}"
  [[ -n "$tls" ]] || { [[ "$port" == 465 ]] && tls=tls || tls=starttls; }
  case "$tls" in
    tls) url="smtps://$host:$port" ;;
    starttls) url="smtp://$host:$port" secure=(--ssl-reqd) ;;
    none) url="smtp://$host:$port" ;;
    *) REASON="SMTP_TLS is starttls, tls or none" && return 1 ;;
  esac
  password="$(kv "$WATCH_SMTP_FILE" SMTP_PASSWORD)"
  # curl's config on its standard input: the password is in no process's command line. In a
  # quoted config value a backslash and a double quote are escaped.
  password="${password//\\/\\\\}"
  password="${password//\"/\\\"}"
  # The message (no secret in it) in the watchdog's own folder, gone after the send.
  message="$WATCH_STATE_DIR/message.eml"
  printf 'From: %s\r\nTo: %s\r\nSubject: %s\r\nDate: %s\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n%s\r\n' \
    "$from" "$to" "$subject" "$(date -R)" "$body" >"$message"
  REASON="$(
    { [[ -z "$user" ]] || printf 'user = "%s:%s"\n' "$user" "$password"; } |
      curl -sS --max-time 30 -K - "${secure[@]}" --url "$url" \
        --mail-from "$from" --mail-rcpt "$to" -T "$message" 2>&1 >/dev/null
  )"
  sent=$?
  rm -f "$message"
  if ((sent != 0)); then
    REASON="${REASON:-curl failed}"
    return 1
  fi
}

# notify SUBJECT BODY: 0 when sent or when there is nobody to send to (switched off), 1 when
# sending failed (the state stays as it is, so the next run tries again).
notify() {
  local to
  to="$(recipient)" || { echo "no outage alert address: nothing sent ($1)"; return 0; }
  if send_mail "$to" "$1" "$2"; then
    echo "sent: $1"
  else
    echo "NOT sent ($1): $REASON"
    return 1
  fi
}

check_site() {
  curl -fsS --max-time "$WATCH_TIMEOUT" "${resolve[@]}" "$WATCH_SITE_URL" 2>/dev/null |
    grep -q '"ok":true'
}
# Any answer under 400 counts (a start page may redirect); nothing is followed or kept.
check_url() { curl -fsS --max-time "$WATCH_TIMEOUT" "${resolve[@]}" -o /dev/null "$1" 2>/dev/null; }
check_calls() { [[ -z "$WATCH_CALLS_URL" ]] || check_url "$WATCH_CALLS_URL"; }

game_label() {
  case "$1" in
    bingo) echo Bingo ;;
    mini-games) echo "Mini Games" ;;
    race) echo Race ;;
    cases) echo Cases ;;
    *) echo "$1" ;;
  esac
}

# "a", "a and b", "a, b and c"
join_names() {
  local out="$1" i
  shift
  while (($# > 1)); do out="$out, $1" && shift; done
  for i in "$@"; do out="$out and $i"; done
  printf '%s' "$out"
}

# The result goes into the site's data folder, which the container's user owns and can fill with
# links. Root never writes, changes or renames there: run as root, the three steps run as the
# folder's owner (setpriv), so a link planted in the folder reaches only what that owner may
# touch anyway. A folder owned by root has nothing the container could have planted.
write_result() {
  local file="$WATCH_ALERT_DIR/outage-test-result" owner
  local -a as=()
  if ((EUID == 0)); then
    owner="$(stat -c '%u:%g' "$WATCH_ALERT_DIR")" || return 1
    [[ "${owner%%:*}" == 0 ]] || as=(setpriv --reuid "${owner%%:*}" --regid "${owner##*:}" --clear-groups)
  fi
  printf '%s\n' "$1" | "${as[@]}" bash -c \
    'cat >"$1.tmp" && chmod 644 "$1.tmp" && mv -f "$1.tmp" "$1"' _ "$file"
}

# "Send a test e-mail" on the admin page: the newest request, once; the outcome back to the site.
test_mail() {
  local requested result to
  requested="$(head -n 1 "$WATCH_ALERT_DIR/outage-test-request" 2>/dev/null | tr -d '\r')"
  # Only the exact time the site writes (toISOString, server/src/alerts/outageFiles.js): the line
  # goes back into the result file, so anything else (a link to some host file) is no request.
  [[ "$requested" =~ $REQUEST_RE ]] || return 0
  [[ "$requested" != "$(kv "$STATE" tested)" ]] || return 0
  if ! to="$(recipient)"; then
    REASON='no outage alert address is saved'
    result="failed $requested $(now) $REASON"
  elif send_mail "$to" "Test: outage alerts of $WATCH_SITE_NAME" \
    "This is the test e-mail from the admin page. Outage alerts reach this address."; then
    result="sent $requested $(now)"
  else
    result="failed $requested $(now) $REASON"
  fi
  echo "test e-mail: ${result%% *}"
  write_result "$result"
  tested="$requested"
}

install -d -m 700 "$WATCH_STATE_DIR"
fails="$(kv "$STATE" fails)"
down="$(kv "$STATE" down)"
tested="$(kv "$STATE" tested)"
fails="${fails:-0}" down="${down:-0}"

failed=()
check_site || failed+=('the site')
check_calls || failed+=('the call service')
for entry in $WATCH_GAMES; do
  check_url "${entry#*=}" || failed+=("$(game_label "${entry%%=*}")")
done
failing=''
((${#failed[@]} == 0)) || failing="$(join_names "${failed[@]}")"
if [[ -z "$failing" ]]; then
  if [[ "$down" == 1 ]] && notify "Back up: $WATCH_SITE_NAME" \
    "Everything watched answers again: the site${WATCH_CALLS_URL:+, the call service}${WATCH_GAMES:+ and the embedded games} ($(now))."; then
    down=0
  fi
  fails=0
else
  fails=$((fails + 1))
  echo "check failed ($fails in a row): $failing"
  if ((fails >= FAILS_FOR_DOWN)) && [[ "$down" == 0 ]] && notify "Down: $WATCH_SITE_NAME" \
    "$failing did not answer $fails checks in a row, 2 minutes apart (last at $(now)). Another e-mail follows when everything answers again."; then
    down=1
  fi
fi
test_mail
printf 'fails=%s\ndown=%s\ntested=%s\n' "$fails" "$down" "$tested" >"$STATE"
