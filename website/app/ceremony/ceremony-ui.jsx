"use client";
import { useState } from "react";
import { BotText } from "@/lib/text";
import NameInput from "../name-input";

async function call(body) {
  const r = await fetch("/api/bot/ceremony", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, data };
}

const label = (e) => (e.action === "rope" ? `roped up: ${e.rope} rope` : `de-roped${e.rope ? ` (${e.rope})` : ""}`);

// the ceremonies, in order: [{date, date_text, entries}]
function byDate(order) {
  const out = [];
  for (const e of order || []) {
    const last = out[out.length - 1];
    if (last && last.date === (e.date || "")) last.entries.push(e);
    else out.push({ date: e.date || "", date_text: e.date_text || "No date yet", entries: [e] });
  }
  return out;
}

export default function CeremonyUI({ initial }) {
  const [d, setD] = useState(initial);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const firstDate = (initial.order || []).find((e) => e.date)?.date || "";
  const [form, setForm] = useState({ person: "", action: "rope", rope: "Black", by: "", date: firstDate });
  const [editing, setEditing] = useState(null);   // entry id whose roper is being changed
  const [byText, setByText] = useState("");
  const [dating, setDating] = useState(null);     // entry id whose date is being changed
  const [moving, setMoving] = useState(null);     // a ceremony's date being moved ("" = the undated group)
  const [dateText, setDateText] = useState("");
  const names = d.names || [];
  const groups = byDate(d.order);

  async function go(body) {
    setBusy(true);
    const r = await call(body);
    if (r.ok) setD(r.data);
    setRes({ ok: r.ok, text: r.data.error || r.data.message || "Done." });
    setBusy(false);
    return r.ok;
  }
  async function add(e) {
    e.preventDefault();
    if (await go({ op: "add", ...form })) setForm({ ...form, person: "", action: "rope", rope: "Black", by: "" });
  }

  return (
    <div className="cer-wrap">
      <section className="card">
        <h2>Ceremony order</h2>
        {res && <BotText text={res.text} className={`alert ${res.ok ? "good" : "bad"}`} />}
        {!groups.length && <p className="empty">Nobody on the list yet. Add someone below.</p>}
        {groups.map((g) => (
          <div key={g.date || "none"} className="cer-day">
            <div className="cer-day-head">
              <h3>{g.date_text}</h3>
              <span className="hint-sm">{g.entries.length} {g.entries.length === 1 ? "person" : "people"}</span>
              {moving === g.date ? (
                <span className="cer-edit">
                  <input type="date" value={dateText} onChange={(e) => setDateText(e.target.value)} />
                  <button className="btn" disabled={busy}
                          onClick={async () => { if (await go({ op: "redate", from: g.date, to: dateText })) setMoving(null); }}>
                    Move</button>
                  <button className="btn ghost" onClick={() => setMoving(null)}>Cancel</button>
                </span>
              ) : (
                <button className="link-dark" onClick={() => { setMoving(g.date); setDateText(g.date); }}>
                  {g.date ? "change date" : "set a date"}</button>
              )}
            </div>
            <ol className="cer-list">
              {g.entries.map((e) => (
                <li key={e.id} className={`cer-row ${e.action}`}>
                  <span className="cer-step">{e.step}</span>
                  <div className="cer-main">
                    <div><strong>{e.person}</strong> <span className="hist-what">{label(e)}</span></div>
                    <div className="hist-meta">
                      {editing === e.id ? (
                        <span className="cer-edit">
                          <NameInput value={byText} onChange={setByText} options={names} placeholder="Who ropes them?" />
                          <button className="btn" disabled={busy} onClick={async () => { if (await go({ op: "setby", id: e.id, by: byText })) setEditing(null); }}>Save</button>
                          <button className="btn ghost" onClick={() => setEditing(null)}>Cancel</button>
                        </span>
                      ) : dating === e.id ? (
                        <span className="cer-edit">
                          <input type="date" value={dateText} onChange={(ev) => setDateText(ev.target.value)} />
                          <button className="btn" disabled={busy} onClick={async () => { if (await go({ op: "setdate", id: e.id, date: dateText })) setDating(null); }}>Save</button>
                          <button className="btn ghost" onClick={() => setDating(null)}>Cancel</button>
                        </span>
                      ) : (
                        <>
                          {e.action === "rope" ? "roped by " : "de-roped by "}<b>{e.by || "nobody set"}</b>
                          {" · "}<button className="link-dark" onClick={() => { setEditing(e.id); setByText(e.by || ""); }}>change</button>
                          {" · "}<button className="link-dark" onClick={() => { setDating(e.id); setDateText(e.date || ""); }}>move to another date</button>
                          {e.now && <> · has {e.now} now</>}
                        </>
                      )}
                    </div>
                    {e.warn && <div className="cer-warn">⚠ {e.warn}</div>}
                  </div>
                  <span className="hist-act">
                    <button className="btn" disabled={busy} title={d.admin ? "Applies it on the roster and checks it off" : "Checks it off"}
                            onClick={() => go({ op: "done", id: e.id, apply: true })}>{d.admin ? "Done (apply)" : "Done"}</button>
                    <button className="btn ghost" disabled={busy} onClick={() => go({ op: "remove", id: e.id })} aria-label="Take off the list">✕</button>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </section>

      <section className="card">
        <h2>Add someone</h2>
        <form onSubmit={add} className="cer-form">
          <label className="field"><span>Who?</span>
            <NameInput value={form.person} onChange={(v) => setForm({ ...form, person: v })} options={names} required />
          </label>
          <fieldset className="seg"><legend>What happens?</legend>
            <div className="seg-row">
              {[["rope", "Rope up"], ["derope", "De-rope"]].map(([k, t]) => (
                <button type="button" key={k} className={form.action === k ? "on" : ""} onClick={() => setForm({ ...form, action: k })}>{t}</button>
              ))}
            </div>
          </fieldset>
          {form.action === "rope" && (
            <label className="field"><span>Which rope?</span>
              <select value={form.rope} onChange={(e) => setForm({ ...form, rope: e.target.value })}>
                {(d.ropes || []).map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </label>
          )}
          <label className="field"><span>Who {form.action === "rope" ? "ropes" : "de-ropes"} them? <em>(optional)</em></span>
            <NameInput value={form.by} onChange={(v) => setForm({ ...form, by: v })} options={names} placeholder="Start typing a name" />
          </label>
          <label className="field"><span>Ceremony date <em>(optional)</em></span>
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </label>
          <button className="btn" disabled={busy || !form.person.trim()}>Add to the ceremony</button>
        </form>
      </section>

      {(d.suggestions || []).length > 0 && (
        <section className="card">
          <h2>Ready for a rope</h2>
          <p className="hint">Finished their requirements. Not on the list yet.</p>
          <ul className="cer-sugg">
            {d.suggestions.map((s) => (
              <li key={s.person}>
                <span><strong>{s.person}</strong>: {s.rope} rope <span className="hint-sm">({s.why})</span></span>
                <button className="link-dark" onClick={() => setForm({ ...form, person: s.person, action: "rope", rope: s.rope, by: "" })}>+ Add</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
