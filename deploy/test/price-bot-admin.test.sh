#!/bin/bash
# ============================================================
# File:        price-bot-admin.test.sh
# Path:        deploy/test/price-bot-admin.test.sh
# Project:     Seasonal Entertainment
# Description: Tests of the installer's part for the price bot's admin page (deploy/install/lib/
#              price-bot-admin.sh and bot-embed.sh; docs/BOT-ADMIN-SETUP.md, "The price bot's
#              admin page"): the question (asked once, an empty answer is "none", --price-bot-admin asks
#              again, an answers file asks nothing); the bot's env file writer (a missing token:
#              the four settings appended after asking, the file's mode and every other line kept,
#              a key that is already there never overwritten, a differing one named and nothing
#              changed, no write without a terminal or after "no", the token 64 hex characters and
#              never in any output, stpricebot restarted); the include file (root-only mode, the
#              token in it); the nginx locations at /price-bot-admin/ and their header hygiene as
#              the event bot's; the health warning; --uninstall; the answers example and the
#              options in install.sh and --update. Systemctl, curl, chown and sleep are stubs;
#              nothing is restarted. Plain checks, no framework; no root needed. Run: bash
#              deploy/test/price-bot-admin.test.sh; CI runs it. Exit code 1 on any failure.
# ============================================================

# The expected nginx text and a bad token hold $ literally, between single quotes on purpose.
# shellcheck disable=SC2016

set -u

LIB="$(cd "$(dirname "${BASH_SOURCE[0]}")/../install/lib" && pwd)"
DEPLOY="$(cd "$LIB/../.." && pwd)"
# shellcheck source=SCRIPTDIR/../install/lib/common.sh
source "$LIB/common.sh"
# shellcheck source=SCRIPTDIR/../install/lib/nginx.sh
source "$LIB/nginx.sh"
# shellcheck source=SCRIPTDIR/../install/lib/bot-embed.sh
source "$LIB/bot-embed.sh"
# shellcheck source=SCRIPTDIR/../install/lib/bot-admin.sh
source "$LIB/bot-admin.sh"
# shellcheck source=SCRIPTDIR/../install/lib/price-bot-admin.sh
source "$LIB/price-bot-admin.sh"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
failures=0
ok() { echo "ok   $1"; }
bad() { echo "FAIL $1"; failures=$((failures + 1)); }

# Everything into the test's folder; nothing is restarted, nothing owned by root.
STATE_DIR="$work/etc-seasonal"
PRICE_BOT_ADMIN_TOKEN_CONF="$STATE_DIR/price-bot-admin-token.conf"
ENV_FILE="$work/stpricebot.env"
LOG="$work/log"
chown() { :; }
systemctl() { echo "systemctl $*" >>"$LOG"; }
sleep() { :; }
HEALTH_CODE=200
curl() { printf '%s' "$HEALTH_CODE"; }
site_env() { echo "$work/site.env"; }
have_tty() { return 0; }
# The questions played: the question noted, the reply from REPLY_FOR (empty when not listed).
declare -A REPLY_FOR=()
asked=()
ask() { asked+=("$2"); printf -v "$1" '%s' "${REPLY_FOR[$1]:-${3:-}}"; }
ask_optional() { asked+=("$2"); printf -v "$1" '%s' "${REPLY_FOR[$1]-}"; }

MODE=nginx SITE_DOMAIN=example.org SITE_LOCAL_PORT=3800 UNATTENDED=no
ENV_BASE=$'# the price bot\nSTPRICEBOT_TELEGRAM_TOKEN=throwaway-telegram-value\nOTHER=1\n'

# Windows' file systems keep no 640 or 600: those two checks are skipped there, as the backup
# folder's are elsewhere (needs a POSIX file system).
touch "$work/modeprobe"
chmod 640 "$work/modeprobe"
[[ "$(stat -c %a "$work/modeprobe")" == 640 ]] && POSIX_MODES=yes || POSIX_MODES=no

