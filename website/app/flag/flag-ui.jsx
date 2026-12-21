"use client";
import { useState } from "react";
import { BotText } from "@/lib/text";

async function call(body) {
  const r = await fetch("/api/bot/flag", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, data };
}

const RG = "RG";

export default function FlagUI({ initial }) {
  const [d, setD] = useState(initial);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [held, setHeld] = useState(null);       // tap-to-move: {day, name, from}
  const [week, setWeek] = useState("");
  const [srv, setSrv] = useState((initial.servers || [])[0]?.id || "");
  const [chan, setChan] = useState((initial.servers || [])[0]?.suggest || "");
  const [addTo, setAddTo] = useState({});
  const [wkSrv, setWkSrv] = useState((initial.servers || [])[0]?.id || "");
  const [wkChan, setWkChan] = useState("");      // day -> {name, cer, pos}
  const x = d.detail;
  const edit = d.can_edit;
  const kindOf = Object.fromEntries((d.people || []).map((p) => [p.name.toLowerCase(), p.kind]));

  async function go(body) {
    setBusy(true);
    const r = await call({ id: x?.id, ...body });
    if (r.ok) setD(r.data);
    setRes({ ok: r.ok, text: r.data.error || r.data.message || "Done." });
    setBusy(false);
    setHeld(null);
    return r.ok;
  }

  const drop = (day, to) => {
    if (!held || held.day !== day) return;
    if (held.from && held.from.cer === to.cer && held.from.pos === to.pos) { setHeld(null); return; }
    go({ op: held.from ? "move" : "add", day, name: held.name, from: held.from, to });
  };

  const chip = (day, name, from, small) => {
    const on = held && held.day === day && held.name === name && JSON.stringify(held.from) === JSON.stringify(from);
    const k = kindOf[name.toLowerCase()] || "prospect";
    return (
      <span key={`${from ? from.cer + from.pos : "free"}-${name}`}
            className={`flag-chip k-${k}${on ? " held" : ""}${small ? " small" : ""}`} draggable={edit}
            onDragStart={(e) => { e.dataTransfer.setData("text/plain", name); setHeld({ day, name, from }); }}
            onClick={(e) => {
              if (!edit) return;
              if (held && held.day === day && !on && from) { e.stopPropagation(); drop(day, from); return; }
              e.stopPropagation();
              setHeld(on ? null : { day, name, from });
            }} title={k}>
        {name}
        {edit && from && (
          <button type="button" className="flag-x" aria-label={`Take ${name} off`} disabled={busy}
                  onClick={(e) => { e.stopPropagation(); go({ op: "remove", day, name, cer: from.cer }); }}>✕</button>
        )}
      </span>
    );
  };

  const slot = (day, cer, pos, children, wide, done) => (
    <div key={pos} className={`flag-slot${wide ? " wide" : ""}${held && held.day === day ? " can-drop" : ""}${done ? " done" : ""}`}
         onDragOver={(e) => edit && e.preventDefault()}
         onDrop={(e) => { e.preventDefault(); drop(day, { cer, pos }); }}
         onClick={() => edit && held && drop(day, { cer, pos })}>
      <span className="flag-pos">{pos === RG ? "Road Guards" : pos}</span>
      <div className="flag-names">{children}</div>
    </div>
  );

  const gate = d.my_kind === "prospect" ? "signup" : "callout";
  const lst = gate;   // (prospects: their sign-ups; ropes / officers: their call-outs)
  // the days (and their sessions) this person can add to / undo right now
  const mySlots = (undo) => (x?.days || []).filter((y) => y.open[gate])
    .map((y) => ({ ...y, cers: (y.live || []).filter((c) => (y.mine[lst] || []).includes(c) === undo) }))
    .filter((y) => y.cers.length);

  return (
    <div className="flag-wrap">
      {res && <BotText text={res.text} className={`alert ${res.ok ? "good" : "bad"}`} />}

      {(d.weeks || []).length > 1 && (
        <label className="field flag-week-pick"><span>Week</span>
          <select value={x?.id || ""} onChange={(e) => { window.location.href = `/flag?id=${e.target.value}`; }}>
            {d.weeks.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
          </select>
        </label>
      )}

      {!x && <p className="card empty">No flag detail yet.{edit ? " Start one below." : ""}</p>}

      {x && d.my_kind && (
        <section className="card">
          <h2>You</h2>
          {d.my_kind === "prospect" ? (
            <DayPick label="Sign up for" days={mySlots(false)} busy={busy}
                     onGo={(slots) => go({ op: "signup", slots })} button="Sign me up" />
          ) : (
            <DayPick label="Call out of" days={mySlots(false)} busy={busy}
                     onGo={(slots) => go({ op: "callout", slots })} button="Call out" danger />
          )}
          <DayPick label={d.my_kind === "prospect" ? "Take me off" : "Undo a call-out for"}
                   days={mySlots(true)} busy={busy}
                   onGo={(slots) => go({ op: "undo", slots })} button="Undo" />
          <p className="hint-sm">{d.my_kind === "prospect" ? "You can sign up or drop a day until that ceremony starts."
            : "Call-outs close the night before (if something comes up after that, tell a Drill officer)."}</p>
        </section>
      )}

      {x && (
        <>
          <div className="flag-head">
            <h2>{x.label}</h2>
            {edit && <button className="btn ghost" disabled={busy} onClick={() => go({ op: "fill" })}>Fill empty spots</button>}
          </div>
          {edit && <p className="hint-sm">Drag a name onto a spot (or tap a name, then tap a spot). Dropping on a filled spot
            swaps them. ✕ takes someone off that ceremony for the day.</p>}
          {x.days.map((day) => (
            <section key={day.date} className={`card flag-day${day.past ? " past" : ""}`}>
              <h3>{day.label}{day.past ? " (done)" : ""}</h3>
              <div className="flag-cers">
                {day.cers.map((cer) => {
                  const ps = d.cers[cer];
                  const b = day.board[cer];
                  const done = day.over.includes(cer);
                  return (
                    <div key={cer} className="flag-cer">
                      <h4>{cer}{done ? " ✔️ (started, changes are just for the record)" : ""}</h4>
                      {ps.map((p) => slot(day.date, cer, p,
                        b[p] ? chip(day.date, b[p], { cer, pos: p }) : <em className="flag-empty">empty</em>, false, done))}
                      {slot(day.date, cer, RG, <>
                        <small className="flag-count">{b[RG].length}/{d.rg}</small>
                        {b[RG].map((n) => chip(day.date, n, { cer, pos: RG }, true))}
                      </>, true, done)}
                      {edit && !done && (day.free[cer] || []).length > 0 && (
                        <div className="flag-bench">
                          <span className="flag-pos">Not placed</span>
                          {day.free[cer].map((n) => chip(day.date, n, null, true))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              {day.cers.filter((c) => (day.callouts[c] || []).length).map((c) => (
                <p key={c} className="hint-sm">Called out of {c}: {day.callouts[c].join(", ")}</p>
              ))}
              {edit && (
                <form className="flag-add" onSubmit={(e) => {
                  e.preventDefault();
                  const a = addTo[day.date] || {};
                  go({ op: "add", day: day.date, name: a.name, to: { cer: a.cer || day.cers[0], pos: a.pos || RG } });
                }}>
                  <input list="flag-people" placeholder="Add someone…" value={(addTo[day.date] || {}).name || ""}
                         onChange={(e) => setAddTo({ ...addTo, [day.date]: { ...(addTo[day.date] || {}), name: e.target.value } })} required />
                  <select value={(addTo[day.date] || {}).cer || day.cers[0]}
                          onChange={(e) => setAddTo({ ...addTo, [day.date]: { ...(addTo[day.date] || {}), cer: e.target.value, pos: RG } })}>
                    {day.cers.map((c) => <option key={c}>{c}</option>)}
                  </select>
                  <select value={(addTo[day.date] || {}).pos || RG}
                          onChange={(e) => setAddTo({ ...addTo, [day.date]: { ...(addTo[day.date] || {}), pos: e.target.value } })}>
                    <option value={RG}>Road Guard</option>
                    {d.cers[(addTo[day.date] || {}).cer || day.cers[0]].map((p) => <option key={p}>{p}</option>)}
                  </select>
                  <button className="btn" disabled={busy}>Add</button>
                </form>
              )}
            </section>
          ))}
          <datalist id="flag-people">{(d.people || []).map((p) => <option key={p.name} value={p.name} />)}</datalist>
        </>
      )}

      {edit && (
        <section className="card">
          <h2>Post the flag detail sign-up panel</h2>
          <p className="hint-sm">A standing message in Discord, separate from weekly duties: Post flag detail duties,
            Sign up (prospects), Call out (ropes / officers), Undo, My spots, for the current week.</p>
          <form className="duty-panel-form" onSubmit={(e) => { e.preventDefault(); go({ op: "panel", channel: chan }); }}>
            <label className="field"><span>Server</span>
              <select value={srv} onChange={(e) => { setSrv(e.target.value); setChan((d.servers || []).find((s) => s.id === e.target.value)?.suggest || ""); }}>
                {(d.servers || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label className="field"><span>Channel</span>
              <select value={chan} onChange={(e) => setChan(e.target.value)} required>
                <option value="">Pick a channel</option>
                {((d.servers || []).find((s) => s.id === srv)?.channels || []).map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}
              </select>
            </label>
            <button className="btn" disabled={busy || !chan}>Post the panel</button>
          </form>
        </section>
      )}

      {edit && (
        <section className="card">
          <h2>Start a flag detail week</h2>
          <form className="duty-panel-form" onSubmit={async (e) => {
            e.preventDefault();
            if (await go({ op: "create", week, channel: wkChan })) setWeek("");
          }}>
            <label className="field"><span>Which week? (any day in it)</span>
              <input value={week} onChange={(e) => setWeek(e.target.value)} placeholder="e.g. 12/7 or next week" required />
            </label>
            <p className="hint-sm">The flag detail sign-up panel(s) in Discord switch to the new week by themselves.</p>
            <label className="field"><span>Server</span>
              <select value={wkSrv} onChange={(e) => { setWkSrv(e.target.value); setWkChan(""); }}>
                {(d.servers || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label className="field"><span>Also post that week as its own message (optional)</span>
              <select value={wkChan} onChange={(e) => setWkChan(e.target.value)}>
                <option value="">No, just the panel(s)</option>
                {((d.servers || []).find((s) => s.id === wkSrv)?.channels || []).map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}
              </select>
            </label>
            <button className="btn" disabled={busy}>Start it</button>
          </form>
        </section>
      )}
    </div>
  );
}

function DayPick({ label, days, onGo, button, busy, danger }) {
  const [on, setOn] = useState([]);
  const [cer, setCer] = useState("*");
  if (!days.length) return null;
  const flip = (dd) => setOn(on.includes(dd) ? on.filter((x) => x !== dd) : [...on, dd]);
  const picked = days.filter((y) => on.includes(y.date));
  const cers = [...new Set(picked.flatMap((y) => y.cers))];
  const want = cers.length === 1 ? cers[0] : cer;
  const slots = picked.flatMap((y) => y.cers.filter((c) => want === "*" || c === want).map((c) => `${y.date}|${c}`));
  return (
    <div className="flag-daypick">
      <span>{label}:</span>
      {days.map((y) => (
        <button type="button" key={y.date} className={`chip${on.includes(y.date) ? " on" : ""}`} onClick={() => flip(y.date)}>
          <span className="chip-box">{on.includes(y.date) ? "✓" : ""}</span><span className="chip-text">{y.label}</span>
        </button>
      ))}
      {cers.length > 1 && (
        <select value={cer} onChange={(e) => setCer(e.target.value)} aria-label="Which session?">
          <option value="*">Both (Reveille and Retreat)</option>
          {cers.map((c) => <option key={c} value={c}>{c} only</option>)}
        </select>
      )}
      {cers.length === 1 && <span className="hint-sm">({cers[0]})</span>}
      <button type="button" className={`btn${danger ? " danger" : ""}`} disabled={busy || !slots.length}
              onClick={async () => { if (await onGo(slots)) { setOn([]); setCer("*"); } }}>{button}</button>
    </div>
  );
}
