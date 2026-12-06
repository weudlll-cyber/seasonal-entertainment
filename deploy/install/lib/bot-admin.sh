# shellcheck shell=bash
# ============================================================
# File:        bot-admin.sh
# Path:        deploy/install/lib/bot-admin.sh
# Project:     Seasonal Entertainment
# Description: The event bot's admin page inside the site (docs/DEPLOYMENT.md, "The event
#              bot's admin page"; nginx mode only): the question for the bot's local address
#              (an empty answer is remembered as "none"), its admin token read from one key of
#              the bot's own env file or typed hidden, never printed or stored in the state,
#              written only into the root-only nginx include /etc/seasonal/bot-admin-token.conf;
#              the nginx locations that ask the site (GET /api/bot-admin/authorize) about every
#              request before forwarding it to the bot with the token and the acting user's
#              name, its answers carrying the site's nosniff, referrer and framing headers; the
#              matching include after --rollback, its removal by --uninstall, and
#              the line in --status. What both bots' pages do alike (token and address checks, the
#              include file, the nginx locations and headers) is in bot-embed.sh.
# ============================================================

BOT_ADMIN_TOKEN_CONF="$STATE_DIR/bot-admin-token.conf"
BOT_ADMIN_DEFAULT_URL=http://127.0.0.1:8090
BOT_ADMIN_DEFAULT_KEY=STANNOUNCEBOT_WEB_ADMIN_TOKEN

# Shown before the question, only when it is really asked.
bot_admin_explanation() {
  cat <<EOF
The owner's own event bot (stannouncebot) has an admin page for its events. If that bot runs
on this server, the page can be shown inside the site at https://$SITE_DOMAIN/manage-events for
organisers and admins, with their site login (no second login). It needs the bot's admin page
address on this server (http://127.0.0.1:<port>) and the bot's admin token, which is read from
the bot's env file or typed (never shown or stored by the installer outside nginx's own file).
Not running that bot here? Leave it empty: it is not asked again (later: --bot-admin).
EOF
}

# true when this run embeds the bot's admin page.
bot_admin_on() {
  [[ "${MODE:-}" == nginx && -n "${BOT_ADMIN_URL:-}" && "$BOT_ADMIN_URL" != none ]]
}

# BOT_ADMIN_TOKEN from the key BOT_ADMIN_TOKEN_KEY of the file BOT_ADMIN_TOKEN_FILE (read_kv_key:
# that key only, the file never executed), or stops.
bot_admin_token_from_file() {
  BOT_ADMIN_TOKEN_KEY="${BOT_ADMIN_TOKEN_KEY:-$BOT_ADMIN_DEFAULT_KEY}"
  [[ "$BOT_ADMIN_TOKEN_KEY" =~ ^[A-Z_][A-Z0-9_]*$ ]] || die "BOT_ADMIN_TOKEN_KEY is not a KEY name: $BOT_ADMIN_TOKEN_KEY"
  [[ -f "$BOT_ADMIN_TOKEN_FILE" ]] || die "no such file: $BOT_ADMIN_TOKEN_FILE (BOT_ADMIN_TOKEN_FILE)"
  read_kv_key "$BOT_ADMIN_TOKEN_FILE" "$BOT_ADMIN_TOKEN_KEY" BOT_ADMIN_TOKEN
  [[ -n "$BOT_ADMIN_TOKEN" ]] || die "$BOT_ADMIN_TOKEN_FILE has no value for $BOT_ADMIN_TOKEN_KEY"
}

# The shared check (bot-embed.sh) with this bot's key, file and documentation section.
bot_admin_token_check() {
  bot_embed_token_check "$BOT_ADMIN_TOKEN" "${BOT_ADMIN_TOKEN_KEY:-}" "${BOT_ADMIN_TOKEN_FILE:-}" "The event bot's admin page"
}

