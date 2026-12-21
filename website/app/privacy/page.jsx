export const metadata = { title: "Privacy · 336 SuperFlight" };

export default function Privacy() {
  return (
    <section className="card narrow prose">
      <h1>Privacy</h1>
      <p>
        336superflight.com is the roster website for 336 SuperFlight. It works together with the Roster Bot in the
        SuperFlight Discord server and shows the same roster the unit already uses.
      </p>
      <h2>Signing in</h2>
      <p>
        You sign in on discord.com. This site never asks for, receives or stores your Discord password. Discord only
        gives it your Discord user ID and username (the &quot;identify&quot; permission), which the Roster Bot uses to
        find the roster name you linked with <code>/iam</code>.
      </p>
      <h2>What&apos;s stored</h2>
      <p>
        One signed cookie that keeps you signed in for up to two weeks. Signing out deletes it. The site has no
        accounts, no ads, no tracking and no analytics.
      </p>
      <h2>What it changes</h2>
      <p>
        Only what you choose to do: skipping a session, setting your Status or checking in to an event. These go to the
        Roster Bot, which updates the roster sheet the same way the Discord buttons do.
      </p>
      <h2>Questions</h2>
      <p>Ask a SuperFlight Admin in the Discord server.</p>
    </section>
  );
}
