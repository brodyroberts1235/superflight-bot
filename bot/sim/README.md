# Roster logic simulator

Runs the bot's real roster code against the live sheet with **every write blocked** (harness.py), then checks the
result with the bot's own `roster_errors` plus stricter checks.

Run from `bot/` (it needs `.env` and `service_account.json` there). For accurate results first copy the server's
state files: `scp root@<server>:/root/superflight-bot/*.json .` (git ignores them).

- `python -X utf8 sim/run.py` - auto-assign with 0-40 people out (random seeds)
- `python -X utf8 sim/skipsim.py` - the real `/skip` path, 1-4 call-outs per scenario
- `python -X utf8 sim/healsim2.py` - break rosters on purpose, check self-repair fixes them
- `sim/dig.py` - details for one failing scenario
