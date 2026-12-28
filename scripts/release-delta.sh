#!/usr/bin/env bash
# Add a delta only when the previous stable ARM64 build is available and smaller to patch.
set -euo pipefail
dir="$1"
previous=$(gh release view --repo "$GITHUB_REPOSITORY" --json tagName --jq .tagName) || exit 0
[[ "$previous" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || exit 0
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
gh release download "$previous" --repo "$GITHUB_REPOSITORY" --pattern HELIX-arm64.apk --dir "$temp" || exit 0
python3 scripts/apk_delta.py "$temp/HELIX-arm64.apk" "$dir/HELIX-arm64.apk" "$temp/changes"
if [[ $(stat -c%s "$temp/changes") -lt $(stat -c%s "$dir/HELIX-arm64.apk") ]]; then
  name="HELIX-from-${previous#v}.delta"
  mv "$temp/changes" "$dir/$name"
  (cd "$dir" && sha256sum "$name" >> SHA256SUMS.txt)
fi
