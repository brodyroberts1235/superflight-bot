import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { botJson } from "@/lib/bot";
import RosterTabs from "./tabs";

export const dynamic = "force-dynamic";

export default async function Rosters() {
  const user = await currentUser();
  if (!user) redirect("/");
  let rosters = [];
  try {
    const r = await botJson(user.id, "GET", "/web/rosters");
    if (r.status !== 200) return <p className="alert bad">{r.data.error || "The Roster Bot said no."}</p>;
    rosters = r.data.rosters || [];
  } catch {
    return <p className="alert bad">Couldn&apos;t reach the Roster Bot right now. Try again in a minute.</p>;
  }
  return (
    <>
      <section className="intro intro-row">
        <div>
          <h1>Rosters</h1>
        </div>
        <div className="intro-act">
          <a className="btn" href="/tools?tool=wrong_spot">❗ Something wrong?</a>
        </div>
      </section>
      {rosters.length ? <RosterTabs rosters={rosters} /> : <p className="card">No rosters are on the sheet right now.</p>}
    </>
  );
}
