import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { botJson } from "@/lib/bot";
import ExcusesUI from "./excuses-ui";

export const dynamic = "force-dynamic";

export default async function Excuses() {
  const user = await currentUser();
  if (!user) redirect("/");
  let data;
  try {
    const r = await botJson(user.id, "GET", "/web/excuses");
    if (r.status !== 200) return <p className="alert bad">{r.data.error || "The Roster Bot said no."}</p>;
    data = r.data;
  } catch {
    return <p className="alert bad">Couldn&apos;t reach the Roster Bot right now. Try again in a minute.</p>;
  }
  return (
    <>
      <Link className="back" href="/tools">← All tools</Link>
      <section className="intro">
        <div>
          <p className="kicker">Superflight Admin · Accountability</p>
          <h1>Excuse requests</h1>
          <p className="hint">Late call-outs people asked to have excused. Excused = no strike. Your answer is DMed to them and
            shows on the request in #logs.</p>
        </div>
      </section>
      <ExcusesUI initial={data.requests || []} />
    </>
  );
}
