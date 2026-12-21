// "Unlink" on the Sign-in options page (a form post: the session cookie is SameSite=Lax, so other sites can't).
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/session";
import { botJson } from "@/lib/bot";
import { SITE } from "@/lib/google";

export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.redirect(`${SITE}/`, 303);
  try {
    const r = await botJson(user.id, "POST", "/web/google", { act: "unlink" });
    if (r.status !== 200) return NextResponse.redirect(`${SITE}/account?error=${encodeURIComponent(r.data.error || "Couldn't unlink it.")}`, 303);
  } catch {
    return NextResponse.redirect(`${SITE}/account?error=${encodeURIComponent("Couldn't reach the Roster Bot right now - try again in a minute.")}`, 303);
  }
  return NextResponse.redirect(`${SITE}/account?unlinked=1`, 303);
}
