# 5 videos a day, unattended — one-time setup

The pipeline is built. Five cron slots run every day (08:00, 12:00, 16:00,
20:00, 00:00 IST), each one picks the next topic, renders it, and uploads it.
The only thing missing is a YouTube credential that works without your Mac.

## 1. Create the OAuth client (5 minutes, once)

1. Open https://console.cloud.google.com/ and pick (or create) a project.
2. **APIs & Services → Library** → search **YouTube Data API v3** → **Enable**.
3. **APIs & Services → OAuth consent screen**:
   - User type: **External**
   - Fill the app name (anything, e.g. `MindBursting pipeline`) and your email.
   - **Audience → Test users → Add users** → add the channel's Google account.
   - Leave it in *Testing*. (A refresh token from a Testing app expires after
     7 days. To keep it forever, click **Publish app** — it stays "unverified",
     which is fine for your own account.)
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **TVs and Limited Input devices**
   - Copy the **Client ID** and **Client secret**.

## 2. Turn them into a refresh token (2 minutes, once)

```bash
cd ~/youtube-agent-cloud
YT_CLIENT_ID='....apps.googleusercontent.com' \
YT_CLIENT_SECRET='....' \
python3 scripts/yt_auth.py
```

It prints a URL and a code. Open the URL, sign in as the channel's account,
type the code, approve. The script prints three values.

## 3. Put them in the repo

```bash
gh secret set YT_CLIENT_ID     -R poonam-gh/youtube-agent
gh secret set YT_CLIENT_SECRET -R poonam-gh/youtube-agent
gh secret set YT_REFRESH_TOKEN -R poonam-gh/youtube-agent
```

(Each command prompts for the value; paste and press enter.)

## 4. Verify

Actions → **daily** → **Run workflow**. Watch the *Publish* step: it should
print a video id and `uploaded ... via the YouTube API`. From then on the five
slots publish on their own.

## Limits worth knowing

- **YouTube quota:** an upload costs 1,600 of the default 10,000 units/day, so
  **6 uploads/day is the hard ceiling**. Five leaves one retry.
- **Ramp:** a channel that jumps from 1 to 5 uploads a day can be flagged as
  spam. If you want to be safe, start at 2 and add a slot every few days.
- **Topic supply:** `topics.json` is the queue. `scripts/build_video.py --fill 8`
  keeps eight ready. When the queue runs dry the workflow logs
  `queue is empty` and publishes nothing — it never repeats a topic.
- **Duplicate gate:** every render is checked against `channel-index.json`
  (85 videos and growing). A blocked topic is skipped, never forced.
