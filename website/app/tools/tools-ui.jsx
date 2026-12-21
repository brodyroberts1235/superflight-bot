"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BotText } from "@/lib/text";
import NameInput from "../name-input";

const GROUP_ORDER = ["Teams", "Events", "People", "Roster", "Evals", "Drill team", "AL team", "Announcements", "Troll", "Settings"];
const GROUP_ICON = { Teams: "🤝", Events: "📅", People: "👤", Roster: "📋", Evals: "✅", "Drill team": "🎖️", "AL team": "🐺", Announcements: "📣", Troll: "😈", Settings: "⚙️" };
const icon = (g) => GROUP_ICON[g] || "🛠️";

// several people at once: type a name, pick it - it becomes a chip (✕ takes it off). The answer is 'A, B, C'.
function PeoplePicker({ f, value, onChange, names }) {
  const [typed, setTyped] = useState("");
  const picked = String(value || "").split(",").map((x) => x.trim()).filter(Boolean);
  const pool = (f.options && f.options.length ? f.options : names).filter((n) => !picked.includes(n));
  const addOne = (n) => {
    const name = (n || "").trim();
    if (!name || picked.some((p) => p.toLowerCase() === name.toLowerCase())) return setTyped("");
    onChange([...picked, name].join(", "));
    setTyped("");
  };
  return (
    <div className="field people">
      <span>{f.label}{picked.length > 0 && <em> · {picked.length} picked</em>}</span>
      {picked.length > 0 && (
        <div className="chips-row">
          {picked.map((p) => (
            <span key={p} className="pchip">
              {p}
              <button type="button" aria-label={`Take ${p} off`} onClick={() => onChange(picked.filter((x) => x !== p).join(", "))}>✕</button>
            </span>
          ))}
          <button type="button" className="link-dark" onClick={() => onChange("")}>Clear all</button>
        </div>
      )}
      <NameInput value={typed} onChange={(v) => {
        // picking from the list (an exact name) adds it straight away
        if (pool.includes(v)) addOne(v); else setTyped(v);
      }} options={pool} placeholder={picked.length ? "Add another…" : "Start typing a name"} />
      {f.options && f.options.length > 0 && picked.length < f.options.length && (
        <button type="button" className="link-dark add-all" onClick={() => onChange(f.options.join(", "))}>
          + Add everyone ({f.options.length})
        </button>
      )}
    </div>
  );
}

// (12/3) 'each': one dropdown next to every choice ticked in another (multi) field - e.g. the officer who passed EACH
// requirement. The answer is JSON {choice: pick}. optionsBy = each choice's own options; else f.options for all.
function EachField({ f, value, onChange, vals, names }) {
  // the requirement's own copy of the old picker (officer chips / signer buttons), labeled with that requirement
  const picks = String(vals[f.dependsOn] || "").split(",").map((x) => x.trim()).filter(Boolean);
  let cur = {};
  try { cur = value ? JSON.parse(value) : {}; } catch { cur = {}; }
  const set = (q, o) => {
    const next = {};
    picks.forEach((p) => { const x = p === q ? o : cur[p]; if (x) next[p] = x; });
    onChange(Object.keys(next).length ? JSON.stringify(next) : "");
  };
  if (!picks.length) return <small className="hint-sm each-wait">{f.label}: tick the requirement(s) first</small>;
  return (
    <>
      {picks.map((q) => {
        const opts = (f.optionsBy ? f.optionsBy[q] : f.options) || [];
        const row = { key: `${f.key}--${q}`, kind: f.eachKind || "select", options: opts, required: f.required,
                      label: (f.rowLabel || "Who passed {req}?").replace("{req}", q), default: "",
                      help: opts.length || f.eachKind === "text" ? "" : "Nobody can sign this one off" };
        return <Field key={q} f={row} value={cur[q] || ""} onChange={(v) => set(q, v)} vals={vals} names={names} />;
      })}
    </>
  );
}

