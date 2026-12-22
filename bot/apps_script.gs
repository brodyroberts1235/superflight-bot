
const BOT_URL = "https://bot.336superflight.com/sheet-edit";
const KEY = "PASTE_SYNC_KEY_FROM_THE_BOT_.env";

function ping_(sheet, kind) {
  try {
    UrlFetchApp.fetch(BOT_URL, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({ key: KEY, sheet: sheet, kind: kind }),
      muteHttpExceptions: true,
    });
  } catch (err) {
  }
}

function onSheetEdit(e) {
  ping_(e && e.range ? e.range.getSheet().getName() : "", "EDIT");
}

function onSheetChange(e) {
  const kind = e && e.changeType ? String(e.changeType) : "OTHER";
  if (kind !== "EDIT") ping_("", kind);
}

function setup() {
  const ss = SpreadsheetApp.getActive();
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("onSheetEdit").forSpreadsheet(ss).onEdit().create();
  ScriptApp.newTrigger("onSheetChange").forSpreadsheet(ss).onChange().create();
  ping_("", "OTHER");
}
