// SuperFlight roster bot - live sheet updates.
// Tells the bot the moment someone edits the sheet, so it re-reads it right away instead of waiting for
// its minute check. (The minute check stays on as a backup either way.)
//
// Set up once (needs an editor of the sheet):
//   1. In the sheet: Extensions -> Apps Script. Delete what's there, paste this whole file, save.
//   2. Pick "setup" in the function dropdown at the top and press Run. Allow the permissions it asks for
//      (it needs "connect to an external service" to reach the bot).
//   That's it. Running setup again is safe (it replaces its own triggers).

const BOT_URL = "https://bot.336superflight.com/sheet-edit";   // HTTPS (Caddy on the bot server), so the key is encrypted
const KEY = "PASTE_SYNC_KEY_FROM_THE_BOT_.env";   // the SYNC_KEY line in the bot's .env

function ping_(sheet, kind) {
  try {
    UrlFetchApp.fetch(BOT_URL, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({ key: KEY, sheet: sheet, kind: kind }),
      muteHttpExceptions: true,
    });
  } catch (err) {
    // bot offline - its minute check catches up when it's back
  }
}

// a cell (or a pasted block) was typed / ticked / cleared
function onSheetEdit(e) {
  ping_(e && e.range ? e.range.getSheet().getName() : "", "EDIT");
}

// rows / columns added or removed, formatting, tabs added... (plain edits are handled above)
function onSheetChange(e) {
  const kind = e && e.changeType ? String(e.changeType) : "OTHER";
  if (kind !== "EDIT") ping_("", kind);
}

function setup() {
  const ss = SpreadsheetApp.getActive();
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("onSheetEdit").forSpreadsheet(ss).onEdit().create();
  ScriptApp.newTrigger("onSheetChange").forSpreadsheet(ss).onChange().create();
  ping_("", "OTHER");   // first ping - the bot's log says "live sheet updates are working"
}
