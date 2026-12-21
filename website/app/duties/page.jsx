import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { botJson } from "@/lib/bot";
import DutiesUI from "./duties-ui";

export const dynamic = "force-dynamic";

export default async function Duties({ searchParams }) {
  const user = await currentUser();
  if (!user) redirect("/");
  const sp = await searchParams;
  const team = sp?.team === "al" ? "al" : "drill";
  let data;
  try {
    const r = await botJson(user.id, "GET", `/web/duties?team=${team}`);
    if (r.status !== 200) return <p className="alert bad">{r.data.error || "The Roster Bot said no."}</p>;
    data = r.data;
  } catch {
    return <p className="alert bad">Couldn&apos;t reach the Roster Bot right now. Try again in a minute.</p>;
  }
  const label = data.team_label || "Drill team";
  const bot = data.bot_name || "Drill Bot";
  const who = team === "al" ? "Superflight Admin + Pack Liaison + Tech Wolf" : "Superflight Admin + Drill Recruitment Officer";
  return (
    <>
      <Link className="back" href="/teams">← Teams</Link>
      <section className="intro">
        <div>
          <p className="kicker">{label} · {who}</p>
          <h1>Weekly duties</h1>
          <p className="hint">Who&apos;s on each duty this week for the {label}. Notify sends everyone on it a DM from
            {" "}{bot}; reminders do that by themselves every week.</p>
        </div>
      </section>
      <DutiesUI initial={data} />
    </>
  );
}
