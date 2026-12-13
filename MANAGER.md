# MindBursting — manager's plan

Channel: `UCaeSOBrvBV4k9Y3VNHmBQhQ`
Written 2026-12-14 from live YouTube Analytics, not estimates.

## 1. Where the channel actually stands

| metric | value | window |
|---|---|---|
| videos published | 97 | all time |
| lifetime views | 47,440 | all time |
| subscribers | **47** | now |
| views | 42,578 | last 28 days |
| watch time | 13,317 min ≈ **222 h** | last 28 days |
| subs gained / lost | +50 / −11 (net +39) | last 28 days |
| likes / comments / shares | 905 / 15 / 4 | last 28 days |
| sub conversion | **0.117 %** (50 per 42,578 views) | last 28 days |

Views per video cluster tightly around **1,300** with one outlier at 2,311.
That pattern means YouTube gives every short a similar test audience and none of
them earns the next push. This is a retention/packaging problem, not a volume
problem — publishing more of the same will not break it.

## 2. Monetisation: the real numbers

Two gates exist, and they are not close:

| programme | needs | our position |
|---|---|---|
| Fan funding tier | 500 subs + 3 public uploads/90d + 3,000 watch hours OR 3M Shorts views/90d | 47 subs (9 %), 222 h/mo, ~137k Shorts views/90d (4.6 %) |
| Full YPP (ads) | 1,000 subs + 4,000 watch hours/12mo OR 10M Shorts views/90d | 47 subs (4.7 %), ~2,900 h/yr, ~137k/90d (1.4 %) |

At today's pace the 3,000-hour gate lands in ~13 months, full YPP in ~18.
Shorts only counts toward the **views** gate, never the hours gate.

Ad revenue at current size: Shorts RPM in this market is roughly $0.05–0.15 per
1,000 views. 42.6k views/month ≈ **$2–6/month**. Even a 10× jump is $20–60.
So: treat AdSense as a year-two outcome, and treat the next 90 days as a
growth and watch-time project. Anyone promising faster ad money is guessing.

## 3. The finding that matters

Pulling the 28-day per-video report, the best performers are **not** the
"what happens if" body shorts. They are history/money stories:

| video | views | subs gained | avg view |
|---|---|---|---|
| Why Cowrie Shells Were Once Indian Money | 2,311 | 3 | 40 s |
| In 1914, They Mailed a 5-Year-Old for 53 Cents | 1,336 | 0 | 33 s |
| The Giant They Buried (1869) | 1,324 | 0 | 30 s |
| The Town That Used Playing Cards as Money | 1,319 | 0 | 24 s |
| The Coin Worth One Sixteenth of a Rupee | 1,287 | 2 | 39 s |
| The Day Money Almost Vanished | 1,273 | 2 | 44 s |
| The Army Lost A War To Birds (1932) | 1,271 | 5 | 36 s |
| What Happens If You Never Sleep? (body) | 1,346 | 4 | 18 s |

History/money earns 24–44 s of attention against 18 s for body shorts, and it
recruits subscribers. It is also the only lane that generates **watch hours**,
which is the binding gate for both programmes. Body shorts are still fine, but
they are the variety act, not the engine.

## 4. Decisions

1. **Split the 6 daily slots 3 history shorts, 2 body shorts, 1 long-form.** History
   carries subs and hours; body keeps the "what happens if" identity and broad reach;
   the single long-form is the watch-hour engine. 6 uploads is also the hard API
   ceiling (9,600 of 10,000 quota units) — a 7th upload needs a second API project,
   which is a policy risk we are not taking.
