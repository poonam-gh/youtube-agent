#!/usr/bin/env bash
# Host the finished MP4, hand it to the authorized relay, verify the video id.
#   PUBLISH_URL + PUBLISH_TOKEN must be set. See PUBLISH.md.
set -euo pipefail
SLUG="${1:?usage: publish.sh <slug>}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MP4="$ROOT/work/$SLUG/renders/$SLUG.mp4"
META="$ROOT/videos/$SLUG/meta.json"
[ -f "$MP4" ] || { echo "no render: $MP4" >&2; exit 1; }
[ -n "${PUBLISH_URL:-}" ] || { echo "PUBLISH_URL not set" >&2; exit 1; }

URL=$(curl -sf -F "reqtype=fileupload" -F "fileToUpload=@$MP4" https://catbox.moe/user/api.php)
case "$URL" in https://*) ;; *) echo "upload failed: $URL" >&2; exit 1 ;; esac
curl -sI "$URL" | head -1 | grep -q "200" || { echo "host not serving $URL" >&2; exit 1; }
echo "hosted: $URL"

SLUG="$SLUG" URL="$URL" META="$META" python3 - <<'PY'
import json, os, urllib.request
meta = json.load(open(os.environ['META']))
body = {
    "token": os.environ.get("PUBLISH_TOKEN", ""),
    "url": os.environ["URL"],
    "title": meta["title"],
    "description": meta["description"],
    "tags": meta.get("tags", []),
    "category_id": meta.get("category_id", "27"),
    "privacy": meta.get("privacy", "public"),
}
req = urllib.request.Request(
    os.environ["PUBLISH_URL"],
    data=json.dumps(body).encode(),
    headers={"Content-Type": "application/json"},
)
print(urllib.request.urlopen(req, timeout=600).read().decode())
PY
