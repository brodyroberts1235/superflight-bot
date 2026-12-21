"""Run by systemd every time the bot stops (ExecStopPost in superflight.service).
If it stopped because it crashed (not a normal restart/stop), posts a crash alert to the log webhook.
systemd restarts the bot by itself 10 seconds later."""
import json
import os
import urllib.request

from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))
result = os.environ.get("SERVICE_RESULT", "")
url = os.getenv("LOG_WEBHOOK_URL", "").strip()
if result and result != "success" and url:
    how = f"{os.environ.get('EXIT_CODE', '?')} {os.environ.get('EXIT_STATUS', '')}".strip()
    body = {"username": "Roster Log",
            "content": f"💥 **The roster bot crashed** ({result}: {how}). It restarts by itself in about 10 "
                       "seconds — if this keeps happening, check `journalctl -u superflight -n 80` on the server."}
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST",
                                 headers={"Content-Type": "application/json", "User-Agent": "superflight-bot"})
    try:
        urllib.request.urlopen(req, timeout=10)
    except Exception as e:
        print("crash alert failed:", e)
