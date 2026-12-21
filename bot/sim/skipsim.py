import asyncio, random, collections, copy
import harness, bot, run, fakesheet as fs

async def main():
    tally = collections.Counter()
    for seed in range(1, 21):
        rnd = random.Random(seed)
        run.scenario(seed, n_skip=rnd.randint(0, 8), n_standby=rnd.randint(0, 5))
        built = {s: (run.BASE[s][0], run.LAST[s][1]) for s in run.LAST}
        fs.install(built)
        sess = rnd.choice(list(built))
        lay = fs.layout(sess)
        slotted = [m for m in lay.roster if lay.slots_for(m["name"]) and not m["skip"]]
        who = [m["name"] for m in rnd.sample(slotted, min(rnd.randint(1, 4), len(slotted)))]
        fs.SENT.clear()
        crashed = False
        for w in who:
            try:
                await bot.unavailable_in(fs.FakeInter(), sess, w, None, True, [])
            except Exception as e:
                import traceback; print(f"seed{seed} CRASH on {w}: {e!r}"); traceback.print_exc(limit=6); crashed = True; tally["crash"] += 1; break
        if crashed: continue
        after = fs.layout(sess)
        errs = bot.roster_errors(after)
        alerts = [x for x in fs.SENT if x[0] == "ALERT"]
        print(f"seed{seed} {sess}: out {who} -> problems: {errs or 'none'}{' ALERTS '+str(alerts) if alerts else ''}")
        for e in errs: tally[e.split('(')[0][:60]] += 1
    print("TALLY", dict(tally))
asyncio.run(main())
