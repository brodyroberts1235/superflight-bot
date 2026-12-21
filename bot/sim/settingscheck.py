"""(12/10) Every website setting's current value survives text -> parse -> JSON -> back (read-only). Run from bot/."""
import harness, bot
n = 0
for k, label, kind, name, sub, rng, _ in bot.BOT_SETTINGS:
    v = bot._bs_get(name, sub)
    back, why = bot._bs_parse(kind, bot._bs_text(kind, v), rng)
    assert why is None and back == v, (k, why, back, v)
    assert bot._bs_from_json(kind, bot._bs_to_json(kind, v)) == v, k
    n += 1
P = bot._bs_parse
assert P("picks", "late, no show", (["No show", "Late call-out", "Late"], 1)) == (["Late", "No show"], None)
assert P("picks", "none", (["No show"], 1))[1] and P("picks", "bogus", (["No show"], 0))[1]
assert P("lines", "a\n\n b \na", (1, 8)) == (["a", "b"], None) and P("lines", "", (1, 8))[1]
assert P("flight", "Xray", None) == ("x-ray", None) and P("flight", "Omega", None)[1]
assert bot._trk_rules() == ("📋 3 unexcused absences / unexcused late call-outs (counted together)   →   ROPES: de-rope"
                            "   ·   PROSPECTS: removed from the roster   ·   a strike expires 1 month after it happened")
print(n, "settings ok")
