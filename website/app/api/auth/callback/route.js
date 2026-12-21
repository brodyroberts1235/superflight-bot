// Back from Discord: check the state, swap the code for the user's Discord id, start the session.
import { NextResponse } from "next/server";
import { makeSession, sessionCookie } from "@/lib/session";
import { PROMPT_COOKIE } from "@/lib/google";

const SITE = (process.env.SITE_URL || "https://336superflight.com").replace(/\/$/, "");

export async function GET(request) {
  const url = new URL(request.url);
  const origin = SITE;   // (the address the sign-in started on - see login)
  const fail = (why) => NextResponse.redirect(`${origin}/?error=${encodeURIComponent(why)}`);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const want = request.cookies.get("sf_state")?.value;
  if (!code || !state || !want || state !== want) return fail("Sign-in didn't finish - please try again.");

  const tok = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID,
      client_secret: process.env.DISCORD_CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      redirect_uri: `${origin}/api/auth/callback`,
    }),
  });
  if (!tok.ok) {
    // Discord's reason (e.g. invalid_client, invalid_grant) - never anything secret
    const why = await tok.text().catch(() => "");
    console.error("discord token exchange failed", tok.status, why.slice(0, 200),
      "| client id set:", Boolean(process.env.DISCORD_CLIENT_ID), "| secret length:", (process.env.DISCORD_CLIENT_SECRET || "").length);
    return fail("Discord didn't accept the sign-in - please try again.");
  }
  const { access_token } = await tok.json();
  const me = await fetch("https://discord.com/api/users/@me", { headers: { Authorization: `Bearer ${access_token}` } });
  if (!me.ok) return fail("Couldn't read your Discord account - please try again.");
  const u = await me.json();

  const res = NextResponse.redirect(`${origin}/`);
  res.cookies.set(sessionCookie.name, makeSession({ id: u.id, name: u.global_name || u.username }), sessionCookie.options);
  res.cookies.delete("sf_state");
  // the one-time 'link Google so you can sign in with it next time?' banner (shown only if Google is set up)
  res.cookies.set(PROMPT_COOKIE, "1", { ...sessionCookie.options, maxAge: 3600 });
  return res;
}
