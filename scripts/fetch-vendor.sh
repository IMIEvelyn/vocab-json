#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../dist/upstream"
upstream=https://raw.githubusercontent.com/IMIEvelyn/imi-vocab-hub/cfcfbb28418049492b9f21d6987f65d41a9e2cbd
temp_dir=$(mktemp -d)
trap 'rm -rf "$temp_dir"' EXIT
fetch() {
  local url=$1 file=$2 checksum=$3
  curl --fail --silent --show-error --location --retry 2 --connect-timeout 15 --max-time 45 "$url" -o "$temp_dir/$file"
  printf '%s  %s\n' "$checksum" "$temp_dir/$file" | sha256sum --check --status
  mv "$temp_dir/$file" "$file"
}
fetch "$upstream/teacher-lexicon.js" teacher-lexicon.js f06b5d08a6b5d15f8910e58e35cb7f57979255ba0453eaac06a45bffc0e245fc
fetch "$upstream/vendor/pinyin-pro.js" pinyin-pro.js c0aec897ada82e5f0762bc394ea66ebb400e2c60df7e08cf0a803c5cf2a2c2c0
fetch https://cdn.jsdelivr.net/npm/opencc-js@1.4.2/dist/umd/full.js opencc.js 95b04abf136d9c28263773bb7d357eac80b7954d101efd23c4d09c737d3d379e
