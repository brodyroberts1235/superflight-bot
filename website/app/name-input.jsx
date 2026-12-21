"use client";
import { useId, useMemo, useRef, useState } from "react";

// A text box that autofills: type a few letters and the matching names drop down (names that START with what you
// typed first). Tap one, or use ↑ ↓ and Enter. Anything can still be typed by hand.
// options: ["Roberts", ...]; labels (optional): {value: "what to show"} - e.g. a Discord username -> display name
export default function NameInput({ value, onChange, options = [], labels = {}, placeholder = "Start typing a name",
                                    id, required, max = 8, style }) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const box = useRef(null);
  const listId = useId();

  const matches = useMemo(() => {
    const q = (value || "").trim().toLowerCase();
    const show = (o) => `${o} ${labels[o] || ""}`.toLowerCase();
    if (!q) return options.slice(0, max);
    const starts = [], has = [];
    for (const o of options) {
      const s = show(o);
      if (o.toLowerCase() === q) continue;   // (already typed exactly)
      if (s.startsWith(q) || s.split(/[\s([@]+/).some((w) => w.startsWith(q))) starts.push(o);
      else if (s.includes(q)) has.push(o);
    }
    return [...starts, ...has].slice(0, max);
  }, [value, options, labels, max]);

  const pick = (o) => {
    onChange(o);
    setOpen(false);
  };

  function onKey(e) {
    if (!open || !matches.length) {
      if (e.key === "ArrowDown") { setOpen(true); setHi(0); e.preventDefault(); }
      return;
    }
    if (e.key === "ArrowDown") { setHi((hi + 1) % matches.length); e.preventDefault(); }
    else if (e.key === "ArrowUp") { setHi((hi - 1 + matches.length) % matches.length); e.preventDefault(); }
    else if (e.key === "Enter") { pick(matches[hi] ?? matches[0]); e.preventDefault(); }
    else if (e.key === "Escape") setOpen(false);
    else if (e.key === "Tab" && (value || "").trim()) pick(matches[hi] ?? matches[0]);
  }

  return (
    <div className="ac" ref={box} style={style}
         onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) setOpen(false); }}>
      <input id={id} value={value} required={required} placeholder={placeholder} autoComplete="off" spellCheck={false}
             role="combobox" aria-expanded={open && matches.length > 0} aria-controls={listId} aria-autocomplete="list"
             onChange={(e) => { onChange(e.target.value); setOpen(true); setHi(0); }}
             onFocus={() => setOpen(true)} onKeyDown={onKey} />
      {open && matches.length > 0 && (
        <ul className="ac-list" id={listId} role="listbox">
          {matches.map((o, i) => (
            <li key={o} role="option" aria-selected={i === hi}>
              <button type="button" tabIndex={-1} className={i === hi ? "on" : ""}
                      onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setHi(i)} onClick={() => pick(o)}>
                <span>{o}</span>
                {labels[o] && labels[o] !== o && <small>{labels[o]}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
