# SuperFlight

Discord bots and a website that run SuperFlight's rosters, Drill team and AL team from one Google Sheet.

| Folder | What it is | Runs on |
| --- | --- | --- |
| [`bot/`](bot/) | Roster Bot, Drill Bot and AL Bot (one Python program, `bot.py`). Reads and writes the Google Sheet, posts rosters, runs the daily cycle, and answers the website. | A DigitalOcean server, as the `superflight.service` systemd service |
| [`website/`](website/) | The SuperFlight website (Next.js). Discord sign-in; every page asks the bot for its data. | Vercel |

## How they fit together

```
Google Sheet  <--reads/writes-->  bot/bot.py  <--signed requests (port 8787)--  website/  <--  people's browsers
      |                                ^
      +-- apps_script.gs pings the bot on every edit (/sheet-edit)
Discord  <-->  bot/bot.py (slash commands, buttons, posts)
```

The Google Sheet is the source of truth. The bot keeps a local copy, writes only cells it's allowed to,
and checks a cell hasn't changed before writing it. The website holds no roster logic: it signs each
request with a shared secret and the bot runs the same code as the Discord buttons.

## Start here

- **Bot:** [`bot/README.md`](bot/README.md) for setup and day-to-day use; [`bot/TECHNICAL.md`](bot/TECHNICAL.md) for how every part works.
- **Website:** [`website/README.md`](website/README.md).

## Secrets (not in this repository)

Ask the previous maintainer for these and keep them out of git:

- `bot/.env` (Discord bot tokens, webhooks, `SYNC_KEY`, `WEB_API_SECRET`) - template in `bot/.env.example`
- `bot/service_account.json` - the Google service-account key that edits the sheet
- The website's environment variables, set in the Vercel project (`vercel env pull` downloads them; names in `website/.env.example`)
- The bot's saved state: the `*.json` files next to `bot.py` on the server. Back these up; they're the bot's memory.

## Deploying

- **Bot:** copy `bot/bot.py` to `/root/superflight-bot/` on the server, then `systemctl restart superflight.service`. Back up the old `bot.py` first.
- **Website:** from `website/`, run `vercel --prod`.

## Handing it over

Give the next maintainer access to each of these (add them, then remove yourself once it works for them):

| What | Where | Why |
| --- | --- | --- |
| This repository | GitHub -> Settings -> Collaborators, or Transfer ownership | the code |
| The bot's server | DigitalOcean -> the droplet's team, plus an SSH key on the server | runs the bot; holds `.env`, `service_account.json` and the saved state (`*.json`, including `google_links.json`) |
| The website | Vercel team `336superflight` -> Members | hosting and the website's environment variables |
| Discord sign-in + bots | discord.com/developers -> each application -> Team | the bot tokens and the website's Discord sign-in |
| Google sign-in (optional) | console.cloud.google.com -> the project -> IAM -> add them as Owner | the website's Google client ID/secret |
| The Google Sheet | Share it with them as an editor | the rosters; the service account must stay shared on it too |

People's Google sign-in links live in the bot's `google_links.json` on the server, so they keep working through a hand-over.
If the Google project is lost, make a new OAuth client, put its ID/secret in Vercel and redeploy: links are by
Google account, not by client, so they still work.
