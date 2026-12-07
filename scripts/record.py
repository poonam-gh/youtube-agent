#!/usr/bin/env python3
"""Record a published video: meta.json, the duplicate-gate index, and the ledger.

Reads the relay's reply from publish.out ({"ok":true,"id":"...","url":"..."}).
Exits 1 when there is nothing to record, so the workflow can skip the commit.

    python3 scripts/record.py <slug>
"""
import json
import os
import sys
import datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPLY = os.path.join(ROOT, "publish.out")
INDEX = os.path.join(ROOT, "channel-index.json")
LEDGER = os.path.join(ROOT, "published.jsonl")


def main() -> int:
    slug = sys.argv[1]
    if not os.path.isfile(REPLY):
        print("no publish.out", file=sys.stderr)
        return 1
    text = open(REPLY).read()
    start, stop = text.find("{"), text.rfind("}")
    if start < 0:
        print("publish.out has no json", file=sys.stderr)
        return 1
    reply = json.loads(text[start:stop + 1])
    if not reply.get("ok") or not reply.get("id"):
        print("publish failed: " + text[:300], file=sys.stderr)
        return 1

    vid = reply["id"]
    meta_path = os.path.join(ROOT, "videos", slug, "meta.json")
    meta = json.load(open(meta_path))
    meta["status"] = "published"
    meta["youtube_id"] = vid
    meta["published_at"] = datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")
    json.dump(meta, open(meta_path, "w"), indent=2)

    index = json.load(open(INDEX))
    if not any(v["id"] == vid for v in index["videos"]):
        index["videos"].append({"id": vid, "title": meta["title"]})
        index["count"] = len(index["videos"])
        json.dump(index, open(INDEX, "w"), indent=1)

    with open(LEDGER, "a") as f:
        f.write(json.dumps({
            "slug": slug, "id": vid, "title": meta["title"], "url": reply.get("url"),
            "published_at": meta["published_at"],
        }) + "\n")

    print(f"recorded {slug} -> {vid}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
