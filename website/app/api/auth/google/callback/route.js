// Back from Google: check the state, then either link this Google account to the signed-in Discord account, or
// sign in to the Discord account it's linked to. An unlinked Google account never makes a new account.
import { NextResponse } from "next/server";
import { currentUser, makeSession, sessionCookie } from "@/lib/session";
import { botJson } from "@/lib/bot";
import { PROMPT_COOKIE, SITE, STATE_COOKIE, checkState, googleAccount, googleOn } from "@/lib/google";

const NOT_LINKED = "That Google account isn't linked to a SuperFlight account. Sign in with Discord first, then link " +
  "Google from your account menu (Sign-in options).";

export async function GET(request) {
  const url = new URL(request.url);
  const st = checkState(request.cookies.get(STATE_COOKIE)?.value, url.searchParams.get("state"));
  const done = (path) => {
    const res = NextResponse.redirect(`${SITE}${path}`);
    res.cookies.delete(STATE_COOKIE);
    return res;
  };
  const back = (mode, msg) => done(`${mode === "link" ? "/account" : "/"}?error=${encodeURIComponent(msg)}`);

  if (!googleOn()) return back("signin", "Google sign-in isn't set up yet - use Discord.");
  if (!st) return back("signin", "Sign-in didn't finish - please try again.");
  if (url.searchParams.get("error")) return back(st.mode, "Google sign-in was cancelled.");
  const code = url.searchParams.get("code");
  const acct = code ? await googleAccount(code) : null;
  if (!acct) return back(st.mode, "Google didn't accept the sign-in - please try again.");

  if (st.mode === "link") {
    const user = await currentUser();
    if (!user || user.id !== st.uid) return back("signin", "Sign in with Discord first, then link Google.");
    try {
      const r = await botJson(user.id, "POST", "/web/google", { act: "link", sub: acct.sub, email: acct.email });
      if (r.status !== 200) return back("link", r.data.error || "Couldn't link that Google account.");
    } catch {
      return back("link", "Couldn't reach the Roster Bot right now - try again in a minute.");
    }
    const res = done("/account?linked=1");
    res.cookies.delete(PROMPT_COOKIE);
    return res;
  }

  let r;
  try {
    r = await botJson("0", "POST", "/web/google/login", { sub: acct.sub });   // (nobody's signed in yet: uid 0)
  } catch {
    return back("signin", "Couldn't reach the Roster Bot right now - try again in a minute.");
  }
  if (r.status === 404) return back("signin", NOT_LINKED);
  if (r.status !== 200 || !r.data.id) return back("signin", r.data.error || "Couldn't sign you in - try again.");
  const res = done("/");
  res.cookies.set(sessionCookie.name, makeSession({ id: r.data.id, name: r.data.name }), sessionCookie.options);
  return res;
}
