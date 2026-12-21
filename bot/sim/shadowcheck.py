"""(12/11) Training starts on Shadow: after auto-assign, nobody with no cert sits in a Command training row (unless
their pair's Training For says Command) - (12/15) while a Shadow training row next to a certified Shadow is still open.
Once those are all taken, no-cert trainees train on Command instead of sitting out. Read-only. Run from bot/."""
import harness, bot, run
bad, seen = [], 0
for seed, kw in enumerate([dict()] + [dict(n_skip=k) for k in (0, 5, 15, 30)]):
    run.scenario(seed, **kw)
    for sess, (_, after, _, certs) in run.LAST.items():
        tt = bot.load_trainers()[1]
        open_shadow = any(s["pos"] == "Shadow" and s["training"] and not s["name"] and any(
            x is not s and x["pos"] == "Shadow" and x["name"] and certs.status(x["name"], "Shadow") == "cert"
            for x in f["slots"]) for f in bot.board_flights(after) for s in f["slots"])
        for f in bot.board_flights(after):
            for s in f["slots"]:
                nm = bot.untag(s["name"] or "")
                if not nm or bot.eval_tag(s["name"]) or s["pos"] != "Command" or not s["training"]:
                    continue
                seen += 1
                p, role, _ = tt.pair_of(nm)
                if open_shadow and not certs.has(nm) and not (p and role == "trainee" and p["for"] == "Command"):
                    bad.append(f"seed{seed} {sess}: {nm} (no cert) in {bot.where(f, s)}")
print(seen, "Command training spots checked;", len(bad), "bad")
print("\n".join(bad[:10]) or "shadow check ok")
