#!/usr/bin/env python3
"""Sanity-check topics.json before it reaches a render.

    python3 scripts/validate_topics.py topics.json

Catches the mistakes that waste a 45-minute render: wrong beat count, a missing
hook or advice beat, an organ the template does not have, an empty source list,
a title that is too long for YouTube.
"""
import json
import re
import sys

KINDS = {"hook", "xray", "inside", "real", "warn", "ok", "advice"}
ORGANS = {"stomach", "heart", "lungs"}
ANCHORS = {"head", "throat", "chest", "heart", "lungs", "gut"}


def check(t):
    errs = []
    slug = t.get("slug", "?")
    title = t.get("title", "")
    beats = t.get("beats", [])

    if not re.match(r"^\d{3}-[a-z0-9-]+$", slug):
        errs.append(f"{slug}: slug must look like 015-topic-name")
    if len(title) > 100:
        errs.append(f"{slug}: title is {len(title)} chars (max 100)")
    if not 7 <= len(beats) <= 12:
        errs.append(f"{slug}: {len(beats)} beats (want 7-12)")
    if beats and beats[0].get("kind") != "hook":
        errs.append(f"{slug}: first beat must be 'hook'")
    if beats and beats[-1].get("kind") not in ("advice", "ok"):
        errs.append(f"{slug}: last beat must be 'advice'")
    if len(t.get("sources", [])) < 2:
        errs.append(f"{slug}: needs at least 2 sources")
    if not t.get("description"):
        errs.append(f"{slug}: empty description")
    if "#shorts" not in t.get("description", ""):
        errs.append(f"{slug}: description must contain #shorts")

    words = 0
    for i, b in enumerate(beats):
        k = b.get("kind", "real")
        if k not in KINDS:
            errs.append(f"{slug}[{i}]: unknown kind '{k}'")
        if k == "inside" and b.get("organ") not in ORGANS:
            errs.append(f"{slug}[{i}]: inside needs organ in {sorted(ORGANS)}")
        if k in ("xray", "warn") and b.get("anchor") not in ANCHORS:
            errs.append(f"{slug}[{i}]: {k} needs anchor in {sorted(ANCHORS)}")
        text = b.get("text", "").strip()
        if not text:
            errs.append(f"{slug}[{i}]: empty text")
        if len(text) > 110:
            errs.append(f"{slug}[{i}]: {len(text)} chars, too long for one cut")
        words += len(text.split())

    if not 70 <= words <= 115:
        errs.append(f"{slug}: {words} spoken words (want 70-115 for 30-50 s)")
    return errs


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "topics.json"
    topics = json.load(open(path))["topics"]
    seen, bad = set(), []
    for t in topics:
        if t.get("slug") in seen:
            bad.append(f"{t.get('slug')}: duplicate slug")
        seen.add(t.get("slug"))
        bad += check(t)
    for e in bad:
        print("✗", e)
    print(f"{len(topics)} topics, {len(bad)} problems")
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
