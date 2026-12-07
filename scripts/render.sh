#!/usr/bin/env bash
# Render one video from videos/<slug>/ on a clean Linux or macOS machine.
#   ./scripts/render.sh <slug> [seconds]
# seconds = render only the first N seconds (smoke test). Omit for the full video.
set -euo pipefail
SLUG="${1:?usage: render.sh <slug> [seconds]}"
SECS="${2:-}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
W="$ROOT/work/$SLUG"

rm -rf "$W"; mkdir -p "$W"
cp -R "$ROOT/engine/." "$W"/
cp "$ROOT/videos/$SLUG/script.json" "$W/script.json"
cp "$ROOT/videos/$SLUG/shots.js" "$W/src/shots.js"
cd "$W"

PY="${PY:-python3}"
echo "· narration"; "$PY" "$ROOT/pipeline/voice.py" .
echo "· word timings"; "$PY" "$ROOT/pipeline/words.py" .
echo "· check"; node tools/capture.mjs check | tail -3
echo "· cues"; node tools/capture.mjs cues | tail -1
echo "· mix"; "$PY" tools/mix.py . | tail -1

export SOFTWARE_GL=1
export QS='&res=0.75&aa=0&shadow=1024'
export FPS=24
if [ -n "$SECS" ]; then
  echo "· render first ${SECS}s"; node tools/capture.mjs video "renders/$SLUG-test.mp4" 0 "$SECS"
else
  echo "· render full"; node tools/capture.mjs video "renders/$SLUG.mp4"
fi
ls -lh renders/
