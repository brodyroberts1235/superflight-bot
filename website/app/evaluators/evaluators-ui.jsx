"use client";
import { Fragment, useRef, useState } from "react";
import { BotText } from "@/lib/text";
import NameInput from "../name-input";

async function call(body) {
  const r = await fetch("/api/bot/evaluators", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, data, text: data.error || (data.messages || []).join("\n") || (r.ok ? "Done." : "Something went wrong.") };
}

// the Morning / Afternoon box text -> a color
const tone = (s) => {
  const t = (s || "").toLowerCase();
  if (!t) return "";
  if (t.startsWith("marching") || t === "good") return "good";   // free to be picked / marching
  if (t.startsWith("evaluating")) return "warn";                 // already evaluating
  return "bad";                                                   // not on roster, skipping, or a Status (SIA, AFI...)
};

export default function EvaluatorsUI({ initial, names }) {
  const [saved, setSaved] = useState(initial);
  const [list, setList] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [drag, setDrag] = useState(null); // index of the row being dragged
  const [add, setAdd] = useState("");
  const [sure, setSure] = useState(null); // name waiting for "Yes, remove"
  const rows = useRef([]);
  const sig = (l) => l.map((e) => `${e.priority ? "*" : ""}${e.name}`).join("|");
  const dirty = sig(list) !== sig(saved);
  // Priority evaluators always sit at the top (in the order they're picked); everyone else is picked at random
  const sorted = (l) => [...l.filter((e) => e.priority), ...l.filter((e) => !e.priority)];
  const nPri = list.filter((e) => e.priority).length;

  const move = (from, to) => {
    if (to < 0 || to >= list.length || from === to) return from;
    const next = [...list];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    // dropped among the Priority names = Priority; among the random ones = not (it takes the status of the name
    // just above it - at the very top, of the name below)
    const at = next.indexOf(it), above = next[at - 1], below = next[at + 1];
    const pri = above ? !!above.priority : below ? !!below.priority : !!it.priority;
    const fixed = sorted(next.map((e) => (e === it ? { ...e, priority: pri } : e)));
    setList(fixed);
    setRes(null);
    return fixed.findIndex((e) => e.name === it.name);
  };
  const togglePri = (i) => {
    const it = list[i];
    const rest = list.filter((_, j) => j !== i);
    const pri = rest.filter((e) => e.priority), others = rest.filter((e) => !e.priority);
    // made Priority: goes to the bottom of the Priority list; taken off: back with the random ones
    setList(it.priority ? [...pri, { ...it, priority: false }, ...others] : [...pri, { ...it, priority: true }, ...others]);
    setRes(null);
  };

  // pointer drag (mouse and phones): hold the handle, move over another row, let go
  function onDown(e, i) {
    e.preventDefault();
    setDrag(i);
  }
  function onMove(e) {
    if (drag === null) return;
    const y = e.clientY;
    let to = drag;
    rows.current.forEach((el, j) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (y > r.top && y < r.bottom) to = j;
    });
    if (to !== drag) setDrag(move(drag, to));
  }
  const onUp = () => setDrag(null);

  const apply = (r) => {
    if (r.data.evaluators) {
      setSaved(r.data.evaluators);
      setList(r.data.evaluators);
    }
    setRes(r);
  };

  async function save() {
    setBusy(true);
    apply(await call({ order: list.map((e) => e.name), priority: list.filter((e) => e.priority).map((e) => e.name) }));
    setBusy(false);
  }
  async function addOne(e) {
    e.preventDefault();
    if (!add.trim()) return;
    setBusy(true);
    apply(await call({ add: add.trim() }));
    setAdd("");
    setBusy(false);
  }
  async function removeOne(name) {
    setBusy(true);
    apply(await call({ remove: name }));
    setSure(null);
    setBusy(false);
  }

  return (
    <div className="ev-wrap">
      <section className="card ev-card">
        <ol className="ev-list" onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={onUp}>
          <li className="ev-sep">⭐ Priority: picked first, in this order {nPri === 0 && <em>(nobody yet, tap ☆ on a name)</em>}</li>
          {list.map((e, i) => (
            <Fragment key={e.name}>
            {i === nPri && <li key="sep2" className="ev-sep">🎲 Everyone else: picked in a random order</li>}
            <li key={e.name} ref={(el) => (rows.current[i] = el)} className={`ev-row${drag === i ? " dragging" : ""}`}>
              <button className="ev-handle" aria-label={`Drag ${e.name}`} onPointerDown={(ev) => onDown(ev, i)} type="button">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <circle cx="9" cy="6" r="1.7" /><circle cx="15" cy="6" r="1.7" /><circle cx="9" cy="12" r="1.7" />
                  <circle cx="15" cy="12" r="1.7" /><circle cx="9" cy="18" r="1.7" /><circle cx="15" cy="18" r="1.7" />
                </svg>
              </button>
              <button type="button" className={`ev-star${e.priority ? " on" : ""}`} onClick={() => togglePri(i)}
                      title={e.priority ? "Take off Priority" : "Make Priority"} aria-pressed={!!e.priority}
                      aria-label={`${e.priority ? "Take off" : "Make"} Priority: ${e.name}`}>{e.priority ? "★" : "☆"}</button>
              <span className="ev-rank">{e.priority ? i + 1 : "🎲"}</span>
              <span className="ev-name">{e.name}</span>
              <span className="ev-status">
                {e.morning && <span className={`pill ${tone(e.morning)}`} title="Morning">AM · {e.morning}</span>}
                {e.afternoon && <span className={`pill ${tone(e.afternoon)}`} title="Afternoon">PM · {e.afternoon}</span>}
              </span>
              {sure === e.name ? (
                <span className="ev-arrows">
                  <button type="button" className="btn danger ev-yes" onClick={() => removeOne(e.name)} disabled={busy}>
                    {busy ? "…" : "Yes, remove"}
                  </button>
                  <button type="button" onClick={() => setSure(null)} aria-label="Cancel">✕</button>
                </span>
              ) : (
                <span className="ev-arrows">
                  <button type="button" onClick={() => move(i, 0)} disabled={i === 0} title="To the top" aria-label="To the top">⤒</button>
                  <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Move up">▲</button>
                  <button type="button" onClick={() => move(i, i + 1)} disabled={i === list.length - 1} aria-label="Move down">▼</button>
                  <button type="button" className="ev-x" disabled={busy || dirty}
                          onClick={() => setSure(e.name)}
                          title={dirty ? "Save your order first" : "Take off the Evaluators list"} aria-label={`Remove ${e.name}`}>🗑</button>
                </span>
              )}
            </li>
            </Fragment>
          ))}
          {!list.length && <li className="empty">Nobody is on the Evaluators list yet.</li>}
        </ol>
        <div className="ev-bar">
          <button className="btn" onClick={save} disabled={!dirty || busy}>{busy ? "Saving…" : "Save"}</button>
          {dirty && (
            <button className="btn ghost" onClick={() => { setList(saved); setRes(null); }} disabled={busy}>Undo changes</button>
          )}
          {dirty && <span className="hint-sm">Not saved yet</span>}
        </div>
        {res && <BotText text={res.text} className={`alert ${res.ok ? "good" : "bad"}`} />}
      </section>

      <section className="card ev-add">
        <h2>Add an evaluator</h2>
        <p className="hint">They go at the bottom. Then drag them where they belong.</p>
        <form onSubmit={addOne} className="row">
          <NameInput value={add} onChange={setAdd} options={names} style={{ flex: 1, minWidth: 160 }} />
          <button className="btn" disabled={busy || !add.trim() || dirty}>Add</button>
        </form>
        {dirty && <p className="hint-sm">Save your order first.</p>}
      </section>
    </div>
  );
}