function Field({ f: field, value, onChange, vals = {}, names = [] }) {
  if (field.kind === "each") return <EachField f={field} value={value} onChange={onChange} vals={vals} names={names} />;
  // a dropdown whose choices depend on another answer (the channels of the server picked above)
  // intersect: the other answer is several picks ('A, B') - only the choices that work for ALL of them
  // (e.g. only the people who can sign off every requirement ticked)
  let f = field;
  if (field.dependsOn) {
    const by = field.optionsBy || {};
    if (field.intersect) {
      const picks = String(vals[field.dependsOn] || "").split(",").map((x) => x.trim()).filter(Boolean);
      const lists = picks.map((p) => by[p] || []);
      const opts = lists.length ? lists.reduce((a, b) => a.filter((x) => b.includes(x))) : [];
      f = { ...field, options: opts,
            help: !picks.length ? "Tick the requirement(s) first" : !opts.length ? "Nobody can sign off all of those together. Record them separately" : field.help };
    } else if (Array.isArray(field.dependsOn)) {
      // several answers together (a name AND a date): the key is 'name|date', lowercased; a blank date = all of theirs
      const parts = field.dependsOn.map((k) => String(vals[k] || "").trim().toLowerCase());
      const opts = parts[0] ? (by[parts.join("|")] || []) : [];
      f = { ...field, options: opts,
            help: !parts[0] ? (field.waitHelp || "Fill in the boxes above first") : !opts.length ? (field.emptyHelp || "Nothing found") : field.help };
    } else {
      f = { ...field, options: by[vals[field.dependsOn]] || [] };
    }
  }
  const common = { id: `f-${f.key}`, value, onChange: (e) => onChange(e.target.value), required: f.required };
  let input;
  if (f.kind === "multi") {
    const on = new Set(String(value || "").split(",").map((x) => x.trim()).filter(Boolean));
    const flip = (o) => { const n = new Set(on); n.has(o) ? n.delete(o) : n.add(o); onChange(f.options.filter((x) => n.has(x)).join(", ")); };
    // a grid of tick-boxes: each choice gets room for its whole name, and what's picked is plain to see
    const btn = (o) => (
      <button type="button" key={o} className={`chip${on.has(o) ? " on" : ""}`} aria-pressed={on.has(o)} onClick={() => flip(o)}>
        <span className="chip-box" aria-hidden="true">{on.has(o) ? "✓" : ""}</span>
        <span className="chip-text">{o}</span>
      </button>
    );
    // groups: the choices under headings (AL requirements by the rope they're for)
    const groups = (f.groups || []).map(([g, opts]) => [g, opts.filter((o) => f.options.includes(o))]).filter(([, o]) => o.length);
    const rope = (g) => (/red/i.test(g) ? "red" : /yellow/i.test(g) ? "yellow" : /green/i.test(g) ? "green" : /clear/i.test(g) ? "clear" : "");
    const count = on.size;
    return (
      <fieldset className="seg chip-field">
        <legend>{f.label}{!f.required && <em> (optional)</em>}
          {count > 0 && <span className="chip-count">{count} picked</span>}</legend>
        {groups.length ? groups.map(([g, opts]) => (
          <div key={g} className={`chip-group ${rope(g)}`}>
            <div className="chip-group-head">{g}</div>
            <div className="chip-grid">{opts.map(btn)}</div>
          </div>
        )) : <div className="chip-grid">{f.options.map(btn)}</div>}
        {f.required && <input className="seg-req" tabIndex={-1} aria-hidden="true" value={count ? "x" : ""} required
                              onChange={() => {}} />}
        {f.help && <small className="hint-sm">{f.help}</small>}
      </fieldset>
    );
  }
  if (f.kind === "names") return <PeoplePicker f={f} value={value} onChange={onChange} names={names} />;
  // a short choice (Morning / Afternoon, Excused / Unexcused, Add / Remove...): one tap on a button, not a dropdown
  if (f.kind === "select" && !(f.groups && f.groups.length) && f.options.length >= 2 && f.options.length <= 4
      && f.options.every((o) => String(o).length <= 34)) {
    return (
      <fieldset className="seg seg-pick">
        <legend>{f.label}{!f.required && <em> (optional)</em>}</legend>
        <div className="seg-row">
          {f.options.map((o) => (
            <button type="button" key={o} className={value === o ? "on" : ""} aria-pressed={value === o}
                    onClick={() => onChange(value === o && !f.required ? "" : o)}>{o}</button>
          ))}
        </div>
        {/* (keeps the browser's 'fill this in' check for a required choice) */}
        {f.required && <input className="seg-req" tabIndex={-1} aria-hidden="true" value={value || ""} required
                              onChange={() => {}} />}
        {f.help && <small className="hint-sm">{f.help}</small>}
      </fieldset>
    );
  }
  if (f.kind === "select") {
    input = (
      <select {...common}>
        {!f.default && <option value="">Pick one…</option>}
        {f.groups && f.groups.length
          ? f.groups.map(([g, opts]) => (
              <optgroup key={g} label={g}>
                {opts.filter((o) => f.options.includes(o)).map((o) => <option key={o} value={o}>{o}</option>)}
              </optgroup>
            ))
          : f.options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  } else if (f.kind === "date") {
    input = <input {...common} type="date" />;
  } else if (f.kind === "textarea") {
    input = <textarea {...common} rows={4} />;
  } else if (f.kind === "name" || f.kind === "discord") {
    // autofill: roster names - or, for a Discord account, the server's members (username, with their display name)
    input = <NameInput id={`f-${f.key}`} value={value} onChange={onChange} required={f.required}
                       options={f.kind === "discord" ? f.options : names} labels={f.labels || {}}
                       placeholder={f.kind === "discord" ? "Start typing their Discord name" : "Start typing a name"} />;
  } else {
    input = <input {...common} list={f.kind === "name" ? "roster-names" : undefined} autoComplete="off"
                   placeholder={f.kind === "name" ? "Start typing a name" : f.help || ""} />;
  }
  return (
    <label className="field" htmlFor={`f-${f.key}`}>
      <span>{f.label}{!f.required && <em> (optional)</em>}</span>
      {input}
      {f.help && f.kind !== "text" && <small className="hint-sm">{f.help}</small>}
    </label>
  );
}

function ToolForm({ tool, onClose, names }) {
  const [vals, setVals] = useState(Object.fromEntries(tool.fields.map((f) => [f.key, f.default || ""])));
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [res, setRes] = useState(null);

  async function run(e) {
    e.preventDefault();
    if (tool.confirm && !sure) {
      setSure(true);
      return;
    }
    setBusy(true);
    setRes(null);
    try {
      const r = await fetch("/api/bot/tool", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: tool.id, values: vals }),
      });
      const data = await r.json().catch(() => ({}));
      setRes({ ok: r.ok, text: data.error || (data.messages || []).join("\n") || (r.ok ? "Done." : "Something went wrong.") });
    } catch {
      setRes({ ok: false, text: "Couldn't reach the Roster Bot, try again." });
    }
    setBusy(false);
    setSure(false);
    // the answer shows at the top of the card - bring it into view
    requestAnimationFrame(() => document.querySelector(".tool-open")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  return (
    <>
    <button className="back" onClick={onClose} type="button">← All tools</button>
    <section className="card tool-open">
      <div className="tool-head">
        <span className="group-icon" aria-hidden>{icon(tool.group)}</span>
        <div>
          <h2>{tool.title}</h2>
          <p>{tool.desc}</p>
        </div>
      </div>
      <div className="tool-body">
      {res && <BotText text={res.text} className={`alert ${res.ok ? "good" : "bad"} tool-result`} />}
      <form onSubmit={run}>
        <div className="tool-fields">
          {tool.fields.map((f) => (
            <Field key={f.key} f={f} value={vals[f.key]} vals={vals} names={names} onChange={(v) => {
              const next = { ...vals, [f.key]: v };
              // a new server: its channel list is different - start the channel over
              tool.fields.forEach((x) => { if (x.kind === "each") return; if (x.dependsOn === f.key || (Array.isArray(x.dependsOn) && x.dependsOn.includes(f.key))) next[x.key] = ""; });
              setVals(next);
              setSure(false);
            }} />
          ))}
        </div>
        {sure ? (
          <div className="confirm">
            <p><strong>{tool.confirm}</strong></p>
            <div className="row">
              <button className="btn danger" disabled={busy}>{busy ? "Working…" : "Yes, do it"}</button>
              <button className="btn ghost" type="button" onClick={() => setSure(false)} disabled={busy}>Cancel</button>
            </div>
          </div>
        ) : (
          <button className="btn tool-go" disabled={busy}>{busy ? "Working…" : tool.title}</button>
        )}
      </form>
      </div>
    </section>
    </>
  );
}

function Tile({ t, pinned, onPin, onOpen }) {
  const body = (
    <>
      <strong>{t.title}</strong>
      <span>{t.desc}</span>
    </>
  );
  return (
    <div className={`tool-wrap${pinned ? " pinned" : ""}`}>
      {t.href ? (
        <Link className="tool" href={t.href} style={{ textDecoration: "none" }}>{body}</Link>
      ) : (
        <button className="tool" onClick={onOpen}>{body}</button>
      )}
      <button type="button" className="pin" onClick={onPin} aria-pressed={pinned}
              title={pinned ? "Unpin" : "Pin to the top"} aria-label={`${pinned ? "Unpin" : "Pin"} ${t.title}`}>
        {pinned ? "★" : "☆"}
      </button>
    </div>
  );
}

export default function ToolsUI({ tools, names, pins: startPins = [] }) {
  // the open tool lives in the address (/tools?tool=skip): clicking the Tools / Drill team tab - or Back - goes
  // straight back to the list of tools
  const path = usePathname();
  const open = useSearchParams().get("tool");
  const setOpen = (id) => {
    // (the browser's own history: the page already has every tool, so nothing is fetched again)
    window.history.pushState(null, "", id ? `${path}?tool=${encodeURIComponent(id)}` : path);
    if (id) window.scrollTo({ top: 0 });
  };
  const [q, setQ] = useState("");
  const [pins, setPins] = useState(startPins);
  const groups = useMemo(() => {
    // every word typed must match the title, description, group or the Discord command (like "/roster link")
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const shown = tools.filter((t) => {
      const hay = `${t.title} ${t.desc} ${t.group} ${t.keywords || ""}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    const by = {};
    for (const t of shown) (by[t.group] ||= []).push(t);
    const out = Object.entries(by).sort(([a], [b]) => GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b));
    const pinned = pins.map((id) => shown.find((t) => t.id === id)).filter(Boolean);
    return pinned.length ? [["Pinned", pinned], ...out] : out;
  }, [tools, q, pins]);
  const current = tools.find((t) => t.id === open);
  // tools that open a whole page (Ceremony, Duties, Flag...): also listed up top so they're easy to find
  const pages = tools.filter((t) => t.href);
  const anchor = (g) => `g-${g.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  // saved on the bot's server for this Discord account - there every time you sign in, on any device
  async function togglePin(id) {
    const on = !pins.includes(id);
    const before = pins;
    setPins(on ? [...pins, id] : pins.filter((x) => x !== id));
    try {
      const r = await fetch("/api/bot/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, on }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error();
      if (Array.isArray(data.pins)) setPins(data.pins);
    } catch {
      setPins(before);
    }
  }

  return (
    <>
      <datalist id="roster-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
      {current ? (
        <ToolForm key={current.id} tool={current} names={names} onClose={() => setOpen(null)} />
      ) : (
        <>
          <div className="tool-search">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
              <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
            </svg>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tools, or a command like /roster link" aria-label="Search tools" />
          </div>
          {!q && pages.length > 0 && (
            <nav className="page-links" aria-label="Full pages">
              {pages.map((t) => (
                <Link key={t.id} href={t.href} className="page-link">
                  <span aria-hidden>{icon(t.group)}</span>{t.title}<span className="arrow" aria-hidden>→</span>
                </Link>
              ))}
            </nav>
          )}
          {!q && groups.length > 2 && (
            <nav className="jump" aria-label="Jump to a section">
              {groups.map(([g, list]) => (
                <a key={g} href={`#${anchor(g)}`}>{g} <span className="count">{list.length}</span></a>
              ))}
            </nav>
          )}
          {groups.map(([g, list]) => (
            <section key={g} id={anchor(g)} className={`block${g === "Pinned" ? " pinned-block" : ""}`}>
              <div className="group-head">
                <span className="group-icon" aria-hidden>{g === "Pinned" ? "★" : icon(g)}</span>
                <h2>{g}</h2>
                <span className="count">{list.length}</span>
              </div>
              <div className="tool-grid">
                {list.map((t) => (
                  <Tile key={t.id} t={t} pinned={pins.includes(t.id)} onPin={() => togglePin(t.id)} onOpen={() => setOpen(t.id)} />
                ))}
              </div>
            </section>
          ))}
          {!groups.length && <p className="card empty">No tools match “{q}”.</p>}
        </>
      )}
    </>
  );
}
