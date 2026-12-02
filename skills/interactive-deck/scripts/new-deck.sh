#!/usr/bin/env bash
# Copy the deck kit into a new, empty directory, then optionally lay a theme directory over it.
# Usage: new-deck.sh <target-dir> [--theme <theme-dir>]
# A theme directory mirrors the kit layout; its files replace or add to the kit's
# (typically css/theme.css, js/theme.js and assets/).
set -euo pipefail
usage() { echo "usage: $0 <target-dir> [--theme <theme-dir>]" >&2; exit 2; }
[[ $# -ge 1 ]] || usage
TARGET="$1"; shift
THEME=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --theme) [[ $# -ge 2 ]] || usage; THEME="$2"; shift 2 ;;
    *) usage ;;
  esac
done
KIT="$(cd "$(dirname "$0")/../kit" && pwd)"
if [[ -e "$TARGET" ]] && [[ -n "$(ls -A "$TARGET")" ]]; then
  echo "refusing: $TARGET exists and is not empty" >&2; exit 1
fi
[[ -z "$THEME" || -d "$THEME" ]] || { echo "theme directory not found: $THEME" >&2; exit 1; }
mkdir -p "$TARGET"
cp -R "$KIT"/. "$TARGET"/
[[ -z "$THEME" ]] || cp -R "$THEME"/. "$TARGET"/
echo "deck kit copied to $TARGET${THEME:+ with theme $THEME}"
echo "open:  $TARGET/index.html   (or serve the parent dir so ../resources/*.pdf loads: python3 -m http.server)"
echo "test:  node $TARGET/tests/test_model.js"
