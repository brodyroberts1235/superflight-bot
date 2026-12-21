import sys, copy, random, collections
import harness, bot

BASE = {s: (ws, lay) for s, (ws, lay) in bot.load_all().items()}

def apply(lay, changes, tag):
    g = copy.deepcopy(lay.grid)
    bad = []
    for r, c, old, new in changes:
        if (r, c) not in lay.editable:
            bad.append(f"{tag}: writes a locked cell {bot.a1(r, c)}")
        while len(g) <= r: g.append([])
        while len(g[r]) <= c: g[r].append("")
        g[r][c] = new
    nl = bot.Layout(lay.session, g)
    nl.attach_groups(bot.tab_format(lay.session, len(g)))
    return nl, bad

def tick(lay, m, col, val):
    c = lay.cols.get(col)
    if c is not None:
        lay.grid[m["row"]][c] = "TRUE" if val is True else val

LAST = {}

def scenario(seed, n_skip=0, n_standby=0, n_away=0, reset=True):
    rnd = random.Random(seed)
    data = {}
    for s, (ws, lay) in BASE.items():
        lay2 = lay
        if reset:
            ch, _ = bot.plan_reset(lay, False, bot.kept_skips(s))
            lay2, _ = apply(lay, ch, "reset")
        g = copy.deepcopy(lay2.grid)
        tmp = bot.Layout(lay.session, g)
        free = [m for m in tmp.roster if not m["skip"] and not m["away"] and not m["standby"]]
        rnd.shuffle(free)
        for m in free[:n_skip]: tick(tmp, m, "skip", True)
        for m in free[n_skip:n_skip + n_standby]: tick(tmp, m, "standby", True)
        for m in free[n_skip + n_standby:n_skip + n_standby + n_away]: tick(tmp, m, "status", "AFI")
        l3 = bot.Layout(lay.session, tmp.grid); l3.attach_groups(bot.tab_format(lay.session, len(tmp.grid)))
        data[s] = (ws, l3)
    bot.load_all = lambda: dict(data)
    out = []
    plans = bot.fill_plans(True)
    for sess, ws, lay, ch, rep in plans:
        before = data[sess][1]
        after, bad = apply(before, ch, sess)
        errs = [f"{sess}: {e}" for e in bot.roster_errors(after)] + bad
        certs = bot.Certs([l for _, l in data.values()])
        slotted = after.assigned_keys() | {bot.key(g["name"]) for grp in after.groups for g in grp["slots"] if g["name"]}
        for f in bot.board_flights(after):
            for s_ in f["slots"]:
                nm = s_["name"]
                if nm and not bot.eval_tag(nm):
                    m = after.by_key.get(bot.key(bot.untag(nm)))
                    if m and m["standby"]:
                        errs.append(f"{sess}: Standby {m['name']} put in a flight ({bot.where(f, s_)})")
                    if m is None:
                        errs.append(f"{sess}: {nm} in {bot.where(f, s_)} isn't on the roster")
        # open certified rows while a certified free person sat out (quality, not a hard error)
        idle = [m["name"] for m in after.roster if bot.key(m["name"]) not in slotted and not bot.cant_march(m, {})
                and not m["standby"] and certs.status(m["name"], "Command") == "cert"]
        holes = [bot.where(f, s_) for f in bot.board_flights(after) for s_ in f["slots"]
                 if s_["pos"] in bot.OTHER and not s_["training"] and not s_["name"]]
        if idle and holes:
            errs.append(f"{sess}: {len(holes)} certified row(s) open ({', '.join(holes[:3])}) while free C&S sat out: {', '.join(idle[:4])}")
        LAST[sess] = (data[sess][1], after, rep, certs)
        out.append((sess, len(ch), errs))
    return out

if __name__ == "__main__":
    runs = [("as is, no reset", dict(reset=False))] + [("fresh", dict())] + \
        [(f"seed{i} skip{k} standby{sb} away{a}", dict(n_skip=k, n_standby=sb, n_away=a))
         for i, (k, sb, a) in enumerate([(3,0,0),(8,2,1),(15,3,2),(25,4,4),(40,2,3),(5,10,0),(12,0,10),(30,6,6)], 1)]
    tally = collections.Counter()
    for i, (label, kw) in enumerate(runs):
        try:
            res = scenario(i, **kw)
        except Exception as e:
            import traceback; print(f"## {label}: CRASH {e!r}"); traceback.print_exc(limit=4); tally["crash"] += 1; continue
        for sess, n, errs in res:
            print(f"## {label} | {sess}: {n} changes, {len(errs)} problem(s)")
            for e in errs: print("   -", e); tally[e.split(':',1)[1].split('(')[0].strip()[:70]] += 1
    print("\nTALLY"); [print(v, k) for k, v in tally.most_common()]
