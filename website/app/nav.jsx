"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

function ProfileMenu({ name }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const path = usePathname();
  const initial = (name || "?").trim().charAt(0).toUpperCase();

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div className="who" ref={box}>
      <button className="who-btn" type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}
              title={`Signed in as ${name}`}>
        <span className="avatar" aria-hidden>{initial}</span>
        <svg className="caret" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6"
             strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="menu" role="menu">
          <div className="menu-head">
            <span className="avatar lg" aria-hidden>{initial}</span>
            <div>
              <small>Signed in as</small>
              <strong>{name}</strong>
            </div>
          </div>
          <Link href="/account" role="menuitem">Sign-in options</Link>
          <Link href="/privacy" role="menuitem">Privacy</Link>
          <form action="/api/auth/logout" method="post">
            <button type="submit" role="menuitem" className="menu-out">↪ Sign out</button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function Nav({ name }) {
  const path = usePathname();
  // [href, label, short label for the phone tab bar, icon path]
  const links = [
    ["/", "My SuperFlight", "Home", "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"],
    ["/rosters", "Rosters", "Rosters", "M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4"],
    ["/teams", "Teams", "Teams", "M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 20v-1a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"],
    ["/history", "History", "History", "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"],
    ["/tools", "Tools", "Tools", "M14.7 6.3a4 4 0 0 0 5 5L21 13l-8 8-3-3 8-8M14.7 6.3 13 4.6a4 4 0 0 0-5.6 5.6L3 14.6 6.4 18"],
  ];
  return (
    <div className="nav-row">
      <nav className="nav" aria-label="Main">
        {links.map(([href, label, short, d]) => (
          <Link key={href} href={href} className={path === href ? "on" : ""} aria-current={path === href ? "page" : undefined}>
            <svg className="nav-ic" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                 strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
            <span className="nav-long">{label}</span>
            <span className="nav-short">{short}</span>
          </Link>
        ))}
      </nav>
      <ProfileMenu name={name} />
    </div>
  );
}
