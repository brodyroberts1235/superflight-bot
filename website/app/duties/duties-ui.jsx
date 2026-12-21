"use client";
import { useState } from "react";
import { BotText } from "@/lib/text";
import NameInput from "../name-input";

async function call(body) {
  const r = await fetch("/api/bot/duties", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, data };
}

const ICON = { "Wolfpack Wednesday": "🐺", "IP Tour": "🧭", "IP Pickup": "🚐" };

function DutyCard({ duty, names, busy, go, message, fallback, bot }) {
  const [who, setWho] = useState("");
  const [sure, setSure] = useState(false);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(message || "");
  return (
    <section className="card duty-card">
      <header className="duty-head">
        <h2><span aria-hidden="true">{ICON[duty.name] || "📅"}</span> {duty.name}</h2>
        <span className="duty-count">{duty.people.length} {duty.people.length === 1 ? "person" : "people"}</span>
      </header>
      {duty.people.length ? (
        <ul className="duty-people">
          {duty.people.map((p) => (
            <li key={p}>
              <span>{p}</span>
              <button className="chip-x" disabled={busy} aria-label={`Take ${p} off`}
                      onClick={() => go({ op: "remove", duty: duty.name, name: p })}>✕</button>
            </li>
          ))}
        </ul>
      ) : <p className="empty">Nobody on it yet.</p>}
      <form className="duty-add" onSubmit={async (e) => {
        e.preventDefault();
        if (await go({ op: "add", duty: duty.name, name: who })) setWho("");
      }}>
        <NameInput value={who} onChange={setWho} options={names} placeholder="Add someone (start typing a name)" />
        <button className="btn" disabled={busy || !who.trim()}>Add</button>
      </form>
      {editing && (
        <form className="duty-msg" onSubmit={async (e) => {
          e.preventDefault();
          if (await go({ op: "set_message", duty: duty.name, text })) setEditing(false);
        }}>
          <label className="field"><span>What the notify DM says</span>
            <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} maxLength={1500}
                      placeholder={fallback} autoFocus />
          </label>
          <div className="duty-preview" aria-label="Preview">
            <div className="duty-preview-head">Preview: DM from {bot || "Drill Bot"}</div>
            <strong>📅 {duty.name}</strong>
            <p>{text.trim() || fallback}</p>
            <small>Everyone on {duty.name}: {duty.people.join(", ") || "…"}</small>
          </div>
          <div className="duty-msg-actions">
            <button className="btn" disabled={busy}>Save message</button>
            <button type="button" className="btn ghost" disabled={busy} onClick={() => setText(fallback)}>Use default</button>
            <button type="button" className="btn ghost" onClick={() => { setText(message || ""); setEditing(false); }}>Cancel</button>
          </div>
        </form>
      )}
      <div className="duty-actions">
        <button className="btn" disabled={busy || !duty.people.length}
                onClick={() => go({ op: "notify", duty: duty.name })}>📣 Notify everyone</button>
        {!editing && (
          <button className="btn ghost" disabled={busy} onClick={() => { setText(message || ""); setEditing(true); }}>✏️ Change notify</button>
        )}
        {sure ? (
          <>
            <button className="btn danger" disabled={busy}
                    onClick={async () => { await go({ op: "clear", duty: duty.name }); setSure(false); }}>Yes, clear it</button>
            <button className="btn ghost" onClick={() => setSure(false)}>Cancel</button>
          </>
        ) : (
          <button className="btn ghost" disabled={busy || !duty.people.length} onClick={() => setSure(true)}>Clear</button>
        )}
      </div>
    </section>
  );
}

