"use client";
import { useState } from "react";
import { BotText } from "@/lib/text";

export default function ExcusesUI({ initial }) {
  const [reqs, setReqs] = useState(initial);
  const [busy, setBusy] = useState(null);
  const [res, setRes] = useState(null);
  const [showDone, setShowDone] = useState(false);
  const open = reqs.filter((r) => !r.decided);
  const done = reqs.filter((r) => r.decided);

  async function decide(r, act) {
    setBusy(r.rid);
    setRes(null);
    try {
      const resp = await fetch("/api/bot/excuses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rid: r.rid, act }),
      });
      const data = await resp.json().catch(() => ({}));
      setRes({ ok: resp.ok, text: data.error || (data.messages || []).join("\n") || "Done." });
      if (resp.ok) setReqs(reqs.map((x) => (x.rid === r.rid ? { ...x, decided: act === "y" ? "excused" : "not excused", by: "you" } : x)));
    } catch {
      setRes({ ok: false, text: "Couldn't reach the Roster Bot, try again." });
    }
    setBusy(null);
  }

  const Row = ({ r }) => (
    <li className={`exc-row${r.decided ? " decided" : ""}`}>
      <div className="exc-main">
        <div className="hist-top"><strong>{r.name}</strong><span className="hist-what">{r.sess} · {r.day_text}</span></div>
        <p className="exc-why">“{r.reason}”</p>
        <div className="hist-meta">
          {r.asked_by && <>asked by {r.asked_by}</>}
          {r.decided && <> · <b>{r.decided === "excused" ? "✅ excused" : "❌ not excused"}</b>{r.by ? ` by ${r.by}` : ""}</>}
        </div>
      </div>
      {!r.decided && (
        <span className="hist-act">
          <button className="btn" disabled={busy === r.rid} onClick={() => decide(r, "y")}>✅ Excuse</button>
          <button className="btn danger" disabled={busy === r.rid} onClick={() => decide(r, "n")}>❌ Don&apos;t</button>
        </span>
      )}
    </li>
  );

  return (
    <>
      {res && <BotText text={res.text} className={`alert ${res.ok ? "good" : "bad"}`} />}
      <h2 className="h-sm">Waiting ({open.length})</h2>
      <ol className="hist-list">
        {open.map((r) => <Row key={r.rid} r={r} />)}
        {!open.length && <li className="card empty">No open requests. 🎉</li>}
      </ol>
      {done.length > 0 && (
        <>
          <button className="link-dark exc-toggle" onClick={() => setShowDone(!showDone)}>
            {showDone ? "▾" : "▸"} Decided ({done.length})
          </button>
          {showDone && <ol className="hist-list">{done.map((r) => <Row key={r.rid} r={r} />)}</ol>}
        </>
      )}
    </>
  );
}
