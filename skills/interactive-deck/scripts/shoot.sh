#!/usr/bin/env bash
# Screenshot slides of a deck with headless Chrome, plus a contact sheet.
# Usage: shoot.sh <deck-dir> <out-dir> [slide-numbers...] [--overlay notes|fig|pdf] [--js CODE] [--tag NAME]
#   shoot.sh deck shots                       all slides -> shots/s-01.png ... + contact.png
#   shoot.sh deck shots 4 7                   only slides 4 and 7
#   shoot.sh deck shots --overlay notes       every slide with its notes drawer open
#   shoot.sh deck shots 4 --js 'document.querySelector("#example-sim [data-act=run]").click()' --tag run
#                                             slide 4 after running the JS, about 5 s of animation later
# Transitions are disabled so drawers and fades are captured in their final state. With --js,
# requestAnimationFrame is replaced by a 16 ms timer so animations advance under Chrome's virtual time.
# Chrome cannot render PDFs headless: check the PDF panel in a real browser.
set -euo pipefail
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
[[ $# -ge 2 ]] || { echo "usage: $0 <deck-dir> <out-dir> [slides...] [--overlay notes|fig|pdf] [--js CODE] [--tag NAME]" >&2; exit 2; }
command -v "$CHROME" >/dev/null || { echo "Chrome not found at $CHROME; set CHROME to its binary" >&2; exit 1; }
DECK="$(cd "$1" && pwd)"
mkdir -p "$2"; OUT="$(cd "$2" && pwd)"; shift 2
OVERLAY=""; JS=""; TAG=""; SLIDES=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --overlay) OVERLAY="$2"; shift 2 ;;
    --js) JS="$2"; shift 2 ;;
    --tag) TAG="$2"; shift 2 ;;
    *) SLIDES+=("$1"); shift ;;
  esac
done
SUFFIX="${TAG:-$OVERLAY}"
N=$(rg -c '<section class="slide[ "]' "$DECK/index.html" || true)
if [[ ${#SLIDES[@]} -eq 0 ]]; then
  [[ -n "$N" ]] || { echo "no <section class=\"slide ...\"> found in $DECK/index.html; pass slide numbers explicitly" >&2; exit 1; }
  SLIDES=($(seq 1 "$N"))
fi
HEAD_INJECT="<style>*{transition:none!important;animation:none!important}</style>"
BODY_INJECT=""
if [[ -n "$JS" ]]; then
  HEAD_INJECT+="<script>window.requestAnimationFrame=(f)=>setTimeout(()=>f(performance.now()),16);window.cancelAnimationFrame=clearTimeout;</script>"
  BODY_INJECT="<script>setTimeout(()=>{$JS},300)</script>"
fi
SHOT="$OUT/.shot.html"
LOG="$OUT/.chrome.log"
trap 'rm -f "$SHOT" "$LOG"' EXIT
# Prints the shot page's file:// URL, percent-encoded so paths with spaces or '#' work.
SHOT_URL=$(python3 - "$DECK" "$SHOT" "$HEAD_INJECT" "$BODY_INJECT" <<'PY'
import sys
from pathlib import Path
deck, dst, head, body = sys.argv[1:]
base = f'<base href="{Path(deck).as_uri()}/">'
html = (Path(deck) / "index.html").read_text(encoding="utf-8")
html = html.replace("<head>", "<head>" + base + head, 1).replace("</body>", body + "</body>", 1)
Path(dst).write_text(html, encoding="utf-8")
print(Path(dst).as_uri())
PY
)
FILES=()
for i in "${SLIDES[@]}"; do
  f="$OUT/s-$(printf %02d "$i")${SUFFIX:+-$SUFFIX}.png"
  rm -f "$f"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --window-size=1600,900 \
    --virtual-time-budget=6000 --allow-file-access-from-files \
    --screenshot="$f" "$SHOT_URL#$i${OVERLAY:+/$OVERLAY}" 2>"$LOG" || true
  [[ -s "$f" ]] || { echo "screenshot failed for slide $i ($f); Chrome said:" >&2; tail -n 20 "$LOG" >&2; exit 1; }
  FILES+=("$f")
done
if command -v magick >/dev/null && [[ ${#FILES[@]} -gt 1 ]]; then
  magick montage "${FILES[@]}" -tile 3x -geometry 800x450+4+4 "$OUT/contact${SUFFIX:+-$SUFFIX}.png"
fi
echo "${N:+$N slides in deck; }wrote ${#FILES[@]} screenshots to $OUT"
