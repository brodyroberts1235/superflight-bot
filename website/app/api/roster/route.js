// A roster picture (drawn by the bot from the sheet, like the ones in #rosters). The bot only redraws it when the
// roster changed; the browser keeps its copy and asks "still current?" (ETag) - a quick 304 when it is.
import { currentUser } from "@/lib/session";
import { bot } from "@/lib/bot";

export async function GET(request) {
  const user = await currentUser();
  if (!user) return new Response("Please sign in.", { status: 401 });
  const q = new URL(request.url).searchParams;
  const date = (q.get("date") || "").replace(/[^0-9-]/g, "");
  const session = ["Morning", "Afternoon"].includes(q.get("session")) ? q.get("session") : null;
  if (!date || !session) return new Response("Bad request", { status: 400 });
  const theme = q.get("theme") === "dark" ? "&theme=dark" : "";
  const inm = request.headers.get("if-none-match");
  try {
    const r = await bot(user.id, "GET", `/web/roster.png?date=${date}&session=${session}${theme}`, undefined,
                        inm ? { "If-None-Match": inm } : {});
    const etag = r.headers.get("etag");
    const head = { "Cache-Control": "private, no-cache", ...(etag ? { ETag: etag } : {}) };
    if (r.status === 304) return new Response(null, { status: 304, headers: head });
    if (!r.ok) return new Response("Not found", { status: r.status });
    return new Response(await r.arrayBuffer(), { headers: { "Content-Type": "image/png", ...head } });
  } catch {
    return new Response("Couldn't reach the Roster Bot", { status: 502 });
  }
}
