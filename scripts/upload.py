#!/usr/bin/env python3
"""Upload a rendered Short straight to YouTube. No Zapier, no relay, no Mac.

    python3 scripts/upload.py <video.mp4> <meta.json>

Reads YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN from the environment,
refreshes an access token, and does a resumable upload. Prints the video id on
stdout (and the full API response as JSON on stderr) so callers can capture it.

Network resilience: this Mac's uplink is slow (~15 KB/s observed), so an 8 MB
Short takes ~10 minutes and single TCP connections routinely die mid-PUT.
Every step is retried; when a PUT breaks we ask the resumable session how many
bytes it already stored (`Content-Range: bytes */size`, which answers 308 with
a Range header) and continue from that offset instead of restarting.

meta.json fields used: title, description, tags, category_id, privacy.
"""
import http.client
import json
import mimetypes
import os
import socket
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

TOKEN_URL = "https://oauth2.googleapis.com/token"
UPLOAD_URL = ("https://www.googleapis.com/upload/youtube/v3/videos"
              "?uploadType=resumable&part=snippet,status")


def log(msg):
    print(f"[upload {time.strftime('%H:%M:%S')}] {msg}", file=sys.stderr, flush=True)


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
    for attempt in range(4):
        req = urllib.request.Request(TOKEN_URL, data=data,
                                     headers={"Content-Type": "application/x-www-form-urlencoded"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)["access_token"]
        except urllib.error.HTTPError as e:
            raise SystemExit(f"token refresh failed: HTTP {e.code} {e.read().decode()}")
        except (urllib.error.URLError, socket.timeout, TimeoutError, ConnectionError) as e:
            if attempt == 3:
                raise SystemExit(f"token refresh failed: {e}")
            time.sleep(2 + 2 * attempt)


NET_ERRORS = (urllib.error.URLError, socket.timeout, TimeoutError, ConnectionError,
              http.client.HTTPException, OSError)


def session_init(body, token, size, ctype):
    data = json.dumps(body).encode()
    last = None
    for attempt in range(6):
        req = urllib.request.Request(UPLOAD_URL, data=data, headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json; charset=UTF-8",
            "X-Upload-Content-Length": str(size),
            "X-Upload-Content-Type": ctype,
        })
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.headers["Location"]
        except urllib.error.HTTPError as e:
            # 4xx (uploadLimitExceeded, quota) is final - do not retry that.
            raise SystemExit(f"session init failed: HTTP {e.code} {e.read().decode()}")
        except NET_ERRORS as e:
            last = e
            log(f"session init network error ({e}); retry {attempt + 1}/6")
            time.sleep(min(30, 4 * (attempt + 1)))
    raise SystemExit(f"session init failed: {last}")


def query_offset(session, size, ctype):
    """Ask the resumable session what it has. Returns (offset, result_or_None)."""
    for attempt in range(5):
        req = urllib.request.Request(session, data=b"", method="PUT", headers={
            "Content-Length": "0",
            "Content-Range": f"bytes */{size}",
            "Content-Type": ctype,
        })
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                payload = r.read()
                if r.status in (200, 201) and payload:
                    return size, json.loads(payload)
                return size, None
        except urllib.error.HTTPError as e:
            if e.code == 308:
                rng = e.headers.get("Range") or ""
                # Range: bytes=0-<last stored byte>
                if rng.startswith("bytes=") and "-" in rng:
                    try:
                        return int(rng.split("-")[1]) + 1, None
                    except ValueError:
                        pass
                return 0, None
            if e.code in (500, 502, 503, 504) and attempt < 4:
                time.sleep(3 + 3 * attempt)
                continue
            raise SystemExit(f"status query failed: HTTP {e.code} {e.read().decode()}")
        except NET_ERRORS as e:
            log(f"status query network error ({e}); retry {attempt + 1}/5")
            time.sleep(3 + 3 * attempt)
    return None, None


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
    token = access_token()
    session = session_init(body, token, size, ctype)
    log(f"session open for {size} bytes: {video}")

    chunk = 4 * 1024 * 1024
    offset = 0
    result = None
    stalls = 0
    started = time.time()
    with open(video, "rb") as fh:
        while offset < size:
            fh.seek(offset)
            buf = fh.read(chunk)
            end = offset + len(buf) - 1
            put = urllib.request.Request(session, data=buf, method="PUT", headers={
                "Content-Length": str(len(buf)),
                "Content-Range": f"bytes {offset}-{end}/{size}",
                "Content-Type": ctype,
            })
            try:
                with urllib.request.urlopen(put, timeout=900) as r:
                    payload = r.read()
                    if r.status in (200, 201) and payload:
                        result = json.loads(payload)
                    offset = end + 1
                    stalls = 0
                    log(f"sent {offset}/{size} bytes ({time.time() - started:.0f}s)")
            except urllib.error.HTTPError as e:
                if e.code == 308:
                    offset = end + 1
                    stalls = 0
                    log(f"sent {offset}/{size} bytes ({time.time() - started:.0f}s)")
                    continue
                if e.code in (500, 502, 503, 504):
                    log(f"PUT HTTP {e.code} at {offset}; asking session where it is")
                else:
                    raise SystemExit(f"chunk failed at {offset}: HTTP {e.code} {e.read().decode()}")
            except NET_ERRORS as e:
                log(f"PUT broke at {offset} ({e}); asking session where it is")
            # A break or 5xx: find the server's committed offset and resume there.
            stalls += 1
            if stalls > 12:
                raise SystemExit(f"giving up after {stalls} broken transfers at {offset}")
            time.sleep(min(20, 2 * stalls))
            known, done = query_offset(session, size, ctype)
            if done:
                result = done
                offset = size
                break
            if known is None:
                continue
            if known != offset:
                log(f"server has {known}/{size}; resuming from there")
            offset = known
    if not result:
        # Everything is stored; the final PUT's response body may have been lost.
        _, result = query_offset(session, size, ctype)
    if not result:
        raise SystemExit("upload finished without a response body")
    print(result["id"])
    print(json.dumps({"ok": True, "id": result["id"],
                      "url": f"https://www.youtube.com/watch?v={result['id']}"}), file=sys.stderr)
    print(json.dumps({"ok": True, "id": result["id"],
                      "url": f"https://www.youtube.com/watch?v={result['id']}"}))


if __name__ == "__main__":
    main()
