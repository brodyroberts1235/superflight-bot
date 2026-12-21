"""A fake sheet: load_all reads in-memory grids; safe_write applies to them (same locked-cell rule as the real one).
Discord sends are captured. Lets the real /skip code (unavailable_in) run end to end without touching anything."""
import copy, asyncio
import harness, bot
STATE = {}       # session -> grid
WS = {}          # session -> real worksheet object (read-only use)
SENT = []

def layout(sess):
    g = STATE[sess]
    lay = bot.Layout(sess, copy.deepcopy(g)); lay.attach_groups(bot.tab_format(sess, len(g)))
    return lay

def load_all():
    return {s: (WS[s], layout(s)) for s in STATE}

def safe_write(ws, lay, changes):
    for r, c, _, _ in changes:
        if (r, c) not in lay.editable:
            raise PermissionError(f"locked cell {bot.a1(r, c)}")
    g = STATE[lay.session]
    for r, c, old, new in changes:
        while len(g) <= r: g.append([])
        while len(g[r]) <= c: g[r].append("")
        g[r][c] = new

async def _noop(*a, **k): SENT.append(("log", a[0] if a else "")); return None
class _Follow:
    async def send(self, *a, **k): SENT.append(("followup", a[0] if a else k.get("content") or k.get("embed")))
class _Resp:
    def is_done(self): return True
    async def defer(self, *a, **k): pass
    async def send_message(self, *a, **k): SENT.append(("resp", a[0] if a else ""))
class _User:
    id = 1; display_name = "Sim"; name = "sim"; roles = []; mention = "@sim"
class FakeInter:
    def __init__(self): self.followup, self.response, self.user, self.guild, self.channel = _Follow(), _Resp(), _User(), None, None

def install(base):
    for s, (ws, lay) in base.items():
        STATE[s] = copy.deepcopy(lay.grid); WS[s] = ws
    bot.load_all = load_all
    bot.safe_write = safe_write
    bot.log_change = _noop
    async def _alert(*a, **k): SENT.append(("ALERT", a))
    bot.alert = _alert
