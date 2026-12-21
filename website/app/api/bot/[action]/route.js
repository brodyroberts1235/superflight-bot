// The page's buttons (skip, status, check-in) -> the bot, as the signed-in person.
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/session";
import { botJson } from "@/lib/bot";

const ACTIONS = { skip: "/web/skip", status: "/web/status", checkin: "/web/checkin", tool: "/web/tool", evaluators: "/web/evaluators", pin: "/web/pin", excuses: "/web/excuses", ceremony: "/web/ceremony", duties: "/web/duties", flag: "/web/flag" };

export async function POST(request, { params }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { action } = await params;
  const path = ACTIONS[action];
  if (!path) return NextResponse.json({ error: "Unknown action." }, { status: 404 });
  let body = {};
  try {
    body = await request.json();
  } catch {}
  try {
    const { status, data } = await botJson(user.id, "POST", path, body);
    return NextResponse.json(data, { status });
  } catch (e) {
    return NextResponse.json({ error: "Couldn't reach the Roster Bot - try again in a minute." }, { status: 502 });
  }
}
