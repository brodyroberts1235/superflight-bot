# SuperFlight Roster website

**https://336superflight.com** (also www. and superflight-roster.vercel.app; sign-in always runs on the main address)
· Vercel team **336superflight**, project **superflight-roster** · domain bought on Vercel (renews Nov 2027)

People sign in with Discord and can:
- see their spot
- skip today or tomorrow
- set their Status
- check in to an event with its code
- view today's and tomorrow's rosters

The website has **no roster logic of its own**. Every action is sent to the Roster Bot on its server
(`/web/...` on port 8787), which runs it through the same code as the Discord buttons. Same rules, same checks,
same log posts.

## How it fits together
- **Sign-in** (`app/api/auth/*`): Discord OAuth with the Roster Bot application, `identify` scope only. It sets a signed session cookie.
- **Bot calls** (`lib/bot.js`): every request is signed with `BOT_API_SECRET` (HMAC-SHA256 over time, method,
  path, Discord id and body). The bot checks the signature, accepts each one only once and only within 5 minutes,
  and then looks the person up as a real member of the server, roles included.
- **Pages**:
  - `app/page.jsx` + `app/actions.jsx`: My SuperFlight
  - `app/rosters/page.jsx`: roster pictures

## Settings (Vercel → Project → Environment Variables, Production)
| Name | What |
|---|---|
| `DISCORD_CLIENT_ID` | Roster Bot application id |
| `DISCORD_CLIENT_SECRET` | Discord Developer Portal → Roster Bot → OAuth2 → Client Secret |
| `SESSION_SECRET` | random, signs the sign-in cookie |
| `BOT_API_SECRET` | random, **same value** as `WEB_API_SECRET` in the bot's `.env` |
| `BOT_API_URL` | the bot server's address, e.g. `https://bot.your-domain.com` (Caddy in front of port 8787) |

In the Discord Developer Portal (OAuth2 → Redirects), every address the site runs on needs
`https://<address>/api/auth/callback`.

## Deploy
`vercel deploy --prod` from this folder.
