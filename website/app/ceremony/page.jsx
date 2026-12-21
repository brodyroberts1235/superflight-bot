import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { botJson } from "@/lib/bot";
import CeremonyUI from "./ceremony-ui";

export const dynamic = "force-dynamic";

export default async function Ceremony() {
  const user = await currentUser();
  if (!user) redirect("/");
  let data;
  try {
    const r = await botJson(user.id, "GET", "/web/ceremony");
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
          <p className="kicker">Drill + AL officers</p>
          <h1>Rope ceremony</h1>
          <p className="hint">Add who&apos;s being roped up or de-roped, who does it, and the ceremony date. Each date is its own ceremony, in order:
            anyone roping someone who has their own change goes first, back to back.</p>
        </div>
      </section>
      <CeremonyUI initial={data} />
    </>
  );
}
