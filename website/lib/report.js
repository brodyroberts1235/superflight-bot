// Turns the bot's /me text (the same as /me in Discord) into pieces the page can lay out:
//   "**Smith [SFA]** · Superflight Admin · C&S"            -> name, role, certs
//   "🤝 Trainer of **Sausman** (Either)", "🛏️ Room: ..."     -> details
//   "**Morning** (Thompson): Flight Charlie · Thompson · Command. ⛔ skipping" -> a session
// Anything it doesn't recognise is kept as a plain line, so nothing the bot says is ever lost.
const strip = (s) => String(s || "").replace(/\*\*/g, "").trim();

function session(line) {
  // "**Morning** (Thompson): <spots>. <flags>"  or  "**Afternoon:** not on roster"
  const m = line.match(/^\*\*(Morning|Afternoon):?\*\*:?\s*(?:\(([^)]*)\))?:?\s*(.*)$/);
  if (!m) return null;
  const [, name, house, rest0] = m;
  let rest = rest0.trim();
  if (/^not on roster/i.test(rest)) return { name, off: true, spots: [], flags: [] };
  let flags = [];
  // "<spots>. <flags>" (older bots: "<spots> — <flags>"); spot names never contain ". "
  const old = rest.lastIndexOf(" — ");
  const [cut, len] = old >= 0 ? [old, 3] : [rest.indexOf(". "), 2];
  if (cut >= 0) {
    flags = rest.slice(cut + len).split(",").map((f) => f.trim()).filter(Boolean);
    rest = rest.slice(0, cut);
  }
  const spots = rest === "unassigned" ? [] : rest.split(/,\s(?=[A-Z])/).map((s) => s.trim()).filter(Boolean);
  const state = { skipping: false, standby: false, away: "" };
  for (const f of flags) {
    if (/skipping/i.test(f)) state.skipping = true;
    else if (/standby/i.test(f)) state.standby = true;
    else if (/can.t march:/i.test(f)) state.away = f.split(":").slice(1).join(":").trim();
  }
  return {
    name,
    house: house && house !== "no school house" ? house : "",
    spots: spots.map((s) => ({ text: s.replace(/\s*🎓\s*$/, ""), training: /🎓/.test(s) })),
    ...state,
  };
}

export function parseReport(text) {
  const lines = String(text || "").split("\n").map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return null;
  const head = strip(lines[0]).split(" · ");
  const out = { name: head[0], role: head[1] || "", certs: (head[2] || "").split(" → ")[0], goal: "", sessions: [], details: [], other: [] };
  const goal = (head[2] || "").split(" → ")[1];
  if (goal) out.goal = goal.replace(/^working toward\s*/i, "");
  for (const l of lines.slice(1)) {
    const s = session(l);
    if (s) {
      out.sessions.push(s);
      continue;
    }
    const d = l.match(/^(🤝|📝|🧑‍⚖️|🛏️|🔗)\s*(.*)$/u);
    if (d) {
      const [, icon, body] = d;
      if (icon === "🔗") continue; // (you're signed in with Discord - it's linked)
      const label = { "🤝": "Training", "📝": "Evals", "🧑‍⚖️": "Evals", "🛏️": "Room" }[icon];
      out.details.push({ label, text: strip(body).replace(/^Room:\s*/, "").replace(/\s*\(Room panel.*\)$/, "") });
      continue;
    }
    out.other.push(strip(l));
  }
  return out.sessions.length ? out : null;
}
