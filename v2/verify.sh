#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
npm ci --no-audit --no-fund
npx --no-install tsc --noEmit
node smoke.cjs
mkdir -p app/src/main/assets
bash bundle.sh
bash ../gradlew -p "$PWD" :app:testReleaseUnitTest :app:assembleRelease -x lintVitalRelease
