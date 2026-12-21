import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { botJson } from "@/lib/bot";
import { googleOn } from "@/lib/google";
import { GoogleMark } from "../google-mark";

export const dynamic = "force-dynamic";

export default async function Account({ searchParams }) {
  const user = await currentUser();
  if (!user) redirect("/");
  const { linked, unlinked, error } = (await searchParams) || {};

  let email = null;
  let problem = "";
  if (googleOn()) {
    try {
      const r = await botJson(user.id, "GET", "/web/google");
      if (r.status === 200) email = r.data.email;
      else problem = r.data.error || "The Roster Bot said no.";
    } catch {
      problem = "Couldn't reach the Roster Bot right now. Try again in a minute.";
    }
  }

  return (
    <>
      <section className="intro page-intro">
        <div>
          <h1>Sign-in options</h1>
        </div>
      </section>
      <section className="card narrow">
        <h2>Discord</h2>
        <p className="hint">Signed in as <strong>{user.name}</strong>. Discord sign-in always works.</p>
      </section>
      <section className="card narrow">
        <h2>Google</h2>
        {linked && <p className="alert good">Google account linked. Next time you can use Continue with Google.</p>}
        {unlinked && <p className="alert good">Google account unlinked. Sign in with Discord from now on.</p>}
        {error && <p className="alert bad">{error}</p>}
        {problem && <p className="alert bad">{problem}</p>}
        {!googleOn() ? (
          <p className="hint">Google sign-in isn&apos;t available yet.</p>
        ) : problem ? null : email ? (
          <>
            <p className="hint">Linked to <strong>{email}</strong>. You can sign in with Google or Discord.</p>
            <form action="/api/auth/google/unlink" method="post">
              <button className="btn ghost" type="submit">Unlink Google account</button>
            </form>
          </>
        ) : (
          <>
            <p className="hint">Link a Google account to sign in with Google next time. Optional: Discord keeps working.</p>
            <a className="btn google" href="/api/auth/google/start?mode=link"><GoogleMark /> Link Google account</a>
          </>
        )}
      </section>
    </>
  );
}
