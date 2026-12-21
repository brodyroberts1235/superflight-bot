"""(12/10) A-Z flights: halls parse right (no 'Godshall' hall), board_flights skips all-None flights, and the roster
picture's area stops at the last flight in use. Read-only (harness blocks writes). Run from bot/."""
import harness, bot, copy
for sess, (ws, lay) in bot.load_all().items():
    halls = {f["hall"] for f in lay.flights}
    assert halls <= {"Dolan", "Thompson", ""}, halls
    used = bot.board_flights(lay)
    rows, cols = bot._pic_area(lay)
    last = max(s["row"] for f in used for s in f["slots"])
    print(sess, "halls", sorted(halls), "| in use:", [f"{f['hall'][:1]}{f['flight']}" for f in used],
          "| picture rows", rows, "(last used slot row", last + 1, ")")
    # add an all-None 'Zulu' far below: it must not change the picture or the flights in use
    g = copy.deepcopy(lay.grid)
    while len(g) < 210: g.append([])
    c = lay.flights[0]["slots"][0]["label_col"]
    for i, row in enumerate([["Flight", "Zulu", "Training?"], ["Guide", "", ""]] + [["None", "", "FALSE"]] * 4):
        g[200 + i] += [""] * (c + 3 - len(g[200 + i]))
        g[200 + i][c:c + 3] = row
    nl = bot.Layout(sess, g); nl.attach_groups(bot.tab_format(sess, len(g)))
    assert any(f["flight"] == "Zulu" for f in nl.flights)
    assert [f["flight"] for f in bot.board_flights(nl)] == [f["flight"] for f in used]
    assert bot._pic_area(nl)[0] == rows, (bot._pic_area(nl), rows)
print("flight check ok")
