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
  local token key_id issuer team app_id line key=""
  read -rsp "Expo access token (hidden while you paste): " token; echo
  read -rp "Apple Team ID (10 characters): " team
  read -rp "Apple API Key ID (10 characters): " key_id
  read -rp "Apple API Issuer ID (long, with dashes): " issuer
  read -rp "App's Apple ID (only digits): " app_id
  [[ -n $token ]] || { echo "The Expo token is empty."; exit 1; }
  [[ $team =~ ^[A-Z0-9]{10}$ ]] || { echo "Team ID should be 10 capital letters and digits."; exit 1; }
  [[ $key_id =~ ^[A-Z0-9]{8,14}$ ]] || { echo "Key ID should be about 10 capital letters and digits."; exit 1; }
  [[ $issuer =~ ^[0-9a-fA-F-]{36}$ ]] || { echo "Issuer ID should be 36 characters with dashes."; exit 1; }
  [[ $app_id =~ ^[0-9]+$ ]] || { echo "The app's Apple ID should be only digits."; exit 1; }
  echo "Open the AuthKey .p8 file in a text editor, copy everything, paste it here and press Enter:"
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
    printf 'export EXPO_ASC_API_KEY_PATH=%q\n' "$key_file"
    printf 'export EXPO_ASC_KEY_ID=%q\n' "$key_id"
    printf 'export EXPO_ASC_ISSUER_ID=%q\n' "$issuer"
    printf 'export EXPO_APPLE_TEAM_ID=%q\n' "$team"
    printf 'export EXPO_APPLE_TEAM_TYPE=COMPANY_OR_ORGANIZATION\n'
    printf 'export ARIAE_ASC_APP_ID=%q\n' "$app_id"
  } > "$env_file"
  chmod 600 "$env_file" "$key_file"
  echo "Saved. Tell Claude Code: keys are in place."
}

release() {
  [[ -f $env_file ]] || { echo "Run scripts/ios.sh setup first."; exit 1; }
  # shellcheck disable=SC1090
  source "$env_file"
  npm run typecheck && npm test
  grep -q '"projectId"' app.json || eas init
  # Identifiers only. The key itself stays outside the repository.
  node -e '
    const fs = require("fs"), e = process.env, j = JSON.parse(fs.readFileSync("eas.json"));
    j.submit.production.ios = { ascAppId: e.ARIAE_ASC_APP_ID, appleTeamId: e.EXPO_APPLE_TEAM_ID,
      ascApiKeyPath: "../.config/ariae/AuthKey.p8", ascApiKeyId: e.EXPO_ASC_KEY_ID, ascApiKeyIssuerId: e.EXPO_ASC_ISSUER_ID };
    fs.writeFileSync("eas.json", JSON.stringify(j, null, 2) + "\n");'
  eas build --platform ios --profile production --auto-submit "$@"
}

case "${1:-}" in
  setup) setup ;;
  release) shift; release "$@" ;;
  *) sed -n '2,4p' "$0"; exit 1 ;;
esac
