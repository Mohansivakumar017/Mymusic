#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p app/src/main/assets
bash fonts.sh
npm run bundle
bundle=app/src/main/assets/index.android.bundle
compiler=node_modules/react-native/sdks/hermesc/linux64-bin/hermesc
if [[ "$(uname -s)" == Linux && "$(uname -m)" == x86_64 && -x "$compiler" ]]; then
  "$compiler" -O -w -emit-binary -out "$bundle.tmp" "$bundle"
  mv "$bundle.tmp" "$bundle"
fi
