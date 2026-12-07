# youtube-agent (cloud)

Renders the Deep Dive 3D shorts for the MindBursting channel, one per day, without the Mac.

- `engine/` — the Deep Dive 3D engine (three.js kit, capture tool, fonts)
- `videos/<slug>/` — one folder per video: `script.json`, `shots.js`, `meta.json`
- `pipeline/` — Kokoro narration + Whisper word timing
- `scripts/render.sh` — assembles a work dir and renders to `work/<slug>/renders/`

## Manual test

Actions → render → Run workflow → slug `001-swallowed-gum`, seconds `8`.

## Notes

- Rendering runs on SwiftShader (no GPU): ~2 s/frame at 24 fps, so a 36 s short takes ~15-25 min.
- Models (Kokoro 340 MB, Whisper 500 MB) are cached between runs.
- Private repos have 2,000 free Action-minutes/month. At ~25 min/video that is ~2.6 videos/day.
