// "Sign in with Discord": off to Discord, with a one-time state value so the callback can't be faked.
// Sign-in always runs on the main address (SITE_URL, https://336superflight.com) - Discord only accepts return
// addresses listed in the Developer Portal, so one address there covers www. and the vercel.app address too.
import crypto from "node:crypto";
import { NextResponse } from "next/server";

const SITE = (process.env.SITE_URL || "https://336superflight.com").replace(/\/$/, "");

export async function GET(request) {
  const here = new URL(request.url);
  if (here.origin !== SITE) return NextResponse.redirect(`${SITE}/api/auth/login`);
  const state = crypto.randomBytes(16).toString("hex");
  const url = new URL("https://discord.com/oauth2/authorize");
  url.searchParams.set("client_id", process.env.DISCORD_CLIENT_ID);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", `${SITE}/api/auth/callback`);
  url.searchParams.set("scope", "identify");
  url.searchParams.set("state", state);
  const res = NextResponse.redirect(url);
  res.cookies.set("sf_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
