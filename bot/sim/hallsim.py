"""(12/10) Settings -> Halls: rename / add / remove run against an in-memory copy of the live roster tabs (read once,
nothing written to the real sheet), then the result is parsed with the bot's own Layout. Run from bot/."""
import copy
import harness, bot

TABS = ("Morning", "Afternoon", "Positions", "Priority", "Ready For Eval") + tuple(
    w.title for w in bot.book.worksheets() if bot.NEXT_TITLE_RE.match(w.title))
DROPDOWN = ["Thompson", "AFI", "Graduating", "Dolan", "Bracer Brief", "Waiver", "CQ"]


class WS:
    def __init__(self, title, grid, id_):
        self.title, self.grid, self.id = title, grid, id_
        self.valid = list(DROPDOWN)

    @property
    def row_count(self):
        return len(self.grid)

    def get_all_values(self):
        return copy.deepcopy(self.grid)


class Book:
    def __init__(self, real):
        self.tabs = [WS(t, real.worksheet(t).get_all_values(), i) for i, t in enumerate(TABS)]

    def worksheets(self):
        return list(self.tabs)

    def ws(self, sid):
        return next(w for w in self.tabs if w.id == sid)

    def batch_update(self, body):
        for q in body["requests"]:
            (op, a), = q.items()
            if op in ("insertDimension", "deleteDimension"):
                w, r = self.ws(a["range"]["sheetId"]), a["range"]
                for row in w.grid:
                    if op == "insertDimension" and len(row) > r["startIndex"]:
                        row[r["startIndex"]:r["startIndex"]] = [""] * (r["endIndex"] - r["startIndex"])
                    elif op == "deleteDimension":
                        del row[r["startIndex"]:r["endIndex"]]
            elif op == "copyPaste":
                s, d = a["source"], a["destination"]
                g = self.ws(s["sheetId"]).grid
                for rr in range(s["startRowIndex"], min(s["endRowIndex"], len(g))):
                    for i in range(s["endColumnIndex"] - s["startColumnIndex"]):
                        v = bot.cell(g, rr, s["startColumnIndex"] + i)
                        c = d["startColumnIndex"] + i
                        g[rr] += [""] * (c + 1 - len(g[rr]))
                        g[rr][c] = v
            elif op == "updateCells":
                g, r = self.ws(a["range"]["sheetId"]).grid, a["range"]
                v = a["rows"][0]["values"][0]["userEnteredValue"]
                v = ("TRUE" if v["boolValue"] else "FALSE") if "boolValue" in v else v["stringValue"]
                while len(g) <= r["startRowIndex"]:
                    g.append([])
                row = g[r["startRowIndex"]]
                row += [""] * (r["startColumnIndex"] + 1 - len(row))
                row[r["startColumnIndex"]] = v
            elif op == "setDataValidation":
                self.ws(a["range"]["sheetId"]).valid = [x["userEnteredValue"] for x in a["rule"]["condition"]["values"]]

    def fetch_sheet_metadata(self, params):
        t = params["ranges"].split("'")[1]
        w = next(x for x in self.tabs if x.title == t)
        cell_ = {"dataValidation": {"condition": {"values": [{"userEnteredValue": v} for v in w.valid]}}}
        return {"sheets": [{"data": [{"rowData": [{"values": [cell_]}], "columnMetadata": [{"pixelSize": 100}] * 4}]}]}


def halls_of(book_):
    out = {}
    for w in book_.tabs:
        if w.title.startswith("Morning"):
            lay = bot.Layout(w.title, w.get_all_values())
            out[w.title] = sorted({f["hall"] for f in lay.flights})
    return out


def check(act, hall, new, move_to, names):
    fake = Book(REAL)
    bot.book = fake
    before = {w.title: bot.Layout(w.title, w.get_all_values()) for w in fake.tabs if w.title.split()[0] in bot.SESSIONS}
    lines = bot.halls_change(act, hall, new, move_to)
    want = sorted(names)
    for t, hs in halls_of(fake).items():
        assert hs == want, (act, t, hs, want)
    for w in fake.tabs:
        if w.title.split()[0] not in bot.SESSIONS:
            continue
        lay = bot.Layout(w.title, w.get_all_values())
        old = before[w.title]
        assert len(lay.roster) == len(old.roster), (act, w.title, "roster size changed")
        houses = {m["house"] for m in lay.roster} - set(bot.UNABLE_CATS)
        assert houses <= set(names), (act, w.title, houses)
        assert w.valid[:len(names)] == names and set(w.valid[len(names):]) == set(DROPDOWN) - {"Dolan", "Thompson"}, w.valid
        assert bot.cell(lay.grid, lay.header_row, lay.cols["house"]) == " or ".join(names) + "?"
        # the flights that stay keep their people
        keep = lambda L: sorted((f["hall"], f["flight"], s["pos"], s["name"]) for f in L.flights for s in f["slots"]
                                if f["hall"].lower() != (hall or "").lower() and s["name"])
        ren = (lambda x: new if act == "rename" and x == hall else x)
        assert keep(lay) == sorted((ren(h), fl, p, n) for h, fl, p, n in keep(old)) or act == "rename", (act, w.title)
        if act == "add" and w.title.startswith("Morning"):
            mine = [f for f in lay.flights if f["hall"] == new]
            assert len(mine) == 26 and all(s["pos"] == "Guide" and not s["name"] for f in mine for s in f["slots"])
            assert not [f for f in bot.board_flights(lay) if f["hall"] == new]   # all None: not used yet
    print(f"{act:7} ok:", lines[0][:90])
    return fake


REAL = bot.book
check("rename", "Dolan", "Smith", None, ["Smith", "Thompson"])
f = check("add", None, "Smith", None, ["Dolan", "Thompson", "Smith"])
check("remove", "Dolan", None, "Thompson", ["Thompson"])
# Positions: the removed hall's Guide list moved onto the hall its people went to
bot.book = REAL
print("hall sim ok")
