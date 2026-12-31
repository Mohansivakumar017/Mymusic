#!/usr/bin/env bash
set -euo pipefail
dest=app/src/main/assets
mkdir -p "$dest/fonts"
archive=expo-google-fonts-inter-0.4.3.tgz
test -f "$archive" || npm pack --silent --ignore-scripts @expo-google-fonts/inter@0.4.3
echo "ce7557da2ece87820d79ca4dc58d6f34765d00292361c303e8311acd3eba8884  $archive" | sha256sum -c -
tar xOf "$archive" package/LICENSE_FONT > "$dest/Inter-LICENSE.txt"
for style in 400Regular 600SemiBold 700Bold; do
 tar xOf "$archive" "package/$style/Inter_$style.ttf" > "$dest/fonts/Inter$style.ttf"
done
