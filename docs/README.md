# Burst — the phone app

A single-page web app that drives the GitHub Actions pipeline from a phone, so nothing needs the Mac
to be awake.

**Open:** https://poonam-gh.github.io/youtube-agent/

On iPhone: Safari → Share → **Add to Home Screen**. It then runs full screen like a native app.

## What it does

- **Today** — how many of the day's 6 uploads are done, read from `published.jsonl`.
- **Status** — the latest `daily.yml` run, live from the GitHub Actions API.
- **Publish one / Publish three / Render only** — dispatches the workflow (`workflow_dispatch`).
  Render-only skips the upload and keeps the MP4 as a build artifact.
- **Today's videos / Recent runs** — tap through to YouTube or the run log.

## Setup (once, 90 seconds)

1. Open https://github.com/settings/personal-access-tokens/new
2. Repository access → **Only select repositories** → `poonam-gh/youtube-agent`.
3. Permissions → **Actions: Read and write**, **Contents: Read**.
4. Generate, copy, paste into the app's setup card, Save.

The token lives in that browser's local storage only; every request goes to `api.github.com`.
It can start runs on this one repo and read its files — nothing else on the account.

## Why this exists

The native SwiftUI build in `~/burst-ios` compiles and runs in the simulator, but installing it on a
physical iPhone needs a code-signing identity (an Apple ID enrolled in Xcode) that this Mac does not
have. The web app needs neither Xcode nor a signature.

## The one thing it cannot fix

Pressing a button dispatches the workflow. The workflow can only *upload* if the repo holds a
publishing credential (`YT_CLIENT_ID` + `YT_CLIENT_SECRET` + `YT_REFRESH_TOKEN`, or `PUBLISH_URL`).
Without it `daily.yml` exits at its guard step — a run is created, then fails in seconds. That guard
is the reason uploads have only ever happened from an interactive session. See `SETUP-5X.md`.