export default function DutiesUI({ initial }) {
  const [d, setD] = useState(initial);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const team = d.team || "drill";
  const bot = d.bot_name || "Drill Bot";
  const duties = d.duties || [];
  const [rem, setRem] = useState({ duty: duties[0]?.name || "", day: "Tuesday", time: "7:00 PM" });
  const servers = d.servers || [];
  const [srv, setSrv] = useState(servers[0]?.id || "");
  const [chan, setChan] = useState(servers[0]?.suggest || "");
  const chans = servers.find((x) => x.id === srv)?.channels || [];
  const [day, setDay] = useState("");
  const [note, setNote] = useState("");
  const byDay = d.by_day || [];
  const upcoming = byDay.filter((x) => !x.past).sort((a, b) => a.date.localeCompare(b.date));
  const done = byDay.filter((x) => x.past);
  const pickServer = (id) => { setSrv(id); setChan(servers.find((x) => x.id === id)?.suggest || ""); };
  const caps = d.caps || {};
  const capOf = (n) => (n in caps ? caps[n] : (d.max || 2));   // 0 = no limit
  const noLimit = duties.filter((x) => capOf(x.name) === 0).map((x) => x.name);
  const full = duties.filter((x) => capOf(x.name) > 0 && x.people.length >= capOf(x.name)).map((x) => x.name);
  const allFull = duties.length > 0 && full.length === duties.length;

  async function go(body) {
    setBusy(true);
    const r = await call({ team, ...body });
    if (r.ok) setD(r.data);
    setRes({ ok: r.ok, text: r.data.error || r.data.message || "Done." });
    setBusy(false);
    return r.ok;
  }

  return (
    <div className="duty-wrap">
      {res && <BotText text={res.text} className={`alert ${res.ok ? "good" : "bad"}`} />}
      <div className="duty-grid">
        {duties.map((x) => <DutyCard key={x.name} duty={x} names={d.names || []} busy={busy} go={go} bot={bot}
                                     message={(d.messages || {})[x.name]} fallback={d.default_message || "You're on it this week."} />)}
      </div>

      <section className="card">
        <h2>📣 Sign-up panel</h2>
        <p className="hint">Posts a message with a button for each duty that still has room ({d.max || 2} spots each{noLimit.length ? `; ${noLimit.join(", ")}: no limit` : ""}).
          Leave <b>Which day</b> blank for this week&apos;s panel (it fills the lists above). Pick a day to post a
          sign-up for that day instead. It&apos;s kept under <b>Sign-ups by day</b> below, so you can see who did what on
          each date.</p>
          <form className="duty-panel-form" onSubmit={async (e) => { e.preventDefault(); if (await go({ op: "panel", duty: d.both, channel: chan, day, note })) { setDay(""); setNote(""); } }}>
            <label className="field"><span>Which day? (blank = this week)</span>
              <input value={day} onChange={(e) => setDay(e.target.value)} placeholder="e.g. 12/22 or Saturday" />
            </label>
            {day && (
              <label className="field"><span>Anything else? (time, where…)</span>
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Meet at 0800 at the front desk" />
              </label>
            )}
            <label className="field"><span>Server</span>
              <select value={srv} onChange={(e) => pickServer(e.target.value)} required>
                {servers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
            <label className="field"><span>Channel</span>
              <select value={chan} onChange={(e) => setChan(e.target.value)} required>
                <option value="">Pick a channel…</option>
                {chans.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}
              </select>
            </label>
            <button className="btn" disabled={busy || !chan || (!day && allFull)}>{day ? "Post sign-up for that day" : "Post sign-up panel"}</button>
          </form>
        {!day && allFull && <p className="hint-sm">This week&apos;s duties are all full. Type a day to post a sign-up for that day.</p>}
        {full.length > 0 && full.length < duties.length && (
          <p className="hint-sm">{full.join(" and ")} is already full, so it won&apos;t get a button.</p>
        )}
      </section>

      <section className="card">
        <h2>📆 Sign-ups by day</h2>
        <p className="hint">Who signed up for what on each day, from sign-ups posted for a specific day.</p>
        {!byDay.length && <p className="empty">Nothing yet. Post a sign-up with a day picked.</p>}
        {[["Coming up", upcoming], ["Done", done]].map(([h, rows]) => rows.length > 0 && (
          <div key={h}>
            <h3>{h}</h3>
            <ul className="duty-people">
              {rows.map((r) => (
                <li key={r.date}><b>{r.label}</b>{": "}
                  {r.items.map((i, n) => (
                    <span key={n}>{n ? " · " : ""}{ICON[i.slot] || ""} {i.slot}: {i.names.length ? i.names.join(", ") : "nobody"}</span>
                  ))}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="card">
        <h2>⏰ Weekly reminders</h2>
        <p className="hint">Everyone on the duty gets a DM from {bot} at this time every week.</p>
        {(d.reminders || []).length ? (
          <ul className="duty-rems">
            {d.reminders.map((r) => (
              <li key={r.id}>
                <span><strong>{r.duties.join(" + ")}</strong>: every {r.day} at {r.time}</span>
                <button className="chip-x" disabled={busy} aria-label="Remove this reminder"
                        onClick={() => go({ op: "sched_remove", duty: r.duties.length > 1 ? d.both : r.duties[0], id: r.id })}>✕</button>
              </li>
            ))}
          </ul>
        ) : <p className="empty">No reminders set.</p>}
        <form className="duty-rem-form" onSubmit={(e) => { e.preventDefault(); go({ op: "sched_add", ...rem }); }}>
          <label className="field"><span>Duty</span>
            <select value={rem.duty} onChange={(e) => setRem({ ...rem, duty: e.target.value })}>
              {duties.map((x) => <option key={x.name} value={x.name}>{x.name}</option>)}
              <option value={d.both}>Both</option>
            </select>
          </label>
          <label className="field"><span>Every</span>
            <select value={rem.day} onChange={(e) => setRem({ ...rem, day: e.target.value })}>
              {(d.days || []).map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
          <label className="field"><span>At</span>
            <input value={rem.time} onChange={(e) => setRem({ ...rem, time: e.target.value })} placeholder="7:00 PM" />
          </label>
          <button className="btn" disabled={busy || !rem.time.trim()}>Add reminder</button>
        </form>
      </section>
    </div>
  );
}
