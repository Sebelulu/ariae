#!/usr/bin/env bash
# iPhone builds. Keys live in ~/.config/ariae, never in this repository.
#   scripts/ios.sh setup     save the Expo token and Apple key on this machine
#   scripts/ios.sh release   build in Expo's cloud and upload to TestFlight
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
dir="$HOME/.config/ariae"; env_file="$dir/ios.env"; key_file="$dir/AuthKey.p8"
export EXPO_NO_TELEMETRY=1
eas() { npx --yes eas-cli@latest "$@"; }

setup() {
  local token line key=""
  read -rsp "Expo access token (hidden while you paste): " token; echo
  [[ -n $token ]] || { echo "The Expo token is empty."; exit 1; }
  echo "Open the AuthKey .p8 file in a text editor, copy everything, paste it here and press Enter (nothing shows while you paste):"
  while IFS= read -rs line; do
    line="${line%$'\r'}"; key+="$line"$'\n'
    [[ $line == *"END PRIVATE KEY"* ]] && break
  done
  openssl pkey -noout <<<"$key" 2>/dev/null || { echo "That is not a complete .p8 key. Nothing was saved."; exit 1; }
  EXPO_TOKEN="$token" eas whoami || { echo "Expo did not accept the token. Nothing was saved."; exit 1; }
  mkdir -p "$dir"; chmod 700 "$dir"
  printf '%s' "$key" > "$key_file"
  {
    printf 'export EXPO_TOKEN=%q\n' "$token"
  } > "$env_file"
  chmod 600 "$env_file" "$key_file"
  echo "Saved. Tell Claude Code: keys are in place."
}

release() {
  [[ -f $env_file ]] || { echo "Run scripts/ios.sh setup first."; exit 1; }
  # shellcheck disable=SC1090
  source "$env_file"
  # Identifiers are in eas.json. Only the token and the key file are secret.
  eval "$(node -p '
    const i = require("./eas.json").submit.production.ios;
    `export EXPO_ASC_KEY_ID=${i.ascApiKeyId} EXPO_ASC_ISSUER_ID=${i.ascApiKeyIssuerId} EXPO_APPLE_TEAM_ID=${i.appleTeamId}`')"
  export EXPO_ASC_API_KEY_PATH="$key_file" EXPO_APPLE_TEAM_TYPE=COMPANY_OR_ORGANIZATION
  npm run typecheck && npm test
  grep -q '"projectId"' app.json || eas init
  eas build --platform ios --profile production --auto-submit "$@"
}

case "${1:-}" in
  setup) setup ;;
  release) shift; release "$@" ;;
  *) sed -n '2,4p' "$0"; exit 1 ;;
esac
