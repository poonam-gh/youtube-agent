/**
 * YouTube upload relay for the youtube-agent cloud pipeline.
 *
 * Why this exists: GitHub Actions can render a video but has no permission to post to your channel.
 * This little Google script runs in Google's cloud, under your own YouTube account, and accepts one
 * POST per day from the workflow. Free, no server, no OAuth project, no audit.
 *
 * ONE-TIME SETUP (about 5 minutes)
 * 1. script.google.com -> New project.
 * 2. Services (+) -> add "YouTube Data API v3".
 * 3. Paste this file. Change SECRET to a long random string.
 * 4. Run `setup` once, approve the permissions for the Google account that owns the channel.
 * 5. Deploy -> New deployment -> Web app -> Execute as: Me, Who has access: Anyone.
 * 6. Copy the /exec URL.
 * 7. In GitHub: Settings -> Secrets and variables -> Actions, add
 *      PUBLISH_URL   = that /exec URL
 *      PUBLISH_TOKEN = the same SECRET string
 *
 * Test: curl -X POST -H 'Content-Type: application/json' \
 *   -d '{"token":"...","url":"https://files.catbox.moe/xxxx.mp4","title":"test","description":"#shorts","privacy":"private"}' \
 *   <PUBLISH_URL>
 */

const SECRET = 'CHANGE_ME';

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.token !== SECRET) return json({ ok: false, error: 'bad token' });

    const resp = UrlFetchApp.fetch(body.url, { muteHttpExceptions: true, followRedirects: true });
    const blob = resp.getBlob();
    const type = blob.getContentType() || '';
    if (type.indexOf('video') < 0) return json({ ok: false, error: 'not a video: ' + type });

    const res = YouTube.Videos.insert(
      {
        snippet: {
          title: body.title,
          description: body.description,
          tags: body.tags || [],
          categoryId: body.category_id || '27',
          defaultLanguage: 'en'
        },
        status: {
          privacyStatus: body.privacy || 'public',
          selfDeclaredMadeForKids: false,
          embeddable: true,
          license: 'youtube'
        }
      },
      'snippet,status',
      blob
    );
    return json({ ok: true, id: res.id, url: 'https://youtu.be/' + res.id });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Run once from the editor to grant the YouTube scope. */
function setup() {
  const r = YouTube.Videos.list('snippet', { mine: true, maxResults: 1 });
  Logger.log('authorized. channel videos visible: ' + (r.items ? r.items.length : 0));
}