# The question, on a terminal: the address ("yes" for the usual one, empty for none), then
# where the token comes from. Every answer of an earlier run is asked again.
bot_admin_question() {
  unset BOT_ADMIN_URL
  ask_optional BOT_ADMIN_URL "The event bot's admin page to embed: its address on this server, or yes for $BOT_ADMIN_DEFAULT_URL" \
    "$(bot_admin_explanation)"
  [[ "$BOT_ADMIN_URL" != yes ]] || BOT_ADMIN_URL="$BOT_ADMIN_DEFAULT_URL"
  BOT_ADMIN_TOKEN_KEY=""
  if [[ -z "$BOT_ADMIN_URL" ]]; then
    BOT_ADMIN_URL=none
    BOT_ADMIN_TOKEN_FILE=""
    return 0
  fi
  unset BOT_ADMIN_TOKEN_FILE
  ask_optional BOT_ADMIN_TOKEN_FILE "The bot's env file that holds its admin token (KEY=VALUE lines; empty to type the token instead)"
  if [[ -n "$BOT_ADMIN_TOKEN_FILE" ]]; then
    ask BOT_ADMIN_TOKEN_KEY "The key of the token in that file" "$BOT_ADMIN_DEFAULT_KEY"
  else
    ask_secret BOT_ADMIN_TOKEN "The bot's admin token (shown as *)"
  fi
}

# After decide_mode, before anything changes: the answers for the bot's admin page, checked,
# and its token in BOT_ADMIN_TOKEN (memory only; empty when a typed token of an earlier run
# stays in the include file). Asked on a terminal while never answered, or with --bot-admin
# (BOT_ADMIN_REASK, gather_answers); an unattended run asks nothing and remembers nothing.
ask_bot_admin() {
  BOT_ADMIN_TOKEN=""
  if [[ "$MODE" != nginx ]]; then
    [[ "${ASK_BOT_ADMIN:-no}" == no ]] || die "--bot-admin: the event bot's admin page can be embedded in nginx mode only (docs/DEPLOYMENT.md)"
    say "the event bot's admin page: nginx mode only, not set up here (docs/DEPLOYMENT.md, \"The event bot's admin page\")"
    BOT_ADMIN_URL="" BOT_ADMIN_TOKEN_FILE="" BOT_ADMIN_TOKEN_KEY=""
    return 0
  fi
  [[ "${BOT_ADMIN_REASK:-no}" == no ]] || BOT_ADMIN_URL=""
  if [[ -z "${BOT_ADMIN_URL:-}" && "$UNATTENDED" == no ]] && have_tty; then
    bot_admin_question
  fi
  [[ "${ASK_BOT_ADMIN:-no}" == no || -n "${BOT_ADMIN_URL:-}" ]] || die "--bot-admin needs a terminal"
  [[ "${BOT_ADMIN_URL:-}" != yes ]] || BOT_ADMIN_URL="$BOT_ADMIN_DEFAULT_URL"
  if ! bot_admin_on; then
    [[ "${BOT_ADMIN_URL:-}" != none ]] || BOT_ADMIN_TOKEN_FILE="" BOT_ADMIN_TOKEN_KEY=""
    return 0
  fi
  BOT_ADMIN_URL="${BOT_ADMIN_URL%/}"
  bot_embed_loopback_url BOT_ADMIN_URL "$BOT_ADMIN_URL"
  if [[ -n "${BOT_ADMIN_TOKEN_FILE:-}" ]]; then
    bot_admin_token_from_file
  elif [[ -z "$BOT_ADMIN_TOKEN" ]]; then
    BOT_ADMIN_TOKEN_KEY=""
    # Typed on an earlier run: nginx's include keeps it.
    [[ -s "$BOT_ADMIN_TOKEN_CONF" ]] && return 0
    if [[ "$UNATTENDED" == yes ]] || ! have_tty; then
      die "no admin token for the event bot's page: give BOT_ADMIN_TOKEN_FILE (and BOT_ADMIN_TOKEN_KEY) in the answers file, or run with --bot-admin on a terminal"
    fi
    ask_secret BOT_ADMIN_TOKEN "The bot's admin token (shown as *)"
  fi
  bot_admin_token_check
}

# The include nginx reads the token from (root only; bot-embed.sh).
write_bot_admin_token() {
  bot_embed_write_token_conf "$BOT_ADMIN_TOKEN_CONF" "$BOT_ADMIN_TOKEN" "event bot"
}

