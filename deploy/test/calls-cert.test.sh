#!/bin/bash
# ============================================================
# File:        calls-cert.test.sh
# Path:        deploy/test/calls-cert.test.sh
# Project:     Seasonal Entertainment
# Description: deploy/site/calls-cert.sh with a stand-in "docker" that records what it is asked:
#              a calls domain that is not a host name (a shell command, a command substitution, a
#              path, a newline, a space, an upper-case letter) is refused before docker runs at
#              all; a proper one reaches the shell in the container as a separate argument, never
#              inside the command text, and the certificate lands in the cert folder.
#              Run: bash deploy/test/calls-cert.test.sh; CI runs it. Exit code 1 on any failure.
# ============================================================

set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SCRIPT="$ROOT/deploy/site/calls-cert.sh"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
failures=0

mkdir -p "$WORK/bin"
# The stand-in: records every call (one argument per line, "--" between calls); answers the
# folder lookup with a path, the certificate reads with a line of text, and "compose restart".
cat > "$WORK/bin/docker" <<'STUB'
#!/bin/bash
{ printf '%s\n' "$@"; echo '--'; } >> "$STUB_LOG"
case "$*" in
  *" sh -c "*) echo "/data/caddy/certificates/ca/${@: -1}" ;;
  *" cat "*) echo "certificate bytes" ;;
esac
STUB
chmod +x "$WORK/bin/docker"

run() { # run <domain>: the script's exit code; the recorded calls land in $WORK/log
  : > "$WORK/log"
  rm -rf "$WORK/certs"
  STUB_LOG="$WORK/log" PATH="$WORK/bin:$PATH" bash "$SCRIPT" caddy-1 "$1" "$WORK/certs" "$WORK/calls" \
    > "$WORK/out" 2>&1
}
check() { # check <name> <condition result 0|1>
  if [[ "$2" -eq 0 ]]; then echo "ok   $1"; else echo "FAIL $1"; failures=$((failures + 1)); fi
}

while IFS= read -r domain; do
  run "$domain"; code=$?
  check "refuses $(printf '%q' "$domain")" "$([[ "$code" -ne 0 && ! -s "$WORK/log" ]] && echo 0 || echo 1)"
done <<'DOMAINS'
calls.example.org; touch /tmp/pwned
$(id).example.org
../x.example.org
calls example.org
Calls.Example.org
-calls.example.org
localhost
calls.example.org.
DOMAINS
run $'calls.example.org\nevil.example.org'; code=$?
check "refuses a domain with a second line" "$([[ "$code" -ne 0 && ! -s "$WORK/log" ]] && echo 0 || echo 1)"

run calls.example.org; code=$?
check "accepts a host name" "$([[ "$code" -eq 0 ]] && echo 0 || echo 1)"
# The shell command in the container names no domain: it gets it as the argument after "_".
shell_line="$(grep -n -x -- 'sh' "$WORK/log" | head -n 1 | cut -d: -f1)"
command_text="$(sed -n "$((shell_line + 2))p" "$WORK/log")"
check "the domain is not inside the command text" \
  "$([[ -n "$command_text" && "$command_text" != *calls.example.org* ]] && echo 0 || echo 1)"
check "the domain follows as its own argument" \
  "$([[ "$(sed -n "$((shell_line + 3)),$((shell_line + 4))p" "$WORK/log")" == $'_\ncalls.example.org' ]] && echo 0 || echo 1)"
check "the certificate is handed over" \
  "$([[ "$(cat "$WORK/certs/fullchain.pem" 2>/dev/null)" == 'certificate bytes' ]] && echo 0 || echo 1)"

[[ "$failures" -eq 0 ]] || { echo "$failures failed"; exit 1; }
echo 'all passed'
