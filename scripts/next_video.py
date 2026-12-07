#!/usr/bin/env python3
"""Pick the next video to render.

Walks videos/ in order, skips anything already published, anything that fails the
duplicate gate, and prints the slug of the first usable one. Exits 0 with a slug on
stdout, or 1 with nothing when the queue is empty (all done or all blocked).

    python3 scripts/next_video.py            # slug, or nothing
    python3 scripts/next_video.py --why      # one line per video explaining the verdict
"""
import argparse
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VIDEOS = os.path.join(ROOT, "videos")


def metas():
    for slug in sorted(os.listdir(VIDEOS)):
        meta_path = os.path.join(VIDEOS, slug, "meta.json")
        shots = os.path.join(VIDEOS, slug, "shots.js")
        script = os.path.join(VIDEOS, slug, "script.json")
        if not os.path.isfile(meta_path):
            continue
        with open(meta_path) as f:
            meta = json.load(f)
        meta["slug"] = slug
        meta["_ready"] = os.path.isfile(shots) and os.path.isfile(script)
        yield meta


def gate_ok(title: str) -> tuple:
    out = subprocess.run(
        [sys.executable, os.path.join(ROOT, "scripts", "dupe.py"), "check", title,
         "--index", os.path.join(ROOT, "channel-index.json"), "--json"],
        capture_output=True, text=True)
    try:
        data = json.loads(out.stdout)
    except Exception:
        return False, "gate error: " + (out.stderr or out.stdout)[:120]
    return not data["duplicate"], data["duplicate"] and data["matches"][0]["title"] or "clear"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--why", action="store_true")
    args = ap.parse_args()

    for m in metas():
        status = m.get("status", "queued")
        if status == "published" or m.get("youtube_id"):
            if args.why:
                print(f"{m['slug']}: already published ({m.get('youtube_id')})")
            continue
        if not m["_ready"]:
            if args.why:
                print(f"{m['slug']}: not written yet (needs shots.js + script.json)")
            continue
        ok, why = gate_ok(m["title"])
        if not ok:
            if args.why:
                print(f"{m['slug']}: duplicate of {why}")
            continue
        if args.why:
            print(f"{m['slug']}: READY - {m['title']}")
            continue
        print(m["slug"])
        return 0

    if args.why:
        print("queue empty")
    return 1


if __name__ == "__main__":
    sys.exit(main())
