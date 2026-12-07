# Publishing

The render job is self-contained. Publishing needs one authorized endpoint, because a GitHub runner
has no permission to post to your channel and no way to hold a Google session.

## Option A — Google Apps Script relay (free, recommended)

See `relay/apps-script.js`. Five minutes, once. Then set two repo secrets:

- `PUBLISH_URL` — the `/exec` web-app URL
- `PUBLISH_TOKEN` — the same secret string as in the script

## Option B — Zapier Catch Hook (needs a paid Zapier plan)

1. Create a Zap: trigger **Webhooks by Zapier → Catch Hook**; copy the hook URL.
2. Action **YouTube → Upload Video**, mapping:
   - Video: `1. url`  Title: `1. title`  Description: `1. description`
   - Tags: `1. tags`  Privacy: `1. privacy`  Category: `1. category_id`
3. Set `PUBLISH_URL` to the hook URL, set `PUBLISH_TOKEN` to any value (Zapier ignores it).

The workflow POSTs:

```json
{ "token": "...", "url": "https://files.catbox.moe/x.mp4", "title": "...",
  "description": "... #shorts", "tags": ["..."], "category_id": "27", "privacy": "public" }
```

## Why not the YouTube API directly?

A fresh Google Cloud project can call `videos.insert`, but until it passes Google's API audit every
upload is forced to **private**. That audit takes weeks and needs a privacy policy. The relay above
uses your own account's granted permission, so public uploads work immediately.
