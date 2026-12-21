// "Sign in with Google" (?mode=signin) or "Link Google account" (?mode=link, signed in with Discord): off to Google.
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/session";
import { SITE, STATE_COOKIE, authUrl, googleOn, newState, stateCookieOptions } from "@/lib/google";

export async function GET(request) {
  const here = new URL(request.url);
  // (Google only returns to the address listed in its console - start there so the cookie is on that address)
  if (here.origin !== SITE) return NextResponse.redirect(`${SITE}${here.pathname}${here.search}`);
  const mode = here.searchParams.get("mode") === "link" ? "link" : "signin";
  if (!googleOn()) return NextResponse.redirect(`${SITE}/?error=${encodeURIComponent("Google sign-in isn't set up yet - use Discord.")}`);
  let uid = "";
  if (mode === "link") {
    const user = await currentUser();
    if (!user) return NextResponse.redirect(`${SITE}/?error=${encodeURIComponent("Sign in with Discord first, then link Google.")}`);
    uid = user.id;
  }
  const { state, cookie } = newState(mode, uid);
  const res = NextResponse.redirect(authUrl(state));
  res.cookies.set(STATE_COOKIE, cookie, stateCookieOptions);
  return res;
}
