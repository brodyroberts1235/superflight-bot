// Calls to the Roster Bot (on its own server). Every request is signed with BOT_API_SECRET and says which Discord
// user it is for - the bot checks the signature, then runs the action through the same code as Discord.
import crypto from "node:crypto";

export async function bot(uid, method, pathQs, body, extraHeaders = {}) {
  const base = process.env.BOT_API_URL;
  const secret = process.env.BOT_API_SECRET;
  if (!base || !secret) throw new Error("The website isn't connected to the bot yet (BOT_API_URL / BOT_API_SECRET).");
  const raw = body === undefined ? "" : JSON.stringify(body);
  const ts = Math.floor(Date.now() / 1000).toString();
  // a random one-time value: two identical requests in the same second still get different signatures
  const nonce = crypto.randomBytes(12).toString("hex");
  const sig = crypto
    .createHmac("sha256", secret)
    .update(Buffer.concat([Buffer.from(`${ts}\n${nonce}\n${method}\n${pathQs}\n${uid}\n`), Buffer.from(raw)]))
    .digest("hex");
  return fetch(base.replace(/\/$/, "") + pathQs, {
    method,
    headers: {
      "X-Web-User": String(uid),
      "X-Web-Ts": ts,
      "X-Web-Sig": sig,
      "X-Web-Nonce": nonce,
      ...extraHeaders,
      ...(raw ? { "Content-Type": "application/json" } : {}),
    },
    body: raw || undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(55000),
  });
}

export async function botJson(uid, method, pathQs, body) {
  const r = await bot(uid, method, pathQs, body);
  let data = {};
  try {
    data = await r.json();
  } catch {}
  return { status: r.status, data };
}
