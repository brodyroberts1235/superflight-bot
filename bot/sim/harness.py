"""Roster logic simulator: real bot code, live sheet read ONCE, every write blocked. Applies auto-assign plans to a
copy of each tab and checks the result with the bot's own roster_errors plus extra invariants."""
import sys, copy, random, functools, collections, json
import os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import gspread
from gspread import worksheet as _wsmod
_cache = {}
def _cached(name):
    orig = getattr(_wsmod.Worksheet, name)
    @functools.wraps(orig)
    def f(self, *a, **k):
        key_ = (self.title, name, repr(a), repr(sorted(k.items())))
        if key_ not in _cache:
            _cache[key_] = orig(self, *a, **k)
        return copy.deepcopy(_cache[key_])
    setattr(_wsmod.Worksheet, name, f)
for n in ("get_all_values", "get_values", "get", "batch_get", "row_values", "col_values", "get_all_records", "acell", "cell"):
    if hasattr(_wsmod.Worksheet, n): _cached(n)
def _blocked(*a, **k): raise RuntimeError("WRITE BLOCKED in simulator")
for n in ("update", "batch_update", "append_row", "append_rows", "update_cell", "update_cells", "insert_row",
          "insert_rows", "delete_rows", "clear", "format", "batch_format", "update_acell", "add_rows", "resize",
          "update_title", "add_validation"):
    if hasattr(_wsmod.Worksheet, n): setattr(_wsmod.Worksheet, n, _blocked)
for n in ("batch_update", "values_batch_update", "values_update", "values_append", "add_worksheet", "del_worksheet"):
    if hasattr(gspread.Spreadsheet, n): setattr(gspread.Spreadsheet, n, _blocked)
import bot
bot.safe_write = _blocked
