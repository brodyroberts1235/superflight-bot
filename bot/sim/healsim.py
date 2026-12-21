import random, collections, copy
import harness, bot, run, fakesheet as fs
bot.roster_still_ahead = lambda *a, **k: True
tally = collections.Counter()
for seed in range(1, 16):
    rnd = random.Random(seed)
    run.scenario(seed, n_skip=rnd.randint(0, 6), n_standby=rnd.randint(1, 5))
    fs.install({s: (run.BASE[s][0], run.LAST[s][1]) for s in run.LAST})
    sess = rnd.choice(list(fs.STATE)); lay = fs.layout(sess); g = fs.STATE[sess]
    flights = bot.board_flights(lay)
    breaks = []
    kind = rnd.choice(["skipper_in", "trainee_alone", "hole", "guide_gone", "mixed"])
    def clear(f, s_): g[s_["row"]][s_["name_col"]] = ""
    if kind in ("skipper_in", "mixed"):
        sk = [m for m in lay.roster if m["skip"]]
        tgt = [(f, s_) for f in flights for s_ in f["slots"] if s_["name"] and s_["pos"] in bot.OTHER and not s_["training"]]
        if sk and tgt:
            f, s_ = rnd.choice(tgt); g[s_["row"]][s_["name_col"]] = sk[0]["name"]; breaks.append(f"skipper {sk[0]['name']} into {bot.where(f, s_)}")
    if kind in ("trainee_alone", "mixed"):
        for f in flights:
            rows = [s_ for s_ in f["slots"] if s_["pos"] in bot.OTHER]
            cert = [s_ for s_ in rows if s_["name"] and not s_["training"]]
            if any(s_["training"] and s_["name"] for s_ in rows) and cert:
                clear(f, cert[0]); breaks.append(f"certified out next to trainee {bot.where(f, cert[0])}"); break
    if kind in ("hole", "mixed"):
        tgt = [(f, s_) for f in flights[:3] for s_ in f["slots"] if s_["name"] and s_["pos"] == "Command" and not s_["training"]]
        if tgt: f, s_ = tgt[0]; clear(f, s_); breaks.append(f"hole {bot.where(f, s_)}")
    if kind == "guide_gone":
        for f in flights:
            for s_ in f["slots"]:
                if s_["pos"] == "Guide" and s_["name"]: clear(f, s_)
        breaks.append("all Guides cleared")
    before = bot.roster_errors(fs.layout(sess))
    try:
        lines = bot.heal_fix(sess, False, quiet=0, force=True)
    except Exception as e:
        import traceback; print(f"seed{seed} CRASH {e!r}"); traceback.print_exc(limit=6); tally["crash"] += 1; continue
    after = bot.roster_errors(fs.layout(sess))
    print(f"seed{seed} {sess} [{kind}] {breaks}\n   before: {before}\n   after:  {after or 'clean'}")
    tally["clean" if not after else "left problems"] += 1
print("TALLY", dict(tally))
