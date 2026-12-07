#!/usr/bin/env bash
# Render one video from videos/<slug>/.
#   ./scripts/render.sh <slug> [seconds] [shards]
#   seconds = only the first N seconds (smoke test). empty = full video.
#   shards  = parallel Chrome/SwiftShader processes (default 4). Segments are concatenated losslessly.
set -euo pipefail
SLUG="${1:?usage: render.sh <slug> [seconds] [shards]}"
SECS="${2:-}"
SHARDS="${3:-${SHARDS:-4}}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
W="$ROOT/work/$SLUG"

rm -rf "$W"; mkdir -p "$W"
cp -R "$ROOT/engine/." "$W"/
cp "$ROOT/videos/$SLUG/script.json" "$W/script.json"
cp "$ROOT/videos/$SLUG/shots.js" "$W/src/shots.js"
cd "$W"
mkdir -p renders review data

PY="${PY:-python3}"

TITLE=$("$PY" -c "import json,sys;print(json.load(open('$ROOT/videos/$SLUG/meta.json'))['title'])")
if [ "${ALLOW_DUPLICATE:-0}" = "1" ]; then
  echo "· duplicate gate SKIPPED (ALLOW_DUPLICATE=1)"
elif ! "$PY" "$ROOT/scripts/dupe.py" check "$TITLE" --index "$ROOT/channel-index.json"; then
  echo "refusing to render: this topic is already on the channel" >&2
  exit 3
fi

echo "· narration"; "$PY" "$ROOT/pipeline/voice.py" .
echo "· word timings"; "$PY" "$ROOT/pipeline/words.py" .
echo "· check"; CHECK_STEP="${CHECK_STEP:-2}" node tools/capture.mjs check | tail -3
echo "· cues"; node tools/capture.mjs cues | tail -1
echo "· mix"; "$PY" tools/mix.py . | tail -1

DUR=$("$PY" -c "import json;print(json.load(open('data/lines.json'))['duration'])")
END="${SECS:-$DUR}"
OUT="${SLUG}${SECS:+-test}"

export SOFTWARE_GL=1
export QS="${QS:-&res=0.7&aa=0&shadow=1024}"
export FPS="${FPS:-24}"

"$PY" - "$SHARDS" "$END" > segs.txt <<'PY'
import sys
n, end = int(sys.argv[1]), float(sys.argv[2])
step = end / n
for i in range(n):
    print(i, round(i * step, 3), round(min(end, (i + 1) * step), 3))
PY

echo "· render ${END}s in ${SHARDS} shards"
while read -r i a b; do
  ( node tools/capture.mjs video "renders/seg_${i}.mp4" "$a" "$b" > "renders/seg_${i}.log" 2>&1 ) &
done < segs.txt
wait
for i in $(cut -d' ' -f1 segs.txt); do
  [ -s "renders/seg_${i}.mp4" ] || { echo "shard $i produced nothing" >&2; cat "renders/seg_${i}.log" >&2; exit 1; }
done

: > renders/list.txt
for i in $(cut -d' ' -f1 segs.txt); do echo "file 'seg_${i}.mp4'" >> renders/list.txt; done
ffmpeg -v error -y -f concat -safe 0 -i renders/list.txt -c copy "renders/${OUT}.mp4"
rm -f renders/seg_*.mp4 renders/seg_*.log renders/list.txt
ls -lh "renders/${OUT}.mp4"
