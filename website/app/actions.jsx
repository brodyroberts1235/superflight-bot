"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { BotText } from "@/lib/text";

async function send(action, body) {
  const r = await fetch(`/api/bot/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  let data = {};
  try {
    data = await r.json();
  } catch {}
  return { ok: r.ok, text: data.error || (data.messages || []).join("\n") || (r.ok ? "Done." : "Something went wrong.") };
}

function Result({ res }) {
  if (!res) return null;
  return <BotText text={res.text} className={`alert ${res.ok ? "good" : "bad"}`} />;
}

// a row of buttons that act like one dropdown (easier to tap than a select)
function Choice({ label, value, options, onChange }) {
  return (
    <fieldset className="seg">
      <legend>{label}</legend>
      <div className="seg-row">
        {options.map(([v, text, sub]) => (
          <button type="button" key={v} className={v === value ? "on" : ""} aria-pressed={v === value} onClick={() => onChange(v)}>
            <span>{text}</span>
            {sub && <small>{sub}</small>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const short = (label) => label.replace(/\/\d{4}$/, ""); // 'Thursday 11/19/2026' -> 'Thursday 11/19'

function SkipCard({ me }) {
  const router = useRouter();
  const days = [["today", me.days.today], ["tomorrow", me.days.tomorrow]].filter(([, d]) => d);
  const [day, setDay] = useState(days[0]?.[0] || "today");
  const [session, setSession] = useState("Both");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [why, setWhy] = useState("");
  const d = me.days[day];
  const what = session === "Both" ? "Morning and Afternoon" : session;
  const pickDay = (v) => { setDay(v); setConfirm(false); setRes(null); };
  const pickSess = (v) => { setSession(v); setConfirm(false); setRes(null); };

  async function go() {
    setBusy(true);
    setRes(null);
    setRes(await send("skip", { day, date: d.iso, session, reason: why.trim() }));
    setWhy("");
    setBusy(false);
    setConfirm(false);
    router.refresh();
  }

  return (
    <section className="card">
      <h2>Can&apos;t make it?</h2>
      <p className="hint">You come out of your spot and it&apos;s filled. After the roster is posted it counts as a late call-out.</p>
      <Choice label="Day" value={day} onChange={pickDay}
              options={days.map(([k, v]) => [k, k === "today" ? "Today's roster" : "Tomorrow", short(v.label)])} />
      <Choice label="Session" value={session} onChange={pickSess}
              options={[["Morning", "Morning"], ["Afternoon", "Afternoon"], ["Both", "Both"]]} />
      <label className="field">
        <span>Calling out late? Ask to be excused <em>(optional)</em></span>
        <textarea value={why} onChange={(e) => setWhy(e.target.value)} rows={2}
                  placeholder="Why: Superflight Admin decides. Only used if the roster's already posted." />
      </label>
      {!confirm ? (
        <button className="btn danger full" onClick={() => setConfirm(true)} disabled={!d}>Skip {short(d?.label || "")}…</button>
      ) : (
        <div className="confirm" role="alertdialog" aria-label="Confirm skip">
          <p>Skip <strong>{me.name}</strong> for <strong>{short(d.label)} · {what}</strong>?</p>
          <div className="row">
            <button className="btn danger" onClick={go} disabled={busy}>{busy ? "Working…" : "Yes, skip me"}</button>
            <button className="btn ghost" onClick={() => setConfirm(false)} disabled={busy}>Cancel</button>
          </div>
        </div>
      )}
      <Result res={res} />
    </section>
  );
}

function StatusCard({ me }) {
  const router = useRouter();
  const good = me.statuses[0];
  const [status, setStatus] = useState(good);
  const [when, setWhen] = useState(me.whens[0]);
  const [until, setUntil] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const isGood = status === good;

  async function go(e) {
    e.preventDefault();
    setBusy(true);
    setRes(null);
    setRes(await send("status", { status, when, until }));
    setBusy(false);
    router.refresh();
  }

  return (
    <section className="card">
      <h2>Status</h2>
      <p className="hint">AFI, Waiver, CQ… keeps you off the roster until it&apos;s set back to Good.</p>
      <form onSubmit={go}>
        <label className="field">
          <span>Status</span>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setRes(null); }}>
            {me.statuses.map((s) => <option key={s} value={s}>{s === good ? `${s} (I can march)` : s}</option>)}
          </select>
        </label>
        {!isGood && (
          <>
            <Choice label="When" value={when} onChange={setWhen}
                    options={me.whens.map((w) => [w, w.replace(" sessions", "").replace(" only", "")])} />
            <label className="field">
              <span>Until <em>(optional)</em></span>
              <input value={until} onChange={(e) => setUntil(e.target.value)} placeholder="e.g. 11/25 (blank = until set back)"
                     inputMode="numeric" />
            </label>
          </>
        )}
        <button className="btn full" disabled={busy}>{busy ? "Working…" : isGood ? "Set me back to Good" : `Set ${status}`}</button>
      </form>
      <Result res={res} />
    </section>
  );
}

function CheckinCard({ me }) {
  const [eid, setEid] = useState(me.checkins[0]?.eid || "");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const ev = me.checkins.find((c) => c.eid === eid) || me.checkins[0];

  async function go(e) {
    e.preventDefault();
    setBusy(true);
    setRes(await send("checkin", { eid: ev.eid, code }));
    setBusy(false);
    setCode("");
  }

  return (
    <section className="card live">
      <p className="kicker live-dot">Check-in open</p>
      <h2>{ev.label}</h2>
      <p className="hint">Late after {ev.late} · closes at {ev.end}</p>
      <form onSubmit={go} className="checkin">
        {me.checkins.length > 1 && (
          <label className="field">
            <span>Event</span>
            <select value={ev.eid} onChange={(e) => setEid(e.target.value)}>
              {me.checkins.map((c) => <option key={c.eid} value={c.eid}>{c.label}</option>)}
            </select>
          </label>
        )}
        <label className="field">
          <span>Event code</span>
          <input className="code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
                 inputMode="numeric" autoComplete="one-time-code" placeholder="0000" aria-label="4-digit event code" required />
        </label>
        <button className="btn full" disabled={busy || code.length !== 4}>{busy ? "Checking…" : "Check in"}</button>
      </form>
      <Result res={res} />
    </section>
  );
}

export default function Actions({ me, only }) {
  if (only === "checkin") return <CheckinCard me={me} />;
  return (
    <div className="grid">
      <SkipCard me={me} />
      <StatusCard me={me} />
    </div>
  );
}
