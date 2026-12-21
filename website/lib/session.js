// Signed session cookie: who signed in with Discord. Only the server can read or make one (SESSION_SECRET).
import crypto from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "sf_session";
const MAX_AGE = 60 * 60 * 24 * 14; // two weeks

function sign(data) {
  if (!process.env.SESSION_SECRET) throw new Error("SESSION_SECRET isn't set on the website (Vercel environment variables).");
  return crypto.createHmac("sha256", process.env.SESSION_SECRET).update(data).digest("base64url");
}

export function makeSession(user) {
  const body = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + MAX_AGE * 1000 })).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function readSession(value) {
  if (!value || !process.env.SESSION_SECRET) return null;
  const [body, sig] = value.split(".");
  if (!body || !sig) return null;
  const want = sign(body);
  if (want.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return null;
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString());
    return s.exp > Date.now() ? s : null;
  } catch {
    return null;
  }
}

export async function currentUser() {
  const jar = await cookies();
  return readSession(jar.get(COOKIE)?.value);
}

export const sessionCookie = {
  name: COOKIE,
  options: { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: MAX_AGE },
};
