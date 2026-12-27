# shellcheck shell=bash
# ============================================================
# File:        bot-embed.sh
# Path:        deploy/install/lib/bot-embed.sh
# Project:     Seasonal Entertainment
# Description: What the installer does alike for every bot admin page embedded in the site (the
#              event bot's, bot-admin.sh, and the price bot's, price-bot-admin.sh; docs/BOT-ADMIN-SETUP.md,
#              "The event bot's admin page" and "The price bot's admin page"; nginx mode only):
#              the checks of a bot's token (it goes into nginx's configuration between double
#              quotes) and of its address (this server only), the root-only nginx include that
#              holds the token, the nginx locations that ask the site (GET <api>/authorize) about
#              every request before forwarding it to the bot with the token and the acting user's
#              name, the framing and type headers of the bot's answers, whether the installer's
#              nginx files name an include (--rollback) and the site's restart for its switch.
#              Each bot passes its own names; nothing here knows which bot it serves.
# ============================================================

# bot_embed_token_check TOKEN KEY FILE DOCS: the token goes into nginx's configuration between
# double quotes, where any printable ASCII character is taken as it is (; { } # ' and spaces
# included) except " (ends the string), $ (a variable) and \ (an escape). Control characters
# cannot be in a header; other bytes (non-ASCII) or spaces at either end would reach the bot
# changed (decoded as Latin-1, trimmed), so its comparison would fail. Any of those: the bot's
# token has to be replaced. KEY and FILE (may be empty) and the DOCS section name only say where.
bot_embed_token_check() {
  local token="$1" key="$2" file="$3" docs="$4" LC_ALL=C why="" i code
  if ((${#token} > 1024)); then
    why="is longer than 1024 characters"
  elif [[ "$token" == *[\$\"\\]* ]]; then
    why='holds $, " or \, which nginx cannot pass on as they are'
  elif [[ "$token" == " "* || "$token" == *" " ]]; then
    why="starts or ends with a space"
  fi
  # Byte by byte (LC_ALL=C): character classes differ between platforms' regex libraries.
  for ((i = 0; i < ${#token} && ${#why} == 0; i++)); do
    printf -v code '%d' "'${token:i:1}"
    ((code >= 32 && code <= 126)) || why="holds control characters or characters outside ASCII"
  done
  [[ -z "$why" ]] && return 0
  die "the bot's admin token $why: it is not written into nginx's configuration; nothing was changed.
  Give the bot a new token made of letters and digits, for example the output of
  'openssl rand -hex 32', as ${key:-its admin token} in ${file:-its env file}, restart the bot,
  then run this installer again (docs/BOT-ADMIN-SETUP.md, \"$docs\")"
}

# bot_embed_loopback_url NAME VALUE: the bot takes its token only from this server itself, and
# nginx must not be pointed anywhere else with it: http://127.0.0.1:<port> or http://[::1]:<port>.
bot_embed_loopback_url() {
  local port_re='^http://(127\.0\.0\.1|\[::1\]):([0-9]{1,5})$'
  if ! [[ "$2" =~ $port_re ]] || ((10#${BASH_REMATCH[2]} < 1 || 10#${BASH_REMATCH[2]} > 65535)); then
    die "$1 must be http://127.0.0.1:<port> or http://[::1]:<port> (the bot's admin page on this server): $2"
  fi
}

# bot_embed_write_token_conf FILE TOKEN LABEL: the include nginx reads the token from: root only,
# created with umask 077 and moved into place in one step, so it is never readable by others,
# not even half-written.
bot_embed_write_token_conf() {
  local conf="$1" token="$2" label="$3" tmp
  install -d -m 700 "$STATE_DIR"
  tmp="$(umask 077 && mktemp "$conf.XXXXXX")"
  {
    echo "# Written by deploy/install.sh: the $label's admin token for nginx (root only)."
    printf 'proxy_set_header X-Bot-Admin-Token "%s";\n' "$token"
  } >"$tmp"
  chown root:root "$tmp"
  chmod 600 "$tmp"
  mv "$tmp" "$conf"
}

# The bot's page runs on the site's origin: it gets the site's framing and type rules, whatever
# the bot sends of these (hidden first, so no header comes twice). No script or style policy:
# that could break the bot's page. The site's server block has one add_header of its own, HSTS
# (nginx.sh): nginx drops a server's in a location that has its own, so every one added there
# must be added here too (deploy/test/server-hardening.test.sh checks it). HSTS is not hidden
# first: the map behind it reads the bot's answer, so the bot's own header, if any, stays.
BOT_ADMIN_HEADERS=(
  "X-Content-Type-Options nosniff"
  "Referrer-Policy same-origin"
  "X-Frame-Options SAMEORIGIN"
  "Content-Security-Policy \"frame-ancestors 'self'\""
)
bot_admin_headers() {
  local header
  for header in "${BOT_ADMIN_HEADERS[@]}"; do
    echo "        proxy_hide_header ${header%% *};"
  done
  for header in "${BOT_ADMIN_HEADERS[@]}"; do
    echo "        add_header $header always;"
  done
  echo "        $HSTS_ADD_HEADER"
}

# bot_embed_locations LABEL WHO NAME PATH URL CONF VAR: the site's server block, for one embedded
# bot page (nginx_site_conf). LABEL ("event bot's admin page") and WHO ("staff") are for the
# comments; NAME makes the internal auth location /_seasonal_<NAME>_auth; VAR is nginx's variable
# for the acting user; PATH the bot's base path and the site's authorize route (/bot-admin:
# /api/bot-admin/authorize); URL the bot's address; CONF the token include. A proxy_set_header in
# a location replaces every inherited one, so each location sets all the headers it needs.
bot_embed_locations() {
  local label="$1" who="$2" name="$3" path="$4" url="$5" conf="$6" var="$7"
  echo "    # The $label: for every request nginx first asks the site, with the"
  echo "    # visitor's cookie, whether this is $who (204 with X-Acting-User; 401/403 reach the"
  echo "    # visitor as they are); only then it goes to the bot, with the bot's token."
  echo "    location = /_seasonal_${name}_auth {"
  echo "        internal;"
  echo "        proxy_pass http://127.0.0.1:$SITE_LOCAL_PORT/api$path/authorize;"
  echo "        # A subrequest keeps the visitor's method; the site's question is always a GET."
  echo "        proxy_method GET;"
  echo "        proxy_pass_request_body off;"
  echo "        proxy_set_header Content-Length \"\";"
  proxy_headers
  echo "        proxy_set_header X-Original-Method \$request_method;"
  echo "        proxy_set_header X-Original-URI \$request_uri;"
  echo "        # A visitor's own headers of these names go nowhere."
  echo "        proxy_set_header X-Bot-Admin-Token \"\";"
  echo "        proxy_set_header X-Acting-User \"\";"
  echo "    }"
  echo "    location $path/ {"
  echo "        auth_request /_seasonal_${name}_auth;"
  echo "        auth_request_set \$$var \$upstream_http_x_acting_user;"
  echo "        # No path after the address: the bot gets the path as asked, $path/ included."
  echo "        proxy_pass $url;"
  echo "        proxy_http_version 1.1;"
  echo "        proxy_set_header Host \$host;"
  echo "        proxy_set_header X-Forwarded-Proto https;"
  echo "        # The bot takes its token only from this server's own address: no visitor address"
  echo "        # headers that a proxy-aware bot could take as the client instead."
  echo "        proxy_set_header X-Forwarded-For \"\";"
  echo "        proxy_set_header X-Real-IP \"\";"
  echo "        proxy_set_header Forwarded \"\";"
  echo "        # The bot logs in by the token on every request: the visitor's cookies (the site's"
  echo "        # session among them) stay with the site."
  echo "        proxy_set_header Cookie \"\";"
  echo "        # Always replaced: the site's answer (auth_request lets only 2xx through, so it is"
  echo "        # set) and the token from the root-only include; never what the visitor sent."
  echo "        proxy_set_header X-Acting-User \$$var;"
  echo "        include $conf;"
  bot_admin_headers
  echo "    }"
}

# bot_embed_in_nginx_files CONF: true when a file of the installer's nginx files names the include
# (after --rollback put the snapshot's files back).
bot_embed_in_nginx_files() {
  local path
  for path in $(nginx_own_files); do
    ! grep -qsF "$1" "$path" || return 0
  done
  return 1
}

# The site reads its embedded switches (BOT_ADMIN_EMBEDDED, PRICE_BOT_ADMIN_EMBEDDED) when it
# starts: a running site is started again with the changed one.
bot_embed_restart_site() {
  docker ps --format '{{.Names}}' 2>/dev/null | grep -qx seasonal-site-site-1 || return 0
  compose_site up -d site >/dev/null 2>&1 || warn "the site did not restart; run the installer again"
}
