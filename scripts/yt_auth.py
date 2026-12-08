#!/usr/bin/env python3
"""One-time YouTube OAuth: device flow -> refresh token.

Run this once on your own machine:

    YT_CLIENT_ID=... YT_CLIENT_SECRET=... python3 scripts/yt_auth.py

It prints a URL and a short code. Open the URL, sign in with the channel's
Google account, type the code, approve. The script then prints
YT_REFRESH_TOKEN=... which goes into the repo's Actions secrets.

Needs an OAuth client of type "TVs and Limited Input devices" (or a Desktop
client, which also works with the device endpoint) from
https://console.cloud.google.com/apis/credentials with the YouTube Data API v3
enabled.
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request

DEVICE = "https://oauth2.googleapis.com/device/code"
TOKEN = "https://oauth2.googleapis.com/token"
SCOPE = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube"


def post(url, fields):
    data = urllib.parse.urlencode(fields).encode()
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/x-www-form-urlencoded"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        print(f"HTTP {e.code}: {body}", file=sys.stderr)
        raise SystemExit(1)


def main():
    cid = os.environ.get("YT_CLIENT_ID", "").strip()
    csec = os.environ.get("YT_CLIENT_SECRET", "").strip()
    if not cid or not csec:
        raise SystemExit("set YT_CLIENT_ID and YT_CLIENT_SECRET first")

    d = post(DEVICE, {"client_id": cid, "scope": SCOPE})
    print(f"\n1. Open:  {d['verification_url']}")
    print(f"2. Code:  {d['user_code']}\n")
    interval = int(d.get("interval", 5))

    deadline = time.time() + int(d.get("expires_in", 1800))
    while time.time() < deadline:
        time.sleep(interval)
        r = post(TOKEN, {
            "client_id": cid, "client_secret": csec,
            "device_code": d["device_code"],
            "grant_type": "urn:ietf:params:oauth:grant-type:device_code",
        })
        err = r.get("error")
        if err == "authorization_pending":
            continue
        if err == "slow_down":
            interval += 5
            continue
        if err:
            raise SystemExit(f"auth failed: {err} {r.get('error_description','')}")
        print("Approved.\n")
        print("Add these to the repo (Settings -> Secrets and variables -> Actions):\n")
        print(f"YT_CLIENT_ID={cid}")
        print(f"YT_CLIENT_SECRET={csec}")
        print(f"YT_REFRESH_TOKEN={r['refresh_token']}")
        return


if __name__ == "__main__":
    main()
