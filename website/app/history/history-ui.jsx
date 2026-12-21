"use client";
import { useMemo, useState } from "react";
import { BotText } from "@/lib/text";

const KINDS = [["All", "All"], ["Drill", "🎖️ Drill"], ["AL", "🐺 AL"], ["Eval", "📝 Evals"], ["Log", "🧾 Bot log"]];
const NOISE = /roster bot started|is online|was added to|commands synced|trainee dropdowns|role colors|sheet setup|left \*\*|posted roster synced|tab renamed/i;
const PAGE = 60;

export default function HistoryUI({ entries, can, reqs = {}, me }) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("All");
  const [mine, setMine] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [sure, setSure] = useState(null);   // the entry waiting for "Yes, untick"
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [gone, setGone] = useState(() => new Set());   // entries taken back on this page
  const [open, setOpen] = useState(() => new Set());   // evals expanded (the whole write-up)
  const flip = (id) => setOpen((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return entries.filter((e) => {
      if (kind !== "All" && e.kind !== kind) return false;
      // routine bot messages (started, online, synced...) only under Bot log - not in the everyday list
      if (kind === "All" && e.kind === "Log" && NOISE.test(`${e.what || ""} ${e.detail || ""}`)) return false;
      if (mine && me && !(e.name || "").toLowerCase().includes(me.replace(/\s*\[.*?\]/g, "").toLowerCase())) return false;
      const hay = `${e.name} ${e.what} ${e.by} ${e.logged_by} ${e.date} ${e.kind} ${e.detail || ""} ${e.full || ""}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [entries, q, kind, mine, me]);

  const idOf = (e) => `${e.kind}|${e.name}|${e.what}|${e.at}`;

  async function untick(e) {
    setBusy(true);
    setRes(null);
    try {
      const r = await fetch("/api/bot/tool", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: e.kind === "AL" ? "al_untick" : "drill_untick", values: { req: e.what, people: e.name } }),
      });
      const data = await r.json().catch(() => ({}));
      setRes({ ok: r.ok, text: data.error || (data.messages || []).join("\n") || (r.ok ? "Done." : "Something went wrong.") });
      if (r.ok) setGone((prev) => new Set(prev).add(idOf(e)));
    } catch {
      setRes({ ok: false, text: "Couldn't reach the Roster Bot, try again." });
    }
    setBusy(false);
    setSure(null);
  }

  return (
    <>
      <div className="hist-bar">
        <div className="tool-search">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
          </svg>
          <input value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }}
                 placeholder="Search a name, requirement, evaluator, date…" aria-label="Search history" />
        </div>
        <div className="seg-row hist-kinds">
          {KINDS.map(([k, label]) => (
            <button key={k} type="button" className={kind === k ? "on" : ""} aria-pressed={kind === k}
                    onClick={() => { setKind(k); setShown(PAGE); }}>{label}</button>
          ))}
          {me && (
            <button type="button" className={mine ? "on" : ""} aria-pressed={mine} onClick={() => setMine(!mine)}>👤 Just me</button>
          )}
        </div>
      </div>
      {res && <BotText text={res.text} className={`alert ${res.ok ? "good" : "bad"}`} />}
      <p className="hint-sm hist-count">{list.length} {list.length === 1 ? "entry" : "entries"}</p>
      <ol className="hist-list">
        {list.slice(0, shown).map((e, i) => {
          const id = idOf(e);
          const undone = e.undone || gone.has(id);
          const canUndo = !undone && e.kind !== "Eval" && can[e.kind] && (reqs[e.kind] || []).includes(e.what);
          return (
            <li key={id + i} className={`hist-row k-${e.kind.toLowerCase()}${undone ? " undone" : ""}${open.has(id) ? " expanded" : ""}`}>
              <span className={`hist-kind ${e.kind === "Eval" ? (e.result || "") : ""}`}>
                {e.kind === "Eval" ? (e.result === "pass" ? "✅" : e.result === "fail" ? "❌" : "📝")
                  : e.kind === "AL" ? "🐺" : e.kind === "Log" ? "🧾" : "🎖️"}
              </span>
              <div className="hist-main">
                <div className="hist-top">
                  {e.name && <strong>{e.name}</strong>}
                  <span className="hist-what">{e.what}</span>
                </div>
                <div className="hist-meta">
                  {e.date}
                  {e.by && <> · {e.kind === "Eval" ? "evaluator" : "signed off by"} <b>{e.by}</b></>}
                  {e.detail && <> · {e.detail}</>}
                  {e.logged_by && <> · logged by {e.logged_by}</>}
                  {gone.has(id) && <> · <b>taken back</b></>}
                </div>
                {e.full && open.has(id) && <pre className="hist-full">{e.full}</pre>}
              </div>
              {e.full && (
                <button className="link-dark hist-undo" onClick={() => flip(id)} aria-expanded={open.has(id)}>
                  {open.has(id) ? "▾ Hide" : "▸ Expand"}
                </button>
              )}
              {canUndo && (sure === id ? (
                <span className="hist-act">
                  <button className="btn danger" disabled={busy} onClick={() => untick(e)}>{busy ? "…" : "Yes, untick"}</button>
                  <button className="btn ghost" disabled={busy} onClick={() => setSure(null)}>Cancel</button>
                </span>
              ) : (
                <button className="link-dark hist-undo" onClick={() => setSure(id)} title="Take this requirement back">↩ Untick</button>
              ))}
            </li>
          );
        })}
        {!list.length && <li className="card empty">Nothing matches.</li>}
      </ol>
      {list.length > shown && (
        <button className="btn ghost hist-more" onClick={() => setShown(shown + PAGE)}>Show more ({list.length - shown} left)</button>
      )}
    </>
  );
}
