"use client";
import { useEffect, useState } from "react";

const short = (label) => label.split(/ — |: /)[1]?.replace(/\/\d{4}$/, "") || label;

export default function RosterTabs({ rosters }) {
  const days = [...new Map(rosters.map((r) => [r.date, r])).values()];
  const [date, setDate] = useState(days[0].date);
  const sessions = rosters.filter((r) => r.date === date);
  const [sess, setSess] = useState(sessions[0].session);
  const cur = sessions.find((r) => r.session === sess) || sessions[0];
  // the picture matches the website: dark mode = a dark roster (#rosters always gets the normal one)
  const [dark, setDark] = useState(null);   // null = not known yet (no picture asked for until it is)
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setDark(mq.matches);
    const on = (e) => setDark(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const srcOf = (r) => `/api/roster?date=${r.date}&session=${r.session}${dark ? "&theme=dark" : ""}`;
  const src = srcOf(cur);
  // pictures already shown once: switching back to them is instant - no "Drawing the roster…"
  const [loaded, setLoaded] = useState(() => new Set());
  const isLoaded = loaded.has(src);
  // once the first picture is in, the other tabs' pictures load quietly in the background
  useEffect(() => {
    if (!isLoaded || dark === null) return;
    const t = setTimeout(() => {
      for (const r of rosters) {
        const s = srcOf(r);
        if (loaded.has(s)) continue;
        const im = new Image();
        im.onload = () => setLoaded((prev) => new Set(prev).add(s));
        im.src = s;
      }
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, dark]);

  return (
    <section className="card roster">
      <div className="tabs" role="tablist" aria-label="Day">
        {days.map((d) => (
          <button key={d.date} role="tab" aria-selected={d.date === date} className={d.date === date ? "on" : ""}
                  onClick={() => setDate(d.date)}>
            {d.day === "today" ? "Today's roster" : "Tomorrow"}<small>{short(d.label)}</small>
          </button>
        ))}
      </div>
      <div className="tabs sub" role="tablist" aria-label="Session">
        {sessions.map((r) => (
          <button key={r.session} role="tab" aria-selected={r.session === cur.session}
                  className={r.session === cur.session ? "on" : ""} onClick={() => setSess(r.session)}>
            {r.session}
          </button>
        ))}
        <span className={`pill ${cur.posted ? "good" : ""}`}>{cur.posted ? "Posted in #rosters" : "Not posted yet"}</span>
      </div>
      <a href={src} target="_blank" rel="noreferrer" className="pic" title="Open full size">
        {!isLoaded && <span className="pic-wait">Drawing the roster…</span>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {dark !== null && (
          <img key={src} src={src} alt={`${cur.label} roster`} onLoad={() => setLoaded((prev) => new Set(prev).add(src))}
               style={isLoaded ? undefined : { opacity: 0 }} />
        )}
      </a>
      <p className="pic-hint">Swipe sideways to see the whole roster, or tap it to open it full size.</p>
    </section>
  );
}
