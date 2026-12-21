// Optional "Sign in with Google", linked to a Discord account. A Google account is linked only while that person
// is signed in with Discord (the bot keeps the links, by Google's permanent account id 'sub'), and signing in with
// Google opens that same account - it never makes a new one. Hidden until GOOGLE_CLIENT_ID / _SECRET are set.
import crypto from "node:crypto";

export const SITE = (process.env.SITE_URL || "https://336superflight.com").replace(/\/$/, "");
export const REDIRECT_URI = `${SITE}/api/auth/google/callback`;
export const STATE_COOKIE = "sf_gstate";
export const PROMPT_COOKIE = "sf_gprompt"; // set at Discord sign-in: the one-time 'link Google?' banner

export const googleOn = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

// shortcut: local tests point these at a fake Google (GOOGLE_TEST_SERVER); ignored in production builds
const TEST = process.env.NODE_ENV !== "production" ? process.env.GOOGLE_TEST_SERVER : undefined;
const AUTH_URL = TEST ? `${TEST}/auth` : "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = TEST ? `${TEST}/token` : "https://oauth2.googleapis.com/token";
const USERINFO_URL = TEST ? `${TEST}/userinfo` : "https://openidconnect.googleapis.com/v1/userinfo";

// The state value goes to Google and back; the cookie holds it with what was asked for ('link' / 'signin') and,
// for a link, who was signed in - so a callback that didn't start here (CSRF), or for someone else, is refused.
export function newState(mode, uid = "") {
  const state = crypto.randomBytes(16).toString("hex");
  return { state, cookie: `${state}.${mode}.${uid}` };
}

export function checkState(cookie, state) {
  const [want, mode, uid] = String(cookie || "").split(".");
  if (!want || !state || want.length !== state.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(want), Buffer.from(state))) return null;
  if (mode !== "link" && mode !== "signin") return null;
  return { mode, uid: uid || "" };
}

export function authUrl(state) {
  const u = new URL(AUTH_URL);
  u.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID);
  u.searchParams.set("redirect_uri", REDIRECT_URI);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", "openid email");
  u.searchParams.set("state", state);
  u.searchParams.set("prompt", "select_account");
  return u.toString();
}

// code -> {sub, email}: straight from Google over HTTPS with our client secret (so no token signature to check)
export async function googleAccount(code) {
  const tok = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT_URI,
    }),
  });
  if (!tok.ok) {
    console.error("google token exchange failed", tok.status, (await tok.text().catch(() => "")).slice(0, 200));
    return null;
  }
  const { access_token } = await tok.json();
  const me = await fetch(USERINFO_URL, { headers: { Authorization: `Bearer ${access_token}` } });
  if (!me.ok) return null;
  const u = await me.json();
  return u.sub && u.email ? { sub: String(u.sub), email: String(u.email) } : null;
}

export const stateCookieOptions = { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 };