# fresh CONTENT [MODE]: a clean state with the bot's env file as given.
fresh() {
  : >"$LOG"
  rm -rf "$STATE_DIR" "$work/site.env"
  asked=() REPLY_FOR=()
  printf '%s' "$1" >"$ENV_FILE"
  chmod "${2:-640}" "$ENV_FILE"
  PRICE_BOT_ADMIN_URL="" PRICE_BOT_ADMIN_TOKEN_FILE="" PRICE_BOT_ADMIN_TOKEN_KEY="" PRICE_BOT_ADMIN_REASK=no
  ASK_PRICE_BOT_ADMIN=no UNATTENDED=no HEALTH_CODE=200
}
# The first run on a terminal: the address "yes", the file, the key, then the offer.
first_run() {
  REPLY_FOR=([PRICE_BOT_ADMIN_URL]=yes [PRICE_BOT_ADMIN_TOKEN_FILE]="$ENV_FILE" [PRICE_BOT_ADMIN_TOKEN_KEY]=STPRICEBOT_WEB_ADMIN_TOKEN [answer]="${1:-yes}")
  ask_price_bot_admin >"$work/out" 2>"$work/err"
}
token_in_env() { local t; read_kv_key "$ENV_FILE" STPRICEBOT_WEB_ADMIN_TOKEN t && printf '%s' "$t"; }

