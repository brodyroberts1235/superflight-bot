import { currentUser } from "@/lib/session";
import { botJson } from "@/lib/bot";
import { BotText } from "@/lib/text";
import { parseReport } from "@/lib/report";
import Actions from "./actions";
import SessionCard from "./session-card";
import { cookies } from "next/headers";
import { PROMPT_COOKIE, googleOn } from "@/lib/google";
import { GoogleMark } from "./google-mark";

export const dynamic = "force-dynamic";

function SignIn({ error }) {
  return (
    <section className="hero">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="" width="84" height="84" className="hero-logo" />
      <h1>Your SuperFlight, in one place</h1>
      <p className="lead">See where you&apos;re marching, skip a session, set your Status and check in to events.</p>
      {error && <p className="alert bad">{error}</p>}
      <div className="signin-row">
        <a className="btn discord" href="/api/auth/login">Continue with Discord</a>
        {googleOn() && (
          <a className="btn google" href="/api/auth/google/start?mode=signin"><GoogleMark /> Continue with Google</a>
        )}
      </div>
      <p className="small">
        For SuperFlight Discord members who&apos;ve linked their name with <code>/iam</code>. Google works once you&apos;ve
        linked it after a Discord sign-in. This site never sees your password.
      </p>
    </section>
  );
}

export default async function Home({ searchParams }) {
  const user = await currentUser();
  const { error } = (await searchParams) || {};
  if (!user) return <SignIn error={error} />;

  let me;
  try {
    const r = await botJson(user.id, "GET", "/web/me");
    if (r.status !== 200) return <p className="alert bad">{r.data.error || "The Roster Bot said no."}</p>;
    me = r.data;
  } catch {
    return <p className="alert bad">Couldn&apos;t reach the Roster Bot right now. Try again in a minute.</p>;
  }

  if (!me.linked) {
    return (
      <section className="card narrow">
        <h1>Hi {me.discord}</h1>
        <p>
          Your Discord isn&apos;t linked to a roster name yet. In the SuperFlight Discord server, run <code>/iam</code> and
          pick your name. Then reload this page.
        </p>
      </section>
    );
  }

  // right after a Discord sign-in, once: offer to link Google (if it's set up and they haven't)
  let offerGoogle = false;
  if (googleOn() && (await cookies()).get(PROMPT_COOKIE)) {
    try {
      const g = await botJson(user.id, "GET", "/web/google");
      offerGoogle = g.status === 200 && !g.data.email;
    } catch {}
  }

  const rep = parseReport(me.report);
  return (
    <>
      <section className="intro">
        <div>
          <p className="kicker">
            {new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", weekday: "long", month: "long", day: "numeric" }).format(new Date())}
          </p>
          <h1>{rep?.name || me.name}</h1>
          {rep && (
            <p className="chips">
              {rep.role && <span className="chip">{rep.role}</span>}
              {rep.certs && <span className="chip">{rep.certs === "no cert listed" ? "No certs yet" : rep.certs}</span>}
              {rep.goal && <span className="chip soft">Working toward {rep.goal}</span>}
            </p>
          )}
        </div>
      </section>

      {error && <p className="alert bad">{error}</p>}

      {offerGoogle && (
        <section className="card info-banner google-offer">
          <p><strong>Sign in faster next time</strong>: link your Google account, then use Continue with Google.</p>
          <div className="row">
            <a className="btn google" href="/api/auth/google/start?mode=link"><GoogleMark /> Link Google</a>
            <form action="/api/auth/google/dismiss" method="post">
              <button className="btn ghost" type="submit">Not now</button>
            </form>
          </div>
        </section>
      )}

      {me.info_missing?.length > 0 && (
        <section className="card info-banner">
          <p>
            📋 <strong>Your {me.info_side} team info isn&apos;t finished</strong>. Missing {me.info_missing.join(", ")}.
          </p>
          <a className="btn" href="/teams?tool=drill_info">Fill it in</a>
        </section>
      )}

      {me.checkins.length > 0 && <Actions me={me} only="checkin" />}

      {rep ? (
        <section className="block">
          <h2 className="h-sm">Your spots</h2>
          <div className="sessions">{rep.sessions.map((s) => <SessionCard key={s.name} s={s} />)}</div>
          {(rep.details.length > 0 || me.until) && (
            <dl className="details">
              {rep.details.map((d, i) => (
                <div key={i}><dt>{d.label}</dt><dd>{d.text}</dd></div>
              ))}
              {me.until && <div><dt>Status ends</dt><dd>after {me.until}</dd></div>}
            </dl>
          )}
          {rep.other.length > 0 && <BotText text={rep.other.join("\n")} className="small" />}
        </section>
      ) : (
        <section className="card"><BotText text={me.report} className="report" /></section>
      )}

      <Actions me={me} only="forms" />
    </>
  );
}
