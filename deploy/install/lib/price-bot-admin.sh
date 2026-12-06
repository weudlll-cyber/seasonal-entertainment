# shellcheck shell=bash
# ============================================================
# File:        price-bot-admin.sh
# Path:        deploy/install/lib/price-bot-admin.sh
# Project:     Seasonal Entertainment
# Description: The price bot's admin page inside the site (docs/DEPLOYMENT.md, "The price bot's
#              admin page"; nginx mode only; admins only, decided 2026-12-06): the question for
#              the bot's local address (an empty answer is remembered as "none"), its admin token
#              read from one key of the bot's env file (/etc/stpricebot.env), never printed or
#              stored in the state, written only into the root-only nginx include
#              /etc/seasonal/price-bot-admin-token.conf; the nginx locations at /price-bot-admin/
#              (bot-embed.sh) that ask the site (GET /api/price-bot-admin/authorize); the matching
#              include after --rollback, its removal by --uninstall, and the line in --status.
#              When the env file exists but has no token, the installer sets the bot up for it
#              (once asked, default yes): STPRICEBOT_WEB_ENABLED=1, a generated token (64 hex
#              characters, never shown), STPRICEBOT_WEB_EMBEDDED=1 and
#              STPRICEBOT_WEB_BASE_PATH=/price-bot-admin are appended, the file's owner and mode
#              and every other line untouched, then stpricebot is restarted. A key that is already
#              there is never overwritten: if one differs from what the site needs, the run says
#              which and changes nothing.
# ============================================================

PRICE_BOT_ADMIN_TOKEN_CONF="$STATE_DIR/price-bot-admin-token.conf"
PRICE_BOT_ADMIN_DEFAULT_URL=http://127.0.0.1:8091
PRICE_BOT_ADMIN_DEFAULT_FILE=/etc/stpricebot.env
PRICE_BOT_ADMIN_DEFAULT_KEY=STPRICEBOT_WEB_ADMIN_TOKEN
PRICE_BOT_SERVICE=stpricebot
# The other settings the bot needs in its env file, KEY=VALUE (the token's key is the answer's).
PRICE_BOT_ADMIN_SETTINGS=(
  "STPRICEBOT_WEB_ENABLED=1"
  "STPRICEBOT_WEB_EMBEDDED=1"
  "STPRICEBOT_WEB_BASE_PATH=/price-bot-admin"
)