# --- the question and the env file writer: a missing token, agreed ---
fresh "$ENV_BASE"
cp "$ENV_FILE" "$work/env.before"
first_run
if [[ "${asked[0]}" == "The price bot's admin page to embed: "* && "${asked[1]}" == "The price bot's env file" && "${asked[3]}" == *"has no admin token. Add the settings"* && "$PRICE_BOT_ENV_WRITE" == yes && "$PRICE_BOT_ADMIN_URL" == http://127.0.0.1:8091 ]]; then ok 'a missing token: the address, the file, the key and the offer are asked'; else bad "questions: ${asked[*]} / $PRICE_BOT_ENV_WRITE"; fi
if cmp -s "$work/env.before" "$ENV_FILE"; then ok 'nothing is written while asking (after the snapshot only)'; else bad 'the env file changed while asking'; fi
price_bot_admin_before_nginx >"$work/out" 2>"$work/err"
token="$(token_in_env)"
if [[ "$POSIX_MODES" == no ]]; then echo "skip the env file's and the include's modes (needs a POSIX file system)"; elif [[ "$(stat -c %a "$ENV_FILE")" == 640 ]]; then ok "the env file's mode is kept"; else bad "mode: $(stat -c %a "$ENV_FILE")"; fi
if [[ "$(head -c "$(stat -c %s "$work/env.before")" "$ENV_FILE")" == "$(cat "$work/env.before")" ]]; then ok 'every old line is untouched; the new ones are appended'; else bad 'old lines changed'; fi
if [[ "$(kv_get "$ENV_FILE" STPRICEBOT_WEB_ENABLED)" == 1 && "$(kv_get "$ENV_FILE" STPRICEBOT_WEB_EMBEDDED)" == 1 && "$(kv_get "$ENV_FILE" STPRICEBOT_WEB_BASE_PATH)" == /price-bot-admin ]]; then ok 'enabled, embedded and the base path are set'; else bad 'settings missing'; fi
if [[ "$token" =~ ^[0-9a-f]{64}$ ]]; then ok 'the token is 64 random hex characters'; else bad 'token shape'; fi
if ! grep -qF "$token" "$work/out" "$work/err"; then ok 'the token is in no output'; else bad 'the token was printed'; fi
if grep -qx 'systemctl restart stpricebot' "$LOG"; then ok 'stpricebot is restarted'; else bad "restart: $(cat "$LOG")"; fi
if [[ ("$POSIX_MODES" == no || "$(stat -c %a "$PRICE_BOT_ADMIN_TOKEN_CONF")" == 600) && "$(cat "$PRICE_BOT_ADMIN_TOKEN_CONF")" == *"proxy_set_header X-Bot-Admin-Token \"$token\";"* ]]; then ok 'the nginx include: mode 600, holds the same token'; else bad 'include'; fi
price_bot_admin_after_nginx >"$work/out" 2>"$work/err"
if ! grep -q WARNING "$work/err" && ! grep -qF "$token" "$work/out" "$work/err"; then ok 'the health check answers: no warning, nothing secret printed'; else bad "after: $(cat "$work/err")"; fi
HEALTH_CODE=404
price_bot_admin_after_nginx >"$work/out" 2>"$work/err"
if grep -q "does not answer on http://127.0.0.1:8091/price-bot-admin/health (404)" "$work/err"; then ok 'a bot that does not answer: one warning naming the settings'; else bad "no warning: $(cat "$work/err")"; fi

# --- the answers are remembered: not asked again; --price-bot-admin asks again ---
asked=() REPLY_FOR=()
ask_price_bot_admin >"$work/out" 2>"$work/err"
if [[ ${#asked[@]} -eq 0 && "$PRICE_BOT_ENV_WRITE" == no && -n "$PRICE_BOT_ADMIN_TOKEN" ]]; then ok 'a re-run: not asked, the existing token is read, nothing written'; else bad "re-run asked: ${asked[*]}"; fi
PRICE_BOT_ADMIN_REASK=yes ASK_PRICE_BOT_ADMIN=yes
REPLY_FOR=([PRICE_BOT_ADMIN_URL]="")
ask_price_bot_admin >"$work/out" 2>"$work/err"
if [[ "${asked[0]}" == "The price bot's admin page to embed: "* && "$PRICE_BOT_ADMIN_URL" == none && "$PRICE_BOT_ADMIN_TOKEN_FILE" == "" ]]; then ok '--price-bot-admin asks again; an empty answer is none'; else bad "reask: $PRICE_BOT_ADMIN_URL"; fi
PRICE_BOT_ADMIN_REASK=no ASK_PRICE_BOT_ADMIN=no asked=()
ask_price_bot_admin >"$work/out" 2>"$work/err"
if [[ ${#asked[@]} -eq 0 && "$PRICE_BOT_ADMIN_URL" == none ]] && ! price_bot_admin_on; then ok 'none is remembered: not asked again, the page off'; else bad "none asked again: ${asked[*]}"; fi

# --- keys that are already there are never overwritten ---
fresh "${ENV_BASE}STPRICEBOT_WEB_ENABLED=1"$'\n'"STPRICEBOT_WEB_BASE_PATH=/price-bot-admin"$'\n'
first_run
price_bot_admin_before_nginx >"$work/out" 2>"$work/err"
if [[ "$(grep -c '^STPRICEBOT_WEB_ENABLED=' "$ENV_FILE")" == 1 && "$(grep -c '^STPRICEBOT_WEB_BASE_PATH=' "$ENV_FILE")" == 1 && "$(grep -c '^STPRICEBOT_WEB_EMBEDDED=' "$ENV_FILE")" == 1 && -n "$(token_in_env)" ]]; then ok 'keys that are there (and right) stay once; only the missing ones are added'; else bad "duplicates: $(grep -c STPRICEBOT "$ENV_FILE")"; fi

fresh "${ENV_BASE}STPRICEBOT_WEB_BASE_PATH=/other"$'\n'
cp "$ENV_FILE" "$work/env.before"
first_run
cp "$work/err" "$work/err.ask"
price_bot_admin_before_nginx >"$work/out" 2>"$work/err"
if cmp -s "$work/env.before" "$ENV_FILE" && grep -qF 'STPRICEBOT_WEB_BASE_PATH is "/other", the site needs "/price-bot-admin"' "$work/err.ask" && ! price_bot_admin_on && [[ ! -e "$PRICE_BOT_ADMIN_TOKEN_CONF" ]] && ! grep -q restart "$LOG"; then ok 'a differing key: named, nothing changed, no restart, the page off this run'; else bad "differing: $(cat "$work/err.ask")"; fi

# A first line without its newline does not swallow the first appended key.
fresh 'OTHER=1'
first_run
price_bot_admin_before_nginx >"$work/out" 2>"$work/err"
if [[ "$(kv_get "$ENV_FILE" OTHER)" == 1 && "$(kv_get "$ENV_FILE" STPRICEBOT_WEB_ENABLED)" == 1 ]]; then ok 'a file without a final newline keeps its last line'; else bad "no newline: $(cat "$ENV_FILE")"; fi

# --- no write without consent ---
fresh "$ENV_BASE"
cp "$ENV_FILE" "$work/env.before"
first_run no
if cmp -s "$work/env.before" "$ENV_FILE" && [[ "$PRICE_BOT_ADMIN_URL" == none && "$PRICE_BOT_ENV_WRITE" == no ]]; then ok 'answered no: nothing written, remembered as none'; else bad "no: $PRICE_BOT_ADMIN_URL"; fi
fresh "$ENV_BASE"
cp "$ENV_FILE" "$work/env.before"
PRICE_BOT_ADMIN_URL=http://127.0.0.1:8091 PRICE_BOT_ADMIN_TOKEN_FILE="$ENV_FILE" UNATTENDED=yes
ask_price_bot_admin >"$work/out" 2>"$work/err"
if cmp -s "$work/env.before" "$ENV_FILE" && grep -q 'run the installer with --price-bot-admin on a terminal' "$work/err" && ! price_bot_admin_on; then ok 'unattended: the env file is not touched, one warning says how'; else bad "unattended: $(cat "$work/err")"; fi

# --- an existing token (the owner's): no write, checked like any token ---
fresh "${ENV_BASE}STPRICEBOT_WEB_ADMIN_TOKEN=owner-made-token-0123456789abcdef0123"$'\n'
cp "$ENV_FILE" "$work/env.before"
first_run
price_bot_admin_before_nginx >"$work/out" 2>"$work/err"
if cmp -s "$work/env.before" "$ENV_FILE" && grep -qF 'owner-made-token-0123456789abcdef0123' "$PRICE_BOT_ADMIN_TOKEN_CONF" && ! grep -q restart "$LOG"; then ok 'an existing token is used as it is: file untouched, no restart'; else bad 'existing token'; fi
fresh 'STPRICEBOT_WEB_ADMIN_TOKEN=bad$token'$'\n'
if (first_run) 2>"$work/err" || ! grep -q 'holds \$, " or' "$work/err"; then bad 'a token nginx cannot carry is refused'; else ok 'a token nginx cannot carry is refused (the event bot'"'"'s rule)'; fi

# --- a non-loopback address is refused ---
fresh "$ENV_BASE"
REPLY_FOR=([PRICE_BOT_ADMIN_URL]=http://192.0.2.1:8091 [PRICE_BOT_ADMIN_TOKEN_FILE]="$ENV_FILE")
if (ask_price_bot_admin) >"$work/out" 2>"$work/err"; then bad 'a non-loopback address passed'; elif grep -q 'PRICE_BOT_ADMIN_URL must be http://127.0.0.1' "$work/err"; then ok 'only this server'"'"'s own address is accepted'; else bad "url: $(cat "$work/err")"; fi

# --- nginx: the locations at /price-bot-admin/, apart from the event bot's ---
PRICE_BOT_ADMIN_URL=http://127.0.0.1:8091 BOT_ADMIN_URL=http://127.0.0.1:8090 HSTS_ADD_HEADER='add_header Strict-Transport-Security "max-age=1" always;'
conf="$( (nginx_bot_admin_locations; nginx_price_bot_admin_locations) )"
price="$(awk '/^    # The price bot/ { on = 1 } on' <<<"$conf")"
if grep -qF 'proxy_pass http://127.0.0.1:3800/api/price-bot-admin/authorize;' <<<"$price" && grep -qF 'location = /_seasonal_price_bot_admin_auth {' <<<"$price" && grep -qF 'location /price-bot-admin/ {' <<<"$price" && grep -qF 'proxy_pass http://127.0.0.1:8091;' <<<"$price" && grep -qF "include $PRICE_BOT_ADMIN_TOKEN_CONF;" <<<"$price"; then ok 'the locations: auth route, /price-bot-admin/, the bot and its own include'; else bad 'price locations'; fi
if grep -qF 'whether this is an admin' <<<"$price" && grep -qF 'X-Acting-User $seasonal_price_bot_acting_user;' <<<"$price" && ! grep -qF 'seasonal_acting_user' <<<"$price"; then ok 'admins only in the comment; its own acting-user variable, apart from the event bot'"'"'s'; else bad 'price variable'; fi
hygiene=yes
for line in 'proxy_set_header Cookie "";' 'proxy_set_header X-Forwarded-For "";' 'proxy_set_header X-Real-IP "";' 'proxy_set_header Forwarded "";' 'proxy_set_header X-Bot-Admin-Token "";' 'proxy_set_header X-Acting-User "";' 'add_header X-Frame-Options SAMEORIGIN always;' "add_header Content-Security-Policy \"frame-ancestors 'self'\" always;" 'proxy_hide_header X-Frame-Options;'; do
  grep -qF "$line" <<<"$price" || hygiene="$line"
done
if [[ "$hygiene" == yes ]]; then ok 'the same header hygiene as the event bot'; else bad "missing: $hygiene"; fi
event="$(awk '/^    # The event bot/ { on = 1 } /^    # The price bot/ { on = 0 } on' <<<"$conf")"
if [[ -n "$event" && "$event" != *price* ]]; then ok 'the event bot'"'"'s locations carry nothing of the price bot'; else bad 'event locations mixed'; fi

# --- --uninstall and the status line ---
mkdir -p "$STATE_DIR"
echo "PRICE_BOT_ADMIN_EMBEDDED=1" >"$work/site.env"
echo x >"$PRICE_BOT_ADMIN_TOKEN_CONF"
remove_price_bot_admin >"$work/out"
if [[ ! -e "$PRICE_BOT_ADMIN_TOKEN_CONF" && -z "$(kv_get "$work/site.env" PRICE_BOT_ADMIN_EMBEDDED)" ]]; then ok '--uninstall removes the include and the site'"'"'s switch'; else bad 'uninstall'; fi
PRICE_BOT_ADMIN_TOKEN_FILE=/etc/stpricebot.env PRICE_BOT_ADMIN_TOKEN_KEY=STPRICEBOT_WEB_ADMIN_TOKEN
if [[ "$(price_bot_admin_status)" == *'manage-price-bot -> http://127.0.0.1:8091 (token from STPRICEBOT_WEB_ADMIN_TOKEN in /etc/stpricebot.env)'* && "$(price_bot_admin_status)" != *"$token"* ]]; then ok '--status names the page, address and where the token is read from'; else bad "status: $(price_bot_admin_status)"; fi

# --- the answers example and the options ---
for key in PRICE_BOT_ADMIN_URL PRICE_BOT_ADMIN_TOKEN_FILE PRICE_BOT_ADMIN_TOKEN_KEY; do
  if grep -q "^$key=" "$DEPLOY/install/answers.example" && grep -qw "$key" "$DEPLOY/install.sh" && grep -qw "$key" "$LIB/common.sh"; then ok "$key: in the answers example, the answer keys and the state"; else bad "$key not wired"; fi
done
if grep -qxF '    --price-bot-admin) ASK_PRICE_BOT_ADMIN=yes ;;' "$DEPLOY/install.sh" && grep -qE '^  --price-bot-admin +nginx mode: ask again' "$DEPLOY/install.sh"; then ok 'install.sh takes and lists --price-bot-admin'; else bad '--price-bot-admin in install.sh'; fi
# shellcheck source=SCRIPTDIR/../install/lib/update.sh
source "$LIB/update.sh"
fake="$work/checkout"
mkdir -p "$fake/deploy"
printf '#!/bin/bash\necho "$*"\n' >"$fake/deploy/install.sh"
chmod +x "$fake/deploy/install.sh"
# shellcheck disable=SC2034 # reexec_installer reads them
got="$( (INSTALL_DIR="$fake" ANSWERS="" ASK_COINGECKO=no ASK_BOT_ADMIN=no ASK_PRICE_BOT_ADMIN=yes ASK_DISCORD=no; reexec_installer) )"
if [[ "$got" == '--price-bot-admin' ]]; then ok '--update passes --price-bot-admin on'; else bad "passed on: $got"; fi

if ((failures)); then
  echo "$failures failed"
  exit 1
fi
echo "all passed"