# setup_nginx, before the site's file: the token in place when the page is embedded.
bot_admin_before_nginx() {
  if bot_admin_on && [[ -n "${BOT_ADMIN_TOKEN:-}" ]]; then
    write_bot_admin_token
    say "the event bot's admin token: in $BOT_ADMIN_TOKEN_CONF (root only, never shown)"
  fi
  BOT_ADMIN_TOKEN=""
}

# setup_nginx, after the site's file: without the page no file of ours names the include, so
# it goes; with it, a hint when the bot does not answer under /bot-admin/ yet (its env file
# needs STANNOUNCEBOT_WEB_EMBEDDED=1 and STANNOUNCEBOT_WEB_BASE_PATH=/bot-admin).
bot_admin_after_nginx() {
  local code
  if ! bot_admin_on; then
    rm -f "$BOT_ADMIN_TOKEN_CONF"
    return 0
  fi
  say "the event bot's admin page: https://$SITE_DOMAIN/manage-events (staff only) -> $BOT_ADMIN_URL"
  code="$(curl -s -o /dev/null --max-time 5 -w '%{http_code}' "$BOT_ADMIN_URL/bot-admin/health" || true)"
  [[ "$code" == 2* ]] ||
    warn "the event bot does not answer on $BOT_ADMIN_URL/bot-admin/health (${code:-no answer}): set STANNOUNCEBOT_WEB_EMBEDDED=1 and STANNOUNCEBOT_WEB_BASE_PATH=/bot-admin in its env file and restart it"
}

# The site's server block, when the page is embedded (nginx_site_conf; bot-embed.sh).
nginx_bot_admin_locations() {
  bot_embed_locations "event bot's admin page" staff bot_admin /bot-admin "$BOT_ADMIN_URL" "$BOT_ADMIN_TOKEN_CONF" seasonal_acting_user
}

# --rollback, after the snapshot's nginx files are back: the include and site.env's
# BOT_ADMIN_EMBEDDED follow them. A token named by a file comes from the snapshot's answers.
bot_admin_rollback() {
  local snap="$1" env
  env="$(site_env)"
  if ! bot_embed_in_nginx_files "$BOT_ADMIN_TOKEN_CONF"; then
    rm -f "$BOT_ADMIN_TOKEN_CONF"
    [[ -z "$(kv_get "$env" BOT_ADMIN_EMBEDDED)" ]] || { kv_unset "$env" BOT_ADMIN_EMBEDDED; bot_embed_restart_site; }
    return 0
  fi
  if [[ ! -s "$BOT_ADMIN_TOKEN_CONF" ]]; then
    BOT_ADMIN_TOKEN_FILE="$(kv_get "$snap/install.conf" BOT_ADMIN_TOKEN_FILE)"
    BOT_ADMIN_TOKEN_KEY="$(kv_get "$snap/install.conf" BOT_ADMIN_TOKEN_KEY)"
    [[ -n "$BOT_ADMIN_TOKEN_FILE" ]] ||
      die "the snapshot's nginx files embed the event bot's admin page, whose typed token is gone: run the installer with --bot-admin"
    bot_admin_token_from_file
    bot_admin_token_check
    write_bot_admin_token
    BOT_ADMIN_TOKEN=""
  fi
  [[ "$(kv_get "$env" BOT_ADMIN_EMBEDDED)" == 1 ]] || { kv_set "$env" BOT_ADMIN_EMBEDDED 1; bot_embed_restart_site; }
}

# --uninstall, after the nginx files are gone: the token include and the site's switch.
remove_bot_admin() {
  kv_unset "$(site_env)" BOT_ADMIN_EMBEDDED
  [[ -f "$BOT_ADMIN_TOKEN_CONF" ]] || return 0
  rm -f "$BOT_ADMIN_TOKEN_CONF"
  say "the event bot's admin token include removed ($BOT_ADMIN_TOKEN_CONF)"
}

bot_admin_status() {
  if bot_admin_on; then
    say "event bot's admin page: https://$SITE_DOMAIN/manage-events -> $BOT_ADMIN_URL (token $([[ -n "$BOT_ADMIN_TOKEN_FILE" ]] && echo "from $BOT_ADMIN_TOKEN_KEY in $BOT_ADMIN_TOKEN_FILE" || echo typed))"
  else
    say "event bot's admin page: ${BOT_ADMIN_URL:-not asked yet}"
  fi
}
