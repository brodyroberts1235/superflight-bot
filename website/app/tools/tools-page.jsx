// The Tools and Teams pages: the same tool list from the bot, split by group (Teams = the team tools, Tools = the rest).
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { botJson } from "@/lib/bot";
import ToolsUI from "./tools-ui";

const TEAM_GROUPS = ["Teams", "Drill team", "AL team"];

export default async function ToolsPage({ title, teams = false }) {
  const user = await currentUser();
  if (!user) redirect("/");
  let data;
  try {
    const r = await botJson(user.id, "GET", "/web/tools");
    if (r.status !== 200) return <p className="alert bad">{r.data.error || "The Roster Bot said no."}</p>;
    data = r.data;
  } catch {
    return <p className="alert bad">Couldn&apos;t reach the Roster Bot right now. Try again in a minute.</p>;
  }
  const tools = (data.tools || []).filter((t) => TEAM_GROUPS.includes(t.group) === teams);
  return (
    <>
      <section className="intro page-intro">
        <div>
          <h1>{title}</h1>
        </div>
      </section>
      {tools.length ? <ToolsUI tools={tools} names={data.names || []} me={data.me} pins={data.pins || []} />
        : <p className="card empty">{teams ? "You're not on the Drill or AL team on the roster yet." : "No tools for you here yet."}</p>}
    </>
  );
}
