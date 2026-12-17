#!/usr/bin/env python3
"""Upload a rendered Short straight to YouTube. No Zapier, no relay, no Mac.

    python3 scripts/upload.py <video.mp4> <meta.json>

Reads YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN from the environment,
refreshes an access token, and does a resumable upload. Prints the video id on
stdout (and the full API response as JSON on stderr) so callers can capture it.

meta.json fields used: title, description, tags, category_id, privacy.
"""
import json
import mimetypes
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

TOKEN_URL = "https://oauth2.googleapis.com/token"
UPLOAD_URL = ("https://www.googleapis.com/upload/youtube/v3/videos"
              "?uploadType=resumable&part=snippet,status")


def access_token():
    cid = os.environ.get("YT_CLIENT_ID", "").strip()
    csec = os.environ.get("YT_CLIENT_SECRET", "").strip()
    rt = os.environ.get("YT_REFRESH_TOKEN", "").strip()
    if not (cid and csec and rt):
        raise SystemExit("YT_CLIENT_ID / YT_CLIENT_SECRET / YT_REFRESH_TOKEN must be set")
    data = urllib.parse.urlencode({
        "client_id": cid, "client_secret": csec,
        "refresh_token": rt, "grant_type": "refresh_token",
    }).encode()
    req = urllib.request.Request(TOKEN_URL, data=data,
                                 headers={"Content-Type": "application/x-www-form-urlencoded"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)["access_token"]
    except urllib.error.HTTPError as e:
        raise SystemExit(f"token refresh failed: HTTP {e.code} {e.read().decode()}")


def main():
    if len(sys.argv) < 3:
        raise SystemExit("usage: upload.py <video.mp4> <meta.json>")
    video, meta_path = sys.argv[1], sys.argv[2]
    if not os.path.isfile(video):
        raise SystemExit(f"no such video: {video}")
    with open(meta_path) as f:
        meta = json.load(f)

    tags = meta.get("tags") or []
    if isinstance(tags, str):
        tags = [t.strip() for t in tags.split(",") if t.strip()]

    body = {
        "snippet": {
            "title": meta["title"][:100],
            "description": meta.get("description", "")[:4900],
            "tags": tags[:15],
            "categoryId": str(meta.get("category_id", "27")),
        },
        "status": {
            "privacyStatus": meta.get("privacy", "public"),
            "selfDeclaredMadeForKids": False,
            "embeddable": True,
        },
    }

    size = os.path.getsize(video)
    ctype = mimetypes.guess_type(video)[0] or "video/mp4"
    req = urllib.request.Request(
        UPLOAD_URL, data=json.dumps(body).encode(),
        headers={
            "Authorization": f"Bearer {access_token()}",
            "Content-Type": "application/json; charset=UTF-8",
            "X-Upload-Content-Length": str(size),
            "X-Upload-Content-Type": ctype,
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            session = r.headers["Location"]
    except urllib.error.HTTPError as e:
        raise SystemExit(f"session init failed: HTTP {e.code} {e.read().decode()}")

    # resumable PUT, 8 MiB chunks, retry the odd 5xx
    chunk = 8 * 1024 * 1024
    offset = 0
    result = None
    with open(video, "rb") as fh:
        while offset < size:
            fh.seek(offset)
            buf = fh.read(chunk)
            end = offset + len(buf) - 1
            for attempt in range(5):
                put = urllib.request.Request(session, data=buf, method="PUT", headers={
                    "Content-Length": str(len(buf)),
                    "Content-Range": f"bytes {offset}-{end}/{size}",
                    "Content-Type": ctype,
                })
                try:
                    with urllib.request.urlopen(put, timeout=600) as r:
                        payload = r.read()
                        if r.status in (200, 201):
                            result = json.loads(payload)
                        offset = end + 1
                        break
                except urllib.error.HTTPError as e:
                    if e.code == 308:
                        # Resume Incomplete: this chunk was stored, more bytes are expected.
                        offset = end + 1
                        break
                    if e.code in (500, 502, 503, 504) and attempt < 4:
                        continue
                    raise SystemExit(f"chunk failed at {offset}: HTTP {e.code} {e.read().decode()}")
    if not result:
        raise SystemExit("upload finished without a response body")
    # line 1: the bare id (the workflow echoes it in the notice)
    # line 2: the relay's contract, so scripts/record.py can read the result
    print(result["id"])
    print(json.dumps({"ok": True, "id": result["id"],
                      "url": f"https://www.youtube.com/watch?v={result['id']}"}), file=sys.stderr)
    print(json.dumps({"ok": True, "id": result["id"],
                      "url": f"https://www.youtube.com/watch?v={result['id']}"}))


if __name__ == "__main__":
    main()
