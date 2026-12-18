#!/usr/bin/env python3
"""Duplicate gate for the channel.

Every render must pass through here first. It compares a proposed title against
every video already on the channel (channel-index.json) and exits non-zero if the
topic has been covered, so the pipeline moves to the next topic instead of
publishing a second version of a video that already exists.

    python3 scripts/dupe.py check "What Happens If You Hold In a Sneeze?"
    python3 scripts/dupe.py check "..." --json
    python3 scripts/dupe.py clusters          # duplicate groups already on the channel
    python3 scripts/dupe.py list              # the indexed titles

Exit codes: 0 clear, 1 duplicate, 2 bad input.
"""
import argparse
import json
import os
import re
import sys
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_INDEX = os.path.join(ROOT, "channel-index.json")

# Words that carry no topic information in this channel's titles.
STOP = set("""
a an the and or but if of to in on at for with from by as is are was were be been being
it its this that these those you your yours we our us they them their he she his her i my me
what happens happen when while how why who which do does did done can could would should will
after before into out up down over under again more most very just also so than then there here
shorts short video viral trending fyp story storytime animation education educational didyouknow
cartoon truestory true facts fact history viral survival steps series part
""".split())

# Series suffixes that describe the format, not the topic ("| Survival Steps").
SERIES = re.compile(r"\|\s*(survival steps|survival|storytime|deep dive)\s*$", re.I)


def normalise(title: str) -> set:
    t = title
    t = t.split("#")[0]                      # drop hashtag runs
    t = SERIES.sub(" ", t)
    t = re.sub(r"\([^)]*\)", " ", t)         # drop (1869), (Twice), (1954)
    t = unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode()
    t = t.lower()
    t = re.sub(r"[^a-z0-9 ]+", " ", t)
    return {w for w in t.split() if w not in STOP and len(w) > 2}


def same_topic(a: set, b: set) -> float:
    """Return a 0..1 score; >= 0.6 counts as the same topic."""
    if not a or not b:
        return 0.0
    inter = len(a & b)
    if not inter:
        return 0.0
    jaccard = inter / len(a | b)
    contained = inter == min(len(a), len(b)) and inter >= 2
    if contained:
        return max(jaccard, 0.75)
    return jaccard


# Core-topic keywords: sharing one of these means the same subject even when the
# wording differs ("Hold In Your Pee" vs "Don't Pee When You Need To").
TOPIC_GROUPS = [
    {"pee", "urine", "urinate", "urinating", "peeing"},
    {"gum"},
    {"sunscreen", "sunblock", "spf"},
    {"coffee", "caffeine", "espresso"},
    {"milk", "dairy"},
    {"chili", "chilli", "chili", "capsaicin", "pepper", "peppers"},
    {"microwave"},
    {"garlic"},
    {"banana", "bananas"},
    {"egg", "eggs"},
    {"onion", "onions"},
    {"energy", "drink", "drinks"},
    {"water"},
    {"shower"},
    {"hair", "shampoo"},
    {"teeth", "tooth", "toothpaste", "brush"},
    {"nail", "nails"},
    {"neck"},
    {"knuckle", "knuckles"},
    {"headphone", "headphones", "earphones", "earbuds"},
    {"phone", "smartphone"},
]
TOPIC_GROUP_THRESHOLD = 3  # ignore overly generic groups like water/energy


def topic_tokens(title: str) -> set:
    t = title.split("#")[0]
    t = unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode().lower()
    t = re.sub(r"[^a-z0-9 ]+", " ", t)
    return set(t.split())


def same_core_topic(a: str, b: str) -> bool:
    ta, tb = topic_tokens(a), topic_tokens(b)
    for g in TOPIC_GROUPS:
        if len(g) >= TOPIC_GROUP_THRESHOLD:
            continue
        if (ta & g) and (tb & g):
            return True
    return False


THRESHOLD = 0.6


def load_index(path: str) -> list:
    with open(path) as f:
        data = json.load(f)
    return data.get("videos", data if isinstance(data, list) else [])


def check(title: str, index: list) -> list:
    key = normalise(title)
    hits = []
    for v in index:
        score = same_topic(key, normalise(v["title"]))
        if score < THRESHOLD and same_core_topic(title, v["title"]):
            score = 0.85
        if score >= THRESHOLD:
            hits.append({**v, "score": round(score, 2)})
    return sorted(hits, key=lambda h: -h["score"])


def clusters(index: list) -> list:
    seen, groups = set(), []
    for i, a in enumerate(index):
        if a["id"] in seen:
            continue
        group = [a]
        for b in index[i + 1:]:
            if b["id"] in seen:
                continue
            if same_topic(normalise(a["title"]), normalise(b["title"])) >= THRESHOLD or same_core_topic(a["title"], b["title"]):
                group.append(b)
                seen.add(b["id"])
        if len(group) > 1:
            groups.append(group)
            seen.add(a["id"])
    return groups


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("command", choices=["check", "clusters", "list"])
    ap.add_argument("title", nargs="?")
    ap.add_argument("--index", default=DEFAULT_INDEX)
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()

    index = load_index(args.index)

    if args.command == "check":
        if not args.title:
            print("need a title", file=sys.stderr)
            return 2
        hits = check(args.title, index)
        if args.json:
            print(json.dumps({"title": args.title, "duplicate": bool(hits), "matches": hits}))
        elif hits:
            print(f"DUPLICATE: {args.title}")
            for h in hits:
                print(f"  already published {h['id']}  (score {h['score']})  {h['title']}")
        else:
            print(f"CLEAR: {args.title}")
        return 1 if hits else 0

    if args.command == "clusters":
        groups = clusters(index)
        if not groups:
            print("no duplicates on the channel")
        for g in groups:
            print("duplicate group:")
            for v in g:
                print(f"  {v['id']}  {v['title']}")
        return 0

    for v in index:
        print(f"{v['id']}\t{v['title']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
