import random, harness, bot, run, fakesheet as fs
bot.roster_still_ahead = lambda *a, **k: True
res = []
for mode in ("no history", "skip ticked after", "placed after (on purpose)"):
    run.scenario(2, n_skip=3, n_standby=2)
    fs.install({s: (run.BASE[s][0], run.LAST[s][1]) for s in run.LAST})
    sess = "Morning"; lay = fs.layout(sess); g = fs.STATE[sess]
    sk = next(m for m in lay.roster if m["skip"])
    f, s_ = next((f, s_) for f in bot.board_flights(lay) for s_ in f["slots"] if s_["name"] and s_["pos"] == "Command" and not s_["training"])
    g[s_["row"]][s_["name_col"]] = sk["name"]
    cellname = (s_["row"], s_["name_col"]); cellskip = (sk["row"], lay.cols["skip"])
    bot._heal_tried.clear(); bot._heal_last.clear()
    bot._heal_marks = lambda: {}; bot._save_heal_marks = lambda d: None
    bot._newest_cell = {"no history": lambda t, c: None, "skip ticked after": lambda t, c: cellskip,
                        "placed after (on purpose)": lambda t, c: cellname}[mode]
    lines = bot.heal_fix(sess, False, quiet=0, force=True)
    after = fs.layout(sess)
    still = any(bot.key(bot.untag(x["name"])) == bot.key(sk["name"]) for ff in after.flights for x in ff["slots"] if x["name"])
    print(f"{mode:28} -> {sk['name']} still slotted: {still}; problems after: {bot.roster_errors(after) or 'none'}")
    print("     ", [l for l in lines][:3])
    res.append(still)
assert res == [False, False, True], res
print("rule self-check ok")