# Shown before the question, only when it is really asked.
price_bot_admin_explanation() {
  cat <<EOF
The price bot (stpricebot) has an admin page for its groups and mining rates. If that bot runs
on this server, the page can be shown inside the site at https://$SITE_DOMAIN/manage-price-bot
for admins only, with their site login (no second login). It needs the bot's admin page address
on this server (http://127.0.0.1:<port>) and the bot's admin token in its env file; if the env
file has none yet, the installer can set the bot up for it (it asks first and never shows the
token).
Not running that bot here? Leave it empty: it is not asked again (later: --price-bot-admin).
EOF
}

# true when this run embeds the bot's admin page (not while the bot's env file asked for a change
# the installer will not make: PRICE_BOT_ADMIN_SKIP).
price_bot_admin_on() {
  [[ "${MODE:-}" == nginx && -n "${PRICE_BOT_ADMIN_URL:-}" && "$PRICE_BOT_ADMIN_URL" != none && "${PRICE_BOT_ADMIN_SKIP:-no}" == no ]]
}

# PRICE_BOT_ADMIN_TOKEN from the key PRICE_BOT_ADMIN_TOKEN_KEY of the file PRICE_BOT_ADMIN_TOKEN_FILE
# (read_kv_key: that key only, the file never executed); empty when the key has no value.
price_bot_admin_token_from_file() {
  PRICE_BOT_ADMIN_TOKEN_KEY="${PRICE_BOT_ADMIN_TOKEN_KEY:-$PRICE_BOT_ADMIN_DEFAULT_KEY}"
  [[ "$PRICE_BOT_ADMIN_TOKEN_KEY" =~ ^[A-Z_][A-Z0-9_]*$ ]] || die "PRICE_BOT_ADMIN_TOKEN_KEY is not a KEY name: $PRICE_BOT_ADMIN_TOKEN_KEY"
  [[ -f "$PRICE_BOT_ADMIN_TOKEN_FILE" ]] || die "no such file: $PRICE_BOT_ADMIN_TOKEN_FILE (PRICE_BOT_ADMIN_TOKEN_FILE)"
  read_kv_key "$PRICE_BOT_ADMIN_TOKEN_FILE" "$PRICE_BOT_ADMIN_TOKEN_KEY" PRICE_BOT_ADMIN_TOKEN
}

# The shared check (bot-embed.sh) with this bot's key, file and documentation section.
price_bot_admin_token_check() {
  bot_embed_token_check "$PRICE_BOT_ADMIN_TOKEN" "${PRICE_BOT_ADMIN_TOKEN_KEY:-}" "${PRICE_BOT_ADMIN_TOKEN_FILE:-}" "The price bot's admin page"
}

# One line per setting of the bot's env file that has another value than the site needs (a switch
# counts as on in any of the forms a bot reads: 1, true, yes, on); nothing for a missing or empty one.
price_bot_admin_differing() {
  local pair key want have
  for pair in "${PRICE_BOT_ADMIN_SETTINGS[@]}"; do
    key="${pair%%=*}" want="${pair#*=}"
    read_kv_key "$PRICE_BOT_ADMIN_TOKEN_FILE" "$key" have
    [[ -n "$have" && "$have" != "$want" ]] || continue
    [[ "$want" == 1 && "${have,,}" =~ ^(true|yes|on)$ ]] && continue
    echo "$key is \"$have\", the site needs \"$want\""
  done
}

# The question, on a terminal: the address ("yes" for the usual one, empty for none), then the bot's
# env file and the key of the token in it. Every answer of an earlier run is asked again.
price_bot_admin_question() {
  unset PRICE_BOT_ADMIN_URL
  ask_optional PRICE_BOT_ADMIN_URL "The price bot's admin page to embed: its address on this server, or yes for $PRICE_BOT_ADMIN_DEFAULT_URL" \
    "$(price_bot_admin_explanation)"
  [[ "$PRICE_BOT_ADMIN_URL" != yes ]] || PRICE_BOT_ADMIN_URL="$PRICE_BOT_ADMIN_DEFAULT_URL"
  PRICE_BOT_ADMIN_TOKEN_KEY=""
  if [[ -z "$PRICE_BOT_ADMIN_URL" ]]; then
    PRICE_BOT_ADMIN_URL=none
    PRICE_BOT_ADMIN_TOKEN_FILE=""
    return 0
  fi
  unset PRICE_BOT_ADMIN_TOKEN_FILE
  ask PRICE_BOT_ADMIN_TOKEN_FILE "The price bot's env file" "$PRICE_BOT_ADMIN_DEFAULT_FILE"
  ask PRICE_BOT_ADMIN_TOKEN_KEY "The key of the admin token in that file" "$PRICE_BOT_ADMIN_DEFAULT_KEY"
}

# The env file has no token: set the bot up for the page, after asking once (default yes). Sets
# PRICE_BOT_ENV_WRITE=yes (price_bot_admin_write_env does it, after the snapshot) or leaves the
# page off for this run (PRICE_BOT_ADMIN_SKIP) or for good ("none", when the answer is no).
price_bot_admin_offer_setup() {
  local differing answer
  differing="$(price_bot_admin_differing)"
  if [[ -n "$differing" ]]; then
    warn "the price bot's env file $PRICE_BOT_ADMIN_TOKEN_FILE has no $PRICE_BOT_ADMIN_TOKEN_KEY, and other settings the page needs differ; nothing was changed and the page is not set up now:
$differing
  Change them yourself (restart the bot), or remove those lines so the installer can set the bot up, then run --price-bot-admin."
    PRICE_BOT_ADMIN_SKIP=yes
    return 0
  fi
  if [[ "$UNATTENDED" == yes ]] || ! have_tty; then
    warn "the price bot's env file has no $PRICE_BOT_ADMIN_TOKEN_KEY: the page is not set up now; run the installer with --price-bot-admin on a terminal to set the bot up for it"
    PRICE_BOT_ADMIN_SKIP=yes
    return 0
  fi
  ask answer "The price bot's env file $PRICE_BOT_ADMIN_TOKEN_FILE has no admin token. Add the settings for the admin page there (a new token, never shown) and restart $PRICE_BOT_SERVICE? (yes/no)" yes
  if [[ "$answer" == yes ]]; then
    PRICE_BOT_ENV_WRITE=yes
  else
    say "the price bot's admin page: not set up (answered no; --price-bot-admin asks again)"
    PRICE_BOT_ADMIN_URL=none PRICE_BOT_ADMIN_TOKEN_FILE="" PRICE_BOT_ADMIN_TOKEN_KEY=""
  fi
}

# After decide_mode, before anything changes: the answers for the price bot's admin page, checked,
# its token in PRICE_BOT_ADMIN_TOKEN (memory only) or the plan to make one. Asked on a terminal
# while never answered, or with --price-bot-admin (PRICE_BOT_ADMIN_REASK, gather_answers); an
# unattended run asks nothing and remembers nothing.
ask_price_bot_admin() {
  PRICE_BOT_ADMIN_TOKEN="" PRICE_BOT_ENV_WRITE=no PRICE_BOT_ADMIN_SKIP=no
  if [[ "$MODE" != nginx ]]; then
    [[ "${ASK_PRICE_BOT_ADMIN:-no}" == no ]] || die "--price-bot-admin: the price bot's admin page can be embedded in nginx mode only (docs/DEPLOYMENT.md)"
    say "the price bot's admin page: nginx mode only, not set up here (docs/DEPLOYMENT.md, \"The price bot's admin page\")"
    PRICE_BOT_ADMIN_URL="" PRICE_BOT_ADMIN_TOKEN_FILE="" PRICE_BOT_ADMIN_TOKEN_KEY=""
    return 0
  fi
  [[ "${PRICE_BOT_ADMIN_REASK:-no}" == no ]] || PRICE_BOT_ADMIN_URL=""
  if [[ -z "${PRICE_BOT_ADMIN_URL:-}" && "$UNATTENDED" == no ]] && have_tty; then
    price_bot_admin_question
  fi
  [[ "${ASK_PRICE_BOT_ADMIN:-no}" == no || -n "${PRICE_BOT_ADMIN_URL:-}" ]] || die "--price-bot-admin needs a terminal"
  [[ "${PRICE_BOT_ADMIN_URL:-}" != yes ]] || PRICE_BOT_ADMIN_URL="$PRICE_BOT_ADMIN_DEFAULT_URL"
  if ! price_bot_admin_on; then
    [[ "${PRICE_BOT_ADMIN_URL:-}" != none ]] || PRICE_BOT_ADMIN_TOKEN_FILE="" PRICE_BOT_ADMIN_TOKEN_KEY=""
    return 0
  fi
  PRICE_BOT_ADMIN_URL="${PRICE_BOT_ADMIN_URL%/}"
  bot_embed_loopback_url PRICE_BOT_ADMIN_URL "$PRICE_BOT_ADMIN_URL"
  PRICE_BOT_ADMIN_TOKEN_FILE="${PRICE_BOT_ADMIN_TOKEN_FILE:-$PRICE_BOT_ADMIN_DEFAULT_FILE}"
  price_bot_admin_token_from_file
  if [[ -z "$PRICE_BOT_ADMIN_TOKEN" ]]; then
    price_bot_admin_offer_setup
    return 0
  fi
  # A token is there (the owner's or an earlier run's): nothing is written; a setting that
  # differs only gets a word, the health check after nginx says whether the page answers.
  price_bot_admin_differing | while IFS= read -r line; do warn "the price bot's env file: $line"; done
  price_bot_admin_token_check
}

# Appends what the bot's env file lacks (the file's owner, mode and other lines stay as they are:
# nothing is rewritten), with a generated token that goes nowhere but into that file, then
# restarts the bot. After the snapshot, with the token read back and checked like any other.
price_bot_admin_write_env() {
  local file="$PRICE_BOT_ADMIN_TOKEN_FILE" pair key have token
  token="$(new_secret)"
  # A last line without its newline would swallow the first appended key.
  [[ ! -s "$file" || -z "$(tail -c1 "$file")" ]] || printf '\n' >>"$file"
  for pair in "${PRICE_BOT_ADMIN_SETTINGS[@]}"; do
    key="${pair%%=*}"
    read_kv_key "$file" "$key" have
    [[ -n "$have" ]] || printf '%s\n' "$pair" >>"$file"
  done
  printf '%s=%s\n' "$PRICE_BOT_ADMIN_TOKEN_KEY" "$token" >>"$file"
  say "the price bot's env file: the admin page's settings and a new token added (the token is not shown)"
  systemctl restart "$PRICE_BOT_SERVICE" || warn "$PRICE_BOT_SERVICE did not restart: restart it by hand so it reads its env file"
  price_bot_admin_token_from_file
  price_bot_admin_token_check
}

# The include nginx reads the token from (root only; bot-embed.sh).
write_price_bot_admin_token() {
  bot_embed_write_token_conf "$PRICE_BOT_ADMIN_TOKEN_CONF" "$PRICE_BOT_ADMIN_TOKEN" "price bot"
}

# setup_nginx, before the site's file: the bot set up when that was agreed, and the token in place
# when the page is embedded.
price_bot_admin_before_nginx() {
  if price_bot_admin_on; then
    [[ "$PRICE_BOT_ENV_WRITE" == no ]] || price_bot_admin_write_env
    write_price_bot_admin_token
    say "the price bot's admin token: in $PRICE_BOT_ADMIN_TOKEN_CONF (root only, never shown)"
  fi
  PRICE_BOT_ADMIN_TOKEN=""
}

# setup_nginx, after the site's file: without the page no file of ours names the include, so it
# goes; with it, a hint when the bot does not answer under /price-bot-admin/ (a bot that was just
# restarted gets a few seconds).
price_bot_admin_after_nginx() {
  local code tries=1 i
  if ! price_bot_admin_on; then
    rm -f "$PRICE_BOT_ADMIN_TOKEN_CONF"
    return 0
  fi
  say "the price bot's admin page: https://$SITE_DOMAIN/manage-price-bot (admins only) -> $PRICE_BOT_ADMIN_URL"
  [[ "$PRICE_BOT_ENV_WRITE" == no ]] || tries=10
  for ((i = 0; i < tries; i++)); do
    code="$(curl -s -o /dev/null --max-time 5 -w '%{http_code}' "$PRICE_BOT_ADMIN_URL/price-bot-admin/health" || true)"
    [[ "$code" != 2* ]] || return 0
    ((i == tries - 1)) || sleep 1
  done
  warn "the price bot does not answer on $PRICE_BOT_ADMIN_URL/price-bot-admin/health (${code:-no answer}): its env file needs STPRICEBOT_WEB_ENABLED=1, STPRICEBOT_WEB_EMBEDDED=1 and STPRICEBOT_WEB_BASE_PATH=/price-bot-admin; restart $PRICE_BOT_SERVICE"
}

# The site's server block, when the page is embedded (nginx_site_conf; bot-embed.sh).
nginx_price_bot_admin_locations() {
  bot_embed_locations "price bot's admin page" "an admin" price_bot_admin /price-bot-admin "$PRICE_BOT_ADMIN_URL" "$PRICE_BOT_ADMIN_TOKEN_CONF" seasonal_price_bot_acting_user
}

# --rollback, after the snapshot's nginx files are back: the include and site.env's
# PRICE_BOT_ADMIN_EMBEDDED follow them. The token comes from the snapshot's answers (the bot's env
# file is not part of a snapshot: the settings added to it stay, harmless without the location).
price_bot_admin_rollback() {
  local snap="$1" env
  env="$(site_env)"
  if ! bot_embed_in_nginx_files "$PRICE_BOT_ADMIN_TOKEN_CONF"; then
    rm -f "$PRICE_BOT_ADMIN_TOKEN_CONF"
    [[ -z "$(kv_get "$env" PRICE_BOT_ADMIN_EMBEDDED)" ]] || { kv_unset "$env" PRICE_BOT_ADMIN_EMBEDDED; bot_embed_restart_site; }
    return 0
  fi
  if [[ ! -s "$PRICE_BOT_ADMIN_TOKEN_CONF" ]]; then
    PRICE_BOT_ADMIN_TOKEN_FILE="$(kv_get "$snap/install.conf" PRICE_BOT_ADMIN_TOKEN_FILE)"
    PRICE_BOT_ADMIN_TOKEN_KEY="$(kv_get "$snap/install.conf" PRICE_BOT_ADMIN_TOKEN_KEY)"
    [[ -n "$PRICE_BOT_ADMIN_TOKEN_FILE" ]] ||
      die "the snapshot's nginx files embed the price bot's admin page, whose token file is not known: run the installer with --price-bot-admin"
    price_bot_admin_token_from_file
    [[ -n "$PRICE_BOT_ADMIN_TOKEN" ]] || die "$PRICE_BOT_ADMIN_TOKEN_FILE has no value for $PRICE_BOT_ADMIN_TOKEN_KEY"
    price_bot_admin_token_check
    write_price_bot_admin_token
    PRICE_BOT_ADMIN_TOKEN=""
  fi
  [[ "$(kv_get "$env" PRICE_BOT_ADMIN_EMBEDDED)" == 1 ]] || { kv_set "$env" PRICE_BOT_ADMIN_EMBEDDED 1; bot_embed_restart_site; }
}

# --uninstall, after the nginx files are gone: the token include and the site's switch.
remove_price_bot_admin() {
  kv_unset "$(site_env)" PRICE_BOT_ADMIN_EMBEDDED
  [[ -f "$PRICE_BOT_ADMIN_TOKEN_CONF" ]] || return 0
  rm -f "$PRICE_BOT_ADMIN_TOKEN_CONF"
  say "the price bot's admin token include removed ($PRICE_BOT_ADMIN_TOKEN_CONF)"
}

price_bot_admin_status() {
  if price_bot_admin_on; then
    say "price bot's admin page: https://$SITE_DOMAIN/manage-price-bot -> $PRICE_BOT_ADMIN_URL (token from $PRICE_BOT_ADMIN_TOKEN_KEY in $PRICE_BOT_ADMIN_TOKEN_FILE)"
  else
    say "price bot's admin page: ${PRICE_BOT_ADMIN_URL:-not asked yet}"
  fi
}
