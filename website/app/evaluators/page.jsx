import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { botJson } from "@/lib/bot";
import EvaluatorsUI from "./evaluators-ui";

export const dynamic = "force-dynamic";

export default async function Evaluators() {
  const user = await currentUser();
  if (!user) redirect("/");
  let data;
  try {
    const r = await botJson(user.id, "GET", "/web/evaluators");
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
          <p className="kicker">Ready For Eval tab · Evaluators</p>
          <h1>Evaluator priority</h1>
          <p className="hint">
            Tap ☆ to make someone <strong>Priority</strong>: Priority evaluators are picked first, in the order you
            drag them into. Everyone else is picked in a random order (a new one each day). Someone from the
            flight&apos;s own school house still goes first. Press <strong>Save</strong> when you&apos;re done.
          </p>
        </div>
      </section>
      <EvaluatorsUI initial={data.evaluators || []} names={data.names || []} />
    </>
  );
}
