import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { botJson } from "@/lib/bot";
import FlagUI from "./flag-ui";

export const dynamic = "force-dynamic";

export default async function Flag({ searchParams }) {
  const user = await currentUser();
  if (!user) redirect("/");
  const sp = await searchParams;
  const id = typeof sp?.id === "string" ? sp.id : "";
  let data;
  try {
    const r = await botJson(user.id, "GET", `/web/flag${id ? `?id=${encodeURIComponent(id)}` : ""}`);
    if (r.status !== 200) return <p className="alert bad">{r.data.error || "The Roster Bot said no."}</p>;
    data = r.data;
  } catch {
    return <p className="alert bad">Couldn&apos;t reach the Roster Bot right now. Try again in a minute.</p>;
  }
  return (
    <>
      <Link className="back" href="/teams">← Teams</Link>
      <section className="intro">
        <div>
          <p className="kicker">Drill team · separate from weekly duties</p>
          <h1>🚩 Flag detail</h1>
          <p className="hint">Mon-Fri, Reveille and Retreat. Ropes and officers are on every day unless they call out (by the
            night before); prospects sign up for their days. Prospects who still need Reveille / Retreat get those flag
            spots first. Only officers can be OIC; only ropes or officers can be VC.</p>
        </div>
      </section>
      <FlagUI initial={data} />
    </>
  );
}
