#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.volta/bin"
if ! command -v node > /dev/null || ! command -v npm > /dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)'; then
  echo 'Install Node.js 20 or later with npm, then reopen this launcher.'
  exit 1
fi
if ! test -f node_modules/@epicgames-ps/lib-pixelstreamingsignalling-ue5.8/package.json ||
   ! test -e node_modules/.package-lock.json ||
   test package-lock.json -nt node_modules/.package-lock.json; then
  npm ci --omit=dev --ignore-scripts --no-audit --no-fund
fi
if (( $# == 0 )); then
  export APOGEE_QUICK_START=1
fi
exec node bridge.mjs "$@"
