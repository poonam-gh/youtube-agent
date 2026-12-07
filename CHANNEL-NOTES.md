# What the channel has already published

83 videos as of 2026-12-07. This file is the human-readable companion to
`channel-index.json` (the machine copy the duplicate gate reads).

## The duplicate gate

`scripts/dupe.py` normalises a title (drops hashtags, years in brackets, series
suffixes, stopwords) and compares it to every indexed title. It refuses at
`score >= 0.6`, and `scripts/render.sh` refuses to render if it fails.

    python3 scripts/dupe.py check "What Happens If You Hold In a Sneeze?"
    python3 scripts/dupe.py clusters     # duplicate groups already on the channel
    python3 scripts/dupe.py list

Bypass only for re-rendering an existing video: `ALLOW_DUPLICATE=1`.

## Duplicates that were already on the channel

Five pairs, all from the earlier batch. The second upload of a topic got a
fraction of the first one's views:

| Topic | Kept | Views | Second upload | Views |
|---|---|---|---|---|
| Swallow gum | aXIiyY7Q7ps | 1337 | mOYzaN-qDM8 (2026-12-07, now private) | 663 |
| House fire | zr8oBha9A8U | 1200 | v3AX4TroUl4 | 5 |
| Rip current | 9QHUOe82wFo | 800 | 5ONL1Sze_m0 | 6 |
| Eiffel Tower | O_5TBR-fWYI | 63 | CZ_-0BuFVSs | 0 |
| Emu War | TfUp2wg63Bk | 1271 | zqTd9TgwzRo | 1113 |

Repeating a topic does not double your reach. Usually it burns a render.

## What actually gets views on this channel

Views per video, by cluster (all published Nov 2026 unless noted):

| Cluster | n | Views each | Verdict |
|---|---|---|---|
| Money / currency history | 6 | 903 - 2274 | best in channel |
| Weird history, true story | 12 | 400 - 1336 | strong |
| Survival / what-if | 8 | 5 - 1235 | strong, but duplicates are the low ones |
| Body what-if | 1 | 1337 | proven |
| Birbal folk tales | 10 | 20 - 705, median 57 | weak |
| GTA 6 clips | 6 | 27 - 188 | weak |
| **Space / cosmology** | **10** | **1 - 18** | **dead** |

Ten space shorts (black holes, dark matter, cosmic rays, comets) total **79
views**. One money short got **2274**. The Shorts feed is not picking up the
space set at all.

Practical consequence: the "deep dive body what-if" line is defensible (1337 on
the first try) but the channel's proven engine is weird history and money
history. If the body series underperforms across the next ten, move the same
3D style onto history instead of abandoning the format.

## Topic queue status

13 of 14 backlog topics are clear. Only #1 (swallow gum) was blocked.
