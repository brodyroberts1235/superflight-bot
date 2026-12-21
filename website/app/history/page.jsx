import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { botJson } from "@/lib/bot";
import HistoryUI from "./history-ui";

export const dynamic = "force-dynamic";

export default async function History() {
  const user = await currentUser();
  if (!user) redirect("/");
  let data;
  try {
    const r = await botJson(user.id, "GET", "/web/history");
    if (r.status !== 200) return <p className="alert bad">{r.data.error || "The Roster Bot said no."}</p>;
    data = r.data;
  } catch {
    return <p className="alert bad">Couldn&apos;t reach the Roster Bot right now. Try again in a minute.</p>;
  }
  return (
    <>
      <section className="intro">
        <div>
          <h1>History</h1>
        </div>
      </section>
      <HistoryUI entries={data.entries || []} can={data.can || {}} reqs={data.reqs || {}} me={data.me} />
    </>
  );
}