2. **Packaging is now the top priority.** Several top videos carry hashtag
   stuffing in the *title* ("In 1914,They Mailed a 5-Year-Old for 53 Cents
   #storytime #history ..."). Titles are truncated in the Shorts player and it
   reads as spam. Hashtags belong in the description only. No new title gets a
   hashtag, and no title exceeds 60 characters.
3. **Conversion is broken: 0.117 %.** Fix with a spoken end line that names the
   payoff of subscribing, a pinned comment that asks a real question, and a
   fixed series name in titles so viewers recognise the format.
4. **No topic ships without a demand scan.** New gate, before writing:
   `python3 scripts/trends.py --geo IN` (see §5).
5. **Engagement floor:** 15 comments on 42.6k views is dead. Every upload gets a
   pinned question comment; reply to every comment within 24 h.

## 5. The pre-upload demand scan

`scripts/trends.py` runs before any batch is written. It reads all 144 known
titles (channel index + ledger + backlog) and can therefore never suggest a
remake, then queries two live sources:

- **YouTube autocomplete** — what people are actually typing into search,
  seeded across both lanes ("what happens if you…", "is it bad to…",
  "what did people use…", "how did money…", "the history of…").
- **Google Trends daily RSS** for the target geo, used as a bonus signal.

Output is ranked into `trends/<date>.json`, with songs, films, sport, webnovel
fiction and near-duplicates of published titles filtered out. Score rewards
intent match, multi-seed agreement and today's trending terms.

This run's clean output (2026-12-14, geo IN):

- what did people use before toilet paper
- what did people use before soap
- what did people use before shampoo
- why did people put bells on graves
- why did people look older back then
- why did people start wearing clothes
- how did money come about
- is it bad to wash your hair everyday
- what happens if you eat garlic everyday

Note the shape: the audience wants **"what did people use before X"** — a
history format with an obvious visual, cheap to animate, and it sits exactly in
the lane that already out-retains body shorts.

## 6. 90-day targets

| milestone | target | by |
|---|---|---|
| sub conversion | 0.117 % → 0.35 % | day 30 |
| subscribers | 47 → 300 | day 60 |
| subscribers | 300 → 550 (fan-funding gate) | day 90 |
| watch hours | 222 h/mo → 700 h/mo | day 90 |
| views/video median | 1,300 → 2,500 | day 60 |

Milestones are only meaningful if packaging changes. Volume alone moved nothing
in the last 97 uploads.

## 7. Weekly routine

- **Daily:** demand scan → pick 6 → build → QA → publish → pinned comment.
- **Monday:** pull the 7-day per-video report, name the top and bottom video,
  and write one sentence on why each won or lost.
- **Friday:** kill the worst-performing format of the week, double the best.
- **Monthly:** compare sub conversion and median views/video against §6.

## 8. Long-form lane (added 2026-12-14)

One 8–12 minute 16:9 video per day, lane B only, same sourcing rule as shorts: every
claim carries a real citation, and a fact we cannot source does not ship.

Why: a single 10-minute view is worth ~20 short views of watch time. 700 views on one
long video ≈ 117 hours — half of a month's current total from one upload. This is the
only realistic route to the 3,000-hour gate inside 90 days.

Daily mix is therefore **3 history shorts + 2 body shorts + 1 long-form = 6 uploads**
(9,600 quota units). First subject: the invention and spread of money, which ties into
the channel's best-performing shorts (cowrie money, playing-card money, the anna
coin) and to a live demand signal: "how did money come about".

## 9. Title cleanup log — 2026-12-14

15 of the worst titles were rewritten (hashtags moved out of titles, over-long titles
shortened, one ungrammatical title fixed). Descriptions and thumbnails untouched.
Every change is recorded in `title-fixes.jsonl`; `channel-index.json` was updated to
match so the duplicate gate reads the same titles YouTube shows.

45 titles still exceed the new rule. The remaining 30 wait for a second pass, because
several are weak after stripping ("Fairies") and need the video watched before
rewriting.

Two pairs are the *same story* published twice and should be resolved before more
work goes into either: the Eiffel Tower sale (O_5TBR-fWYI and CZ_-0BuFVSs) and the
Emu War (TfUp2wg63Bk and zqTd9TgwzRo). Also present: two stray uploads that are not
channel content at all, `87Rgp7U5mCg` ("Shorts", software-engineer tags) and
`2B0UU2t1uho` ("Bigdata"). Recommend unlisting all four — they feed the algorithm a
confused topical signal.
