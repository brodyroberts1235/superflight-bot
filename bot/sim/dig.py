import harness, bot, run
for seed, kw in [(5, dict(n_skip=40, n_standby=2, n_away=3)), (8, dict(n_skip=30, n_standby=6, n_away=6))]:
    res = run.scenario(seed, **kw)
    for sess, n, errs in res:
        if not errs: continue
        before, after, rep, certs = run.LAST[sess]
        print(f"=== seed{seed} {sess}: {errs}")
        slotted = after.assigned_keys() | {bot.key(g['name']) for grp in after.groups for g in grp['slots'] if g['name']}
        can = [m for m in after.roster if not bot.cant_march(m, {})]
        print(f"  can march: {len(can)} | slotted: {len(slotted)} | flights on board: {len(bot.board_flights(after))}")
        free = [m for m in can if bot.key(m['name']) not in slotted]
        print("  free & can march:", [(m['name'], m['role'], 'standby' if m['standby'] else '') for m in free][:15])
        print("  mid-eligible free:", [m['name'] for m in free if bot.can_mid(m)])
        print("  mid-eligible slotted in flights:", [m['name'] for m in can if bot.can_mid(m) and bot.key(m['name']) in after.assigned_keys()][:12])
        pos = bot.load_positions().get(sess, {})
        print("  guide lists:", {p: len(v) for p, v in pos.items() if 'Guide' in p})
        for f in bot.board_flights(after):
            print("   ", f['flight'], f['hall'], [(s_['pos'][:2], s_['name'] or '-') for s_ in f['slots']])
        for grp in after.groups: print("   ", grp['name'], [g['name'] or '-' for g in grp['slots']])
        print("  report:", {k: v for k, v in rep.items() if v and k in ('no_room','open','standby','mid_waits')})
