# SuperFlight Roster Bot: technical notes (the full detail; the plain guide is README.md)

Slash commands in Discord that read and edit the SuperFlight roster sheet.

## What it reads
From each session tab (Morning / Afternoon):
- **Every flight block**, including every position row: Guide, Command, Shadow, Eval Officer,
  Comm Eval, Shad Eval ("None" rows are treated as unused)
- **The hall** above each block (Dolan Hall / Thompson Hall). Afternoon has no hall split, so
  anyone going to Dolan or Thompson can fill an Afternoon slot.
- **The roster table**: Role, Skipping, Standby, and **Dolan or Thompson?** (school house)
  - Dolan / Thompson = which school house they're marching to
  - Anything else (AFI, Waiver, Graduating, CQ, Bracer Brief...) = **away** for that session.
    They're never used to fill a slot, and `/check` flags them if they're slotted.
- **Status** (right of "Dolan or Thompson?"): Good (green) or AFI / Waiver / Paperwork / Misc. /
  Graduating / Bracer Brief / CQ (red). Anything but Good = away for that session. The bot added this
  column itself, filled from the hall column. **Status is what says who can't march** (anything but Good)
- **Side groups** anywhere else on the tab (Mini Mid, MID, MEGA MID, IN TRAINING). Counted as assigned.
  The bot finds their spots by the bordered boxes under each yellow header and can fill them
- **A roster date**, if the tab has one (a cell saying `Date` with the date next to it, or just
  `10/12` in the first few rows). It's only shown in replies; commands just take Morning or Afternoon.

Plus the **Schedule Form** (eval requests and graduation dates).

## How the bot keeps up with the sheet (local copy)
The sheet is still where everyone looks and edits, but the bot reads it from a **local copy** on the
server (`sheet_mirror.db`, SQLite) instead of asking Google every time. That makes suggestions and
commands instant and keeps the bot under Google's 60-reads-a-minute limit (the cause of the old 429 waits).

How the copy stays right:
- **Live pings:** `apps_script.gs`, attached to the sheet, tells the bot the moment someone edits it.
  The bot re-reads that tab a second or two later. A burst of edits counts as one re-read, and re-reads
  happen at most every 4 seconds.
- **Minute check (backup, always on, don't remove it):** every minute the bot re-reads the whole copy in
  one request and fixes anything a ping missed, for example if the script isn't set up or the bot was
  restarting.
- **Every command, button and form** re-syncs the whole copy once when it starts (one request), so it
  plans on exactly what the sheet says at that moment.
- **Every write** still re-reads the exact cells live first and stops if someone changed them.
  Anything the bot writes marks that tab out of date, so the next read fetches it fresh.
- If Google is down, reads use the last saved copy. Writes still need Google.
- Each change it notices is logged in the copy's `changes` table (cell, old, new, bot or sheet).
  Entries are kept for 30 days.

**Setting up the live pings (once, by a sheet editor):**
1. Open the sheet and go to **Extensions → Apps Script**. Replace the code with `apps_script.gs`, then save.
2. Choose **setup** in the function dropdown and press **Run**. Allow the permissions it asks for.

The bot's log says "live sheet updates are working" on the first ping. Settings in `.env`: `SYNC_KEY`
(the same key the script sends) and `SYNC_PORT` (8787).

## The daily cycle (automatic)
1. **Rollover (7:30 PM, Sun-Thu)** → right after it, the bot posts a **Skip panel** (Tomorrow only) in
   #accountability-issues for the next marching day, closing **6 PM the evening before** it (Thursday's rollover →
   Monday's panel, closing Sunday 6 PM). Never twice for the same day (`auto_skip_panels.json`). **Roster Rollover
   unticked on the sheet = no rollover, so no automatic panel either.** (This replaced the "Post tomorrow's Skip
   panel?" button after posting a roster.)
2. **6 PM: the buttons close** → full auto-assign of that day (Morning and Afternoon), then the **roster check**:
   - fixed from people ticked **Standby** (out of the STANDBY box): an open **Guide** spot (someone on that flight's
     Guide list) and the **Morning MID / Mini Mid below 3 / 2** (C&S people into open regular spots);
   - still wrong is listed as **Needs a look**: no Guides on the roster at all (some open Guide spots are normal and
     don't ping), MID / Mini Mid short, a trainee with nobody
     certified next to them, someone slotted who's Skipping / away.

   One short message in the log channel ("roster autofilled… posts automatically at 6:30 PM") with a **Post the
   roster** button. **Superflight Admin is pinged only if something needs a look.**
3. **6:30 PM (30 minutes after the close)** → the roster posts itself in #rosters (Morning and Afternoon, pinging
   both Marching roles), unless it was already posted with the button; the button then goes away
   (`auto_posts.json`).
4. **Late call-outs**: someone who skips a session whose roster was **already posted** (`/skip`, the Skip / Me
   buttons, or the weekend `/skip` for Monday). Once the next day's roster is posted (6:30 PM on, or Sunday for
   Monday), `/skip` and the Skip buttons go to **that** roster. A posted roster the bot has no record of is found in
   #rosters. A **trainer** who skips with their trainee next to them: the **trainee stays**, and someone certified
   takes the trainer's row - someone free first, otherwise a certified person **moved up from a MID box** (the box
   that can best spare them, MID before Mini Mid); only if nobody certified exists does the trainee come out too.
   → their spot is filled like always, **#accountability-issues** gets
   "**X** called out of SuperFlight late: Morning, (day) (after the roster was posted)", the posted picture is
   redrawn in the same message, and everyone the skip moved into a new spot gets a **DM** with their new spot and a
   link to the roster (nothing extra in #rosters). Not linked / DMs closed → listed in the log channel instead.
   It's also written on the sheet's **Accountability** tab as **Late call-out** (date, session, name, Logged by
   Roster Bot); **Excused?** is left blank for an admin to fill in.
5. **Evals nobody ended**: an eval still on today's roster at **1 PM (Morning)** or **5:30 PM (Afternoon)** gets
   its Eval Officer a DM with an **End the eval** button (the usual `/endeval` steps; the write-up still goes in
   #evals). Not linked / DMs closed → the log channel pings Superflight Admin instead. Once per eval per day.
6. **Skipped days (no SuperFlight)**: `/roster` → **📅 No SuperFlight on a day** → type the day (`11/25`), or
   un-skip one. A skipped day works like a weekend day: no rollover into it (the roster before it stays up until
   7:30 PM on the skipped day, then the next day's comes in), no Skip panel / auto-assign / roster post / push for
   it, and the Marching roles go to the next marching day. A dated tab already made for it is swapped for a blank
   one for the next marching day, and its Skip panel is closed (a new one goes up for the next day). Un-skipping
   undoes that. **Nothing is announced** - use the announce command if people need telling. (`off_days.json`)
6b. **Not enough people for the flights**: after auto-assign has used everyone free, a Command / Shadow
   certified row still open gets someone certified out of a MID box - the **lowest level first** (Priority tab
   levels: the highest ropes stay in MID), never taking a Morning box below its minimum (MID 3 / Mini Mid 2), and
   never a position-only person. The rows next to them are then filled with a trainee who was left out, if one
   fits. `/skip` does the same when nobody free fits a row that needs someone certified (it may go below the
   minimum there, and says so).
6c. **Practices (SuperFlight related events)** - checked in with the practice Google Form (`PRACTICE_FORM_ID`;
   the service account edits it - the **Google Forms API** must be enabled in its Cloud project).
   - (Retired - check-in is through Discord now, see 6e. What follows is how the form worked, kept for if it's
     ever switched back on with `FORM_RETIRED = False`.)
   - The form's **Name** dropdown is everyone on either roster, labelled with their rope / cert ("McClain [Y] ·
     Yellow Rope", "Kempski · AL Prospective (C)") - kept current every minute: someone taken off the roster drops
     off it, a rope / cert change shows up. (No Name dropdown on the form = the bot adds one at the top.)
   - Everything is on the **Accountability** tab: A-G SuperFlight incidents | **I-O Events** | Q-Z attendance |
     AB-AG the Late / Absent log. An event is a row in **Events (I-O)**: Event name (optional), Type (Drill
     Practice / AL Practice / Joint Practice), Date (double-click = calendar), Start, Late after, End - hover a
     header for what goes there. Type it in, or use **`/event`** (Admin; optional `name`, autofilled - for Excuse):
     **➕ Add an event** (writes the row - the sheet is what counts, edit it there), **➖ Remove an event** (clears
     its row - it stops counting), **📝 Excuse someone** (excuse / take the excuse away for one event - BEFORE it:
     their late / absence is logged as Excused when it closes; AFTER it: their log row flips now), **🔑 Check-in
     code**. The bot keeps the **Status** column: Upcoming → Open (n checked in) → Done. (`event_excused.json`)
   - Check-ins count from an hour before Start: up to **Late after** = on time, after it (until End) = late. At
     **End** the practice closes: everyone **expected** who didn't check in = absent. Expected: Drill Practice =
     the Drill side (Drill Prospective / C&S / leadership, Black Ropes, Superflight Admin), AL Practice = the AL
     side (AL Prospective / C&S / leadership, Green / Yellow / Red Ropes), Joint = everyone. Someone off-side who checks in counts as attended.
   - Every late / absence goes in the **log (AB-AG)** with **Excused?** = Unexcused (Excused if they were excused
     ahead of time) - change it there with the dropdown, or with `/event` → Excuse someone.
   - The **Accountability** tab: SuperFlight (marching) incidents on the left as before; on the right, **everyone on
     the roster** with Expected, Attended, On time, Late, Absent, Excused, Unexcused and **Attendance %** =
     attended / (expected − excused absences). Only events still in the Events table count (remove one with
     `/event` or clear its row). (`practices.json` keeps who was where.)
6j. **Guard rails** (from the 11/17 log review):
   - `/skip` (and the Skip buttons) leave a session that's already over today alone - Morning from noon,
     Afternoon from 6:30 PM (`SESSION_OVER`): no refill, no late call-out, no DM about a session that happened.
   - A late call-out (accountability post, Accountability row, picture redraw) only happens if the person actually
     had a spot on that posted roster.
   - Auto-assign / Reassign on a roster that's already posted redraw the posted picture in the same message.
   - Bracer Forge only marks people before the brief day's 6 PM auto-fill; after that it pings Superflight Admin
     instead of changing a filled / posted roster.
   - No sheet reads on the bot's main loop (one froze the whole bot for 10+ seconds on 11/17).
6h. **Ropes and officers only in MID**: MID, Mini Mid and MEGA MID are ropes (Green / Yellow / Red / Black - role or
   name tag) and officers (any leadership role: Drill Master, Drill / AL Commander, Drill Vice Comm., Superflight
   Admin... - anything that isn't a Prospective / Cert / Rope role) only.
   Auto-assign, the Positions lists, the leftovers and the roster check's Standby fill only put ropes there; MID
   training spots stay empty; assigning someone else to a MID box by hand is refused; the roster check flags anyone in
   a MID box who isn't a rope.
6i. **Guide lists are per hall**: someone on a hall's Guide list (Positions tab - e.g. Thompson Guide) only guides that
   hall's flights - never used as a fill-in Guide for the other hall (auto-assign, stretch, `/skip`).
6f. **Reassign** (`/roster` → 🔁 Reassign): Reset + Auto-assign in one go - everyone out of every slot / MID spot,
   then auto-assigned again from scratch. **Skipping boxes are never unticked** (Standby and the Jodies box stay too).
   One `/undo` puts it all back.
6g. **Bracer Forge** - one tab, **Bracer Forge Info** (the first version's separate tabs were merged into it):
   - **A-D**: everyone on the roster with their **Manor** (Smith / Holbrook), **Floor** (1-3) and **Bay** (A-D). The
     bot adds new people, removes people taken off the roster (only their A-D cells - the schedule never moves),
     and keeps names matching. Filled by the
     **Add me to the roster** button (required), `/roster` → Trainee → Add (optional), the **Room panel**
     (`/panels` → 'Update my room info'), `/roster` → **Room info** (Trainers set someone's), or by hand. My info /
     Look someone up show it.
   - **F-K**, the schedule: one row per Forge - Date, Manor (Smith / Holbrook / **Both** = H&S), Floor, Bays (A & B, C,
     All...). Prefilled with November 2026; add new months there. The bot fills **Brief** (the duty day before -
     the weekday before that isn't a skipped day; mark holidays with `/roster` → No SuperFlight on a day) and **Who**.
   - **On / off: the 'Bracer Forge on?' checkbox (M2).** Unticked = Bracer Forge is paused - nobody is marked (the
     Who column says so). Tick it to turn it back on.
   - Everyone living there has the brief on the **Afternoon of the duty day before**: as soon as that day's roster
     tab is made (before the 6 PM auto-assign) they're ticked **Skipping** on its Afternoon tab - once (untick by
     hand and it stays unticked). A Forge added late marks today's roster and says to check the open spots.
     (`bracer_forge_done.json`)
6d. **Positions tab boxes keep their length**: 'Delete cell, shift up' by hand pulls an unformatted cell into the
   bottom of a list and moves its bottom border up. A few seconds after any hand edit there (and every 15 minutes)
   the bot puts the boxes back down to row 200 - borders, dropdowns, centering, role colors. Names aren't touched.
6e. **Event check-in (Discord + code)** - replaces the Google Form (closed to responses; `FORM_RETIRED`).
   - **┆check-in** channel (made by the bot): **hidden from members except while an event's check-in is open**
     (Superflight Admins always see it); nobody posts in it. The **code** is what proves someone is there - no QR
     code is used.
   - When an event opens (an hour before Start) the bot shows the channel, posts that event's **✅ Check in**
     button there and DMs every **Superflight Admin** one clean message to share: **Event Check In** and the
     **4-digit code** (event details in a small message after it).
     `/event` → **🔑 Check-in code** shows the codes of open events again.
   - Tap Check in → type the code → whoever tapped is checked in (their `/iam`-linked Discord - nobody can check in
     someone else); on time / late from the time. 5 wrong codes = locked out of that event. Not linked = told to
     run `/iam`.
   - At End the button is deleted, the code dies and the channel hides again - an old code never works for another
     event.
     (`checkin_events.json`, `discord_checkins.json`)
6k. **Roster self-repair (12/2)**: `heal_pass` runs inside `marked_out_loop`, right after a hand edit and every 2
   minutes. It covers each roster that's auto-assigned or posted and still to march (`heal_day`). If `roster_errors`
   finds something, `heal_fix` acts on it:
   - someone in two places: the cell written last stays (from the mirror's `changes` log);
   - a non-rope in a MID box comes out of it;
   - then `fill_holes` runs.

   It waits for 3 minutes with no hand edits on the tab (`HEAL_QUIET`). A fix someone puts back by hand is left alone
   (`roster_heal.json`). Errors it couldn't fix aren't retried until they change. Each fix is logged with an Undo
   button. A posted roster is redrawn and moved people get a DM. The 6:30 PM check runs it too, and a **held** post is
   re-checked every 2 minutes (`HELD_RECHECK`) and posts itself once it's clean. A failed automatic post is retried 4
   times before pinging.
7. **Who marched**: at 5 PM each marching day the bot saves who's slotted (`march_log.json`). Auto-assign uses it
   for the **training spots still open after the pairs** (single trainees in Command / Shadow training rows, MID
   training spots): the trainees who've marched least in the last 10 marching days go first. Pairs always come
   first - this never moves a trainer / trainee pair.
7b. **Re-evals**: `/endeval` **Fail** on a re-eval (they already had that cert) takes the cert away by itself:
   a rope comes off too (rope = C&S), their role goes back to the Prospective / Cert role with the cert they keep
   (the role they had before the rope, if the bot saw the rope given), Training? is ticked where they march that
   position, and they come off the Trainers tab - **not** marked removed. What they had is saved
   (`cert_history.json`). When they **pass** that eval again, all of it comes back exactly: rope, role, name tag,
   and the Trainers tab. `/rope remove` with no role picked also puts back the role from before the rope.
8. **Free trainer → suggested trainee**: when a trainer on the Trainers tab has no trainee (and Takes Trainees isn't
   No), the log channel gets "**X** is a free trainer. Suggested trainee: **Y**" with **Pair them** / **Someone
   else** (Superflight Admin). It picks someone with no trainer: **same side first** (Drill Prospective trainees
   with Black Ropes / Drill C&S / Drill leadership, AL Prospective trainees with AL C&S / AL leadership; other ropes
   count as the side of the role they had before the rope, if the bot saw it - otherwise either side), then one
   cert, then the trainer's school house, then whoever's marched least. The other side is still suggested when
   nobody on the same side is free. Each trainee is suggested to one trainer at a time; a suggestion that's out of date
   loses its buttons. (`pair_suggestions.json`)
9. **Status end dates (optional)**: the Set Status forms (`/status`, `/me`, the Status panel) have an optional
   **Until** box. Blank = as before (stays until someone sets them back to Good). A date = back to Good
   automatically the day after (only if it's still that Status). (`status_until.json`)

**Log channel:** auto-assigns just say "Auto-assign completed" and role updates "Roles updated (@roles)" - the
names are only in the bot's own log (`journalctl -u superflight`).

## Accountability (late / no-show)

Trainers log it from **`/roster` → Trainee → Accountability**, or the **Accountability panel** (`/panels`, usually
in #accountability-issues; one **Log a late / no-show** button, Trainers only). Both go:

1. **Morning or Afternoon?**
2. Three dropdowns: **Who?**, filled in with the person you were slotted to train that session (the IN
   TRAINING row next to your Command / Shadow row, or the IN TRAINING spots of your MID box); if you weren't
   slotted, your trainee from the Trainers tab. Change it to anyone in your flight, or **Someone else** for the
   whole roster (picked by role / cert). Then **Late / No show** and **Excused / Unexcused**.
3. **Log it** puts a new row at the **top** of the **Accountability** tab (right under the header), pushing the
   older ones down: Date, Session, Name, What, Excused?, Logged by, Logged at. **Every incident is kept**, so
   the same person can be on it many times (the reply says how many). It's also posted in the log channel.
   It never changes the roster.

After a weekday 7:30 PM rollover the Morning / Afternoon tabs already hold the next day, so then it fills in your
trainee from the Trainers tab instead. On the weekend they still hold Friday's roster, so it goes by Friday's
slots and dates the entry Friday.

## "Something's broken" alerts

When something important stops working, the bot **@mentions Superflight Admin in the log channel once** ("🚨
Something needs a look: ..."). It repeats every 3 hours while it's still broken ("Still broken (since 7:31 PM)")
and says **"✅ Fixed: ..."** when it works again. It watches for:

- **Can't read the sheet:** the minute check failed 5 minutes in a row (Google down, the service account lost
  access...). Discord may be showing an old roster.
- **Live updates stopped:** 3 minute checks in a row found hand edits on Morning / Afternoon that no Apps Script
  ping brought in (its trigger was removed, the key changed...). Edits still show up, just up to a minute late.
- **Rollover:** the 7:30 PM rollover failed, or a dated tab whose day has come is still there with Roster
  Rollover ticked. (Unticked is on purpose and isn't an alert.)
- **Stuck:** the minute check hasn't finished fine in 10 minutes, or the next-day tabs job in 15 (a hang
  raises no error, so a watchdog checks every 2 minutes).

Plain crash messages in the log (💥, no ping) still happen, but the same one is posted at most once an hour.

## Role Key tab (where roles are configured)
One tab holds everything about roles, and the bot and sheet read it:
- **Roles table:** Role · Color · Counts As (None / Command / Shadow / C&S) · Name Tag · Trainer? · What it means.
  - The roster's **Role dropdown** reads this list, so a new row shows up in the dropdown right away.
  - **Counts As** is what the bot uses for certs; C&S roles can be trainers (the Trainer? column shows it).
  - **Color** = the Color cell's fill and text color. After changing colors or adding a role, a
    Superflight Admin runs **`/sync`** to push them to the Morning/Afternoon roster. `/sync` refreshes
    everything at once: Role Key roles & colors, new roster names on the Communication tab, and the
    **Priority** tab (see below).
- **Name Tags table:** what `[C]`, `[S]`, `[C&S]`, `[G]`, `[BR]`, `[SFA]`... count as.
- **Statuses table:** what Good / AFI / Waiver / ... mean.

The old "Roles" tab is left alone; everything from its key is in here.

## Certs
Read from the Role column on **both** tabs (the Afternoon tab currently has the newer tags):
- `C & S Cert` or `[C&S]` = both
- **AL Prospective** and **Drill Prospective** each have `[C]`, `[S]` and `[C&S]` versions (e.g. `Drill Prospective [C]`),
  and they work the same way: `/addcert` and `/set` move a Drill Prospective through Drill Prospective [C] / [S] /
  [C&S] just like an AL Prospective, and reaching **[C&S]** unpairs them from their trainer, adds them to the
  Trainers tab and takes them off Ready For Eval.
- **Drill Commander, AL Commander, Superflight Admin, Drill Vice Comm.** = both (so they're trainers)
- **Green, Yellow, Red, or Black rope** (`[G] [Y] [R] [BR]`, or `Green Rope` etc. in the Role
  column) = both. Everyone with one of those ropes has C&S; they're just called by their rope.
  That means they count as trainers too.
- `Command Cert` or `[C]` = Command only
- `Shadow Cert` or `[S]` = Shadow only

Other tags like `[MG] [SFA]` are **not** certs. They're kept on names but ignored for certs. Someone with no cert tag who is already slotted as non-training on Command/Shadow is
treated as able to march that position.

**Everyone works toward both certs:** C only → goes on **Shadow** as training, S only → goes on
**Command** as training.

## Trainers and trainees
The first time the bot starts, it adds a **Trainers** tab to the sheet. That's the same file and
the same link, and no other tab is touched. It's filled with everyone who's **C&S certified**,
including every Green / Yellow / Red / Black rope. Every time the bot starts, it also adds anyone
C&S who isn't on the tab yet (and logs who it added). `/trainer action:add` with no name does the same.

| Trainer | Trainee | Trainee Certs | Training For | Notes |
|---|---|---|---|---|

(Who `/trainer action:remove` took off is kept on a hidden **Removed Trainers** tab, so they aren't re-added.)

- Only C&S people can be trainers (for now). A trainee can't already be C&S.
- If the trainer and trainee go to different halls, `/pair action:add` asks **"Pair them anyway?"** with
  Yes / Cancel buttons before saving.
- When a trainee becomes C&S through `/addcert`, they're unpaired and added to the tab as a trainer.
- **Trainee Certs and Training For stay up to date:** `/addcert` updates them right away (one cert → Training For
  becomes the other one), and `/sync` / every bot start fixes any row that's out of date. E.g. after a
  role was changed by hand on the sheet. A trainee who's C&S by then is unpaired.
- **Training For** defaults to the cert the trainee is missing (C only → Shadow). You can override it.
- **They're always placed together.** `/assign` either one, and both go into the same flight and
  position, Command or Shadow. The trainer goes in the certified row; the trainee goes in the
  training row with 🎓 ticked. If either one was sitting somewhere else that session, they're moved.
  - The flight needs 2 open slots of that position (counting slots the pair already holds).
    If it doesn't, nothing changes and the bot tells you.
  - If the partner can't march (skipping, or Status isn't Good), the person is placed alone and you're told why.
  - `keep_pair: False` places just one of them. Guide slots are always placed alone.
- `/skip` on a **trainee**: they come out. Their spot next to the trainer goes to someone on
  **standby who still needs training and has no trainer** (just for the day, the Trainers tab
  doesn't change). If there's nobody like that, the spot stays open.
- `/skip` on a **trainer**: the trainer **and their trainee** come out (the trainee is still
  theirs on the Trainers tab). The trainer's slot is auto-filled as usual. If another trainer is in a
  flight with an open training row for that position, the bot asks **"Can [trainee] go with one of
  these trainers today?"** with a button per trainer. Trainers who've linked their account with `/iam`
  are @mentioned and can answer it themselves; any Trainer can too.
- Auto-fill never picks someone who has a partner, so it never splits another pair.
- `/check` flags split pairs, a pair member slotted alone while their partner is free, and a
  trainer marked Training or a trainee not marked Training.
- The **Notes** column is yours. The bot never writes to it.

## What it's allowed to change
Only these cells. Anything else is blocked in code.
- the **name** cell of a Guide / Command / Shadow slot
- the **Training?** box of a Command / Shadow slot
- the **Skipping** and **Standby** boxes and the **Role** cell in the roster (`/addcert`, `/rope action:add`)
- roster names (`/rope action:add` / `/rope action:remove` change the tag) and whole roster rows, moved up when
  someone is removed (`/trainee action:remove`)
- the row right below the last roster name: name, Role, school house (`/trainee action:add`)
- on the **Trainers** tab: Trainee, Trainee Certs, Training For, new rows at the bottom, and deleting a
  trainer's row (`/trainer action:remove`); plus the hidden **Removed Trainers** tab
- on the **Ready For Eval** tab: the rows under the Command and Shadow sections (if the tab is ever
  empty or deleted, the bot rebuilds the headers and formatting)
- the **Positions** tab only when it makes it (after that it only reads it), the **Priority** tab's Dolan /
  Thompson / Afternoon lists (on `/sync`), and the **Last auto push**
  cells of the Auto Push box on the Communication tab

The Ready For Eval tab also has an **Evaluators** section (Name | Morning | Afternoon), filled by
`/evaluator action:add` / `/evaluator action:remove` (or the roster dropdown by hand). The Morning / Afternoon boxes
are sheet formulas that update live:
- 🟩 **Good**. Free to evaluate that session
- 🟥 **Marching** (in a Guide/Command/Shadow slot or a MID / Mini Mid / MEGA MID spot, eval rows don't
  count), **Skipping**, their **Status** (AFI, Graduating, Waiver...), or **Not on roster**

Before every write it re-reads those exact cells. If someone edited one in the meantime, it
stops instead of overwriting their change. It never touches position labels, eval rows, side
groups, existing school house cells, other tabs, or inserts/deletes rows. Names are copied exactly
as the roster has them, **tags included**.

**Only people with the Trainer Discord role can run anything that changes the sheet** (the 🔒
commands below). Everyone else gets a private "you need the Trainer role" reply. The role name
is `TRAINER_ROLE` in `.env` (default `Trainer`, any capitalization; several roles separated by commas).
The Discord **Trainer** role always counts, even if `.env` only lists the ropes. So trainers without a
rope get every trainer command (`/evals`, `/trainee`, `/trainer`, `/changehall`, `/position`).

## Roster table order
The Morning and Afternoon roster tables are kept sorted, checked every minute: Superflight Admin, Drill Master,
Drill Commander, Drill Vice Comm., AL Commander, AL Vice Commander, then Red / Yellow / Black / Green Rope, then
C & S / Command / Shadow Cert, then AL Prospective [C&S] / [C] / [S] / plain, then Drill Prospective the same:
A-Z by name inside each role (tags ignored). Whole rows move together and every color on the table comes from
rules that follow the text, so Skipping, Standby, school house, Status and the colors all stay with the person.
Change someone's role (or add someone) and their row moves within a minute. If someone is editing the table
right then, the bot waits for the next minute. The order is `ROSTER_ORDER` in bot.py.

## Commands

**Commands now (13):** `/iam`, `/skip`, `/status`, `/undo`, `/info` (your info, or `/info name:` for someone else's,
or cert progress; it replaced `/me`, `/who`, `/certs`), `/available`, `/roster`, `/announce`, `/panels`, `/set`,
`/evaluator`, `/endeval`, `/help`.
- **`/roster`:** Trainers get **Trainee, Change someone's school house, Pair, Evals, Position**. These replaced those
  separate commands. Put the person in `/roster name:` (it autofills); school house and Position need it.
  **Superflight Admin** also gets Post, Auto-assign, Reset, **Check** (replaced `/check`), Sync and Link.
- **`/board` and `/trainer` are gone.** Trainers get added to the Trainers tab automatically, or by hand.
- **`/panels` has 8 panels:** Skip · Join (Add me to the roster) · Link my Discord · **Evals** (anyone: see the list;
  Trainers: put up / take off; **End an eval** only works for Evaluator or Superflight Admin) · **Status** (I can't
  march / I'm back / who's out, for yourself) · **School house** (change your own) · **Info** (anyone: My info, Look
  someone up, Cert progress; answers are private. Certs are the same on both rosters, so Cert progress is one
  list showing each person's Morning and Afternoon spots. Info panels posted before this got their old Morning /
  Afternoon buttons swapped automatically when the bot started) · **Roster** (one "Open the roster menu"
  button, Trainers only: Trainers see their part of `/roster`, Superflight Admin sees all of it).
- When a name is needed and the list is too long for a form (Look someone up; school house / position / take off
  a trainee; put up for an eval; set a cert…), the private message has **two dropdowns**: first their role / cert
  (Drill Prospective…, AL Prospective…, Green / Yellow / Red / Black Rope, C & S Cert…), then the names in that
  group. Picking the name carries on straight away. A list of 25 or fewer skips
  the role step. Panels themselves never change; every answer is a private message.

**The command list (since 11/13/2026):** commands that do several things start with a **private dropdown**,
"What do you want to do?". Picking an option either shows that option's dropdowns in the same message (then a
button like **Post** or **Show the preview**), opens its form, or just does it.
- **`/roster`** (Superflight Admin): 📸 Post the roster · 🧩 Auto-assign · 🔄 Reset · 🔁 Sync · 🔗 Link a Discord account
  to a roster name. It replaced `/autoassign`, `/reset`, `/sync` and `/link`. Post the roster → **Test** asks who
  gets the DM: it starts on you; pick others in the box (type their name) to add or swap them in, then **Send test**.
- **`/announce`** (Superflight Admin): 📢 Post an announcement · 📋 Post the board · 📣 Push everyone their spot by DM
  (`/announce test: name` = DM only them). It replaced `/postboard` and `/push`.
- **`/set`** → Cert / rope also sets ropes, so it replaced `/rope`. **`/set`** → Eval sets who evaluates someone's eval.
- **`/addcert` is gone:** evaluators use **`/endeval`**, where a Pass gives the cert. The person who was evaluated
  also gets a **DM with the same write-up** posted in #evals (pass / fail, demerits, date, evaluator, comments), if
  they're linked with `/iam`; the log channel says whether the DM went through.
The sections below still describe what each of those does; it's just reached through these menus now.

🔒 = Trainer role only.

📝 **Every command that changes something is a pop-up form.** You type just the command (no options) and a form
opens. Where there's a choice (Add / Remove / List, Skip / Join panel, what `/set` sets…), the command first shows a **private message with one dropdown** ("What do you want to do?"). Picking an option **opens its form straight away**, with only the questions that choice needs. For example, `/evals` → Remove asks just the name, and `/panels` → Join panel asks just the channel. A choice that needs nothing more, like List, runs as soon as it's picked.

**Long name lists go in the command.** A form's dropdown can hold at most 25 names. When a choice needs someone from a
longer list (the whole roster, every trainer…) and no name was given, the bot says "That's too many people for a form",
along with which command option to use (`/trainer name:` …). There the name autofills from everyone as you type. Short
lists (25 or fewer) are still a dropdown in the form. `/rope`, `/changehall` and `/position` always need someone from the
full roster, so their name is **required** in the command. `/status` with no name means you. `/push test:` is only in the
command. `/set` → **Eval** shows a dropdown of everyone up for an eval or in one, plus the Eval Officer to give them; it
just sets who evaluates whom.

✨ **Names autofill: pick the name in the command, then the form opens.** Discord can only autofill names in a
command's own options, as you type. A form can't, and its dropdowns stop at 25 names. So every command that asks
for a person has an optional name option that autofills from the whole roster. Type the command, start typing the
name (`/status name: lu…` → Luna), press Enter, and the form opens with that person already filled in. Then you
only answer the rest (Add / Remove, which Status, which session…). If you leave the name out, the form works as
before (dropdowns + a box to type).

| Command | Autofill option(s) |
|---|---|
| `/skip` | `name`, `session` (both filled in = it runs straight away) |
| `/status`, `/changehall`, `/trainer`, `/trainee` (Remove), `/rope`, `/evaluator`, `/position`, `/evals`, `/addcert` | `name` |
| `/set` | `name`, `evaluator` |
| `/pair` | `trainer`, `trainee` |
| `/link` | `user` (Discord's member autofill), `name` |
| `/push` | `test` (linked people) |
| `/iam` | `name`. Picked = linked right away, no form |

**`/skip`** has typed options again: `name` (autocompletes) and `session`. Fill both in and it runs straight
away. Leave either blank and the form opens, with the name you typed (or yours) filled in.

**Doing it for someone else (Trainers / Superflight Admin):** `/status` and `/changehall` show the whole
roster A-Z split over up to 3 dropdowns (Discord allows 25 names per dropdown), plus a box to type a name.
Anyone else only gets a box with their own name filled in, because they can only do these for themselves.
`/push`'s test person works the same way, with everyone who's linked. Discord can't autocomplete inside a form's
text box, so dropdowns are how a form suggests names. Pick one name only (or type one; typing wins).
`/status` puts the Status and when together in one dropdown: "AFI. Both sessions", "CQ. Mornings only"...
plus "Back to Good" and "List who's out". `/changehall` does the same with hall and roster:
"Thompson. Both rosters", "Dolan: Morning only"...

Name dropdowns list the people who make sense for that form (for example, people with a rope for
`/rope` Remove, or free people for `/assign`), up to 25, with a box under them to type anyone else. `/assign`'s
**Where?** lists every flight on the board and the MID boxes; **Options** covers the Training? override and
leaving their trainer or trainee behind. The old typed options in these sections still describe what each
choice does, but they are form questions now. Submitting a form does exactly what the command did
(same checks, same reply, one `/undo` step). The look-up commands (`/board`, `/who`, `/available`, `/certs`,
`/check`, `/postboard`) still just take a session or name.
Forms fill in what the bot already knows: `/iam` guesses you from your Discord name / nickname; `/skip` and
`/status add` fill in you (and `/skip` the session you're slotted in); `/trainee add` your school house; `/pair add`
you as trainer (if you're on the Trainers tab, otherwise a dropdown of trainers with no trainee) and a dropdown of
people with no trainer; `/addcert` a dropdown of who's in an eval right now, with that eval's cert; `/changehall`
the hall they're not in. A dropdown always has a box under it to type someone who isn't listed.

On the sheet's Trainers tab, the **Trainee** dropdown only lists people who don't have a trainer yet (plus that
row's current trainee, and never the row's own trainer). The bot refreshes it every minute.

The **Takes Trainees** dropdown (column F) is for trainers with a different job: set it to **No** and that row's
Trainee through Training For turns black. The bot then never gives them a trainee: it isn't offered in `/pair`,
isn't listed under "Trainers without a trainee", and auto-assign doesn't pair them for the day. Blank or **Yes** =
takes trainees as usual. Everyone set to **No** (special positions) is kept at the **top** of the tab, right under
the header - the bot moves their whole row up within a minute of them being set to No (the rest keep their order).
Trainer / Trainee names on the tab follow the roster's spelling, rope tag included (a rope changed with `/rope` or
`/set`, a rename) - updated within a minute.

**`/panels`** (Superflight Admin) posts every panel from one form. Its first question is **Which panel?**: the **Skip panel** (the default) or the **Join panel**. Then come the Skip buttons to show, the channel (blank = the usual one: #accountability-issues for Skip, #roles for Join), the time to take the buttons away, and what to do when they go. The Join panel ignores the Skip-only questions. This replaced `/skippanel` and `/joinpanel`.

**Link button for people already on the roster:** `/panels` → **Link panel** (blank channel = #roles) posts "🔗 If
you're already on the roster and haven't connected your Discord, all you have to do is click this button and fill out
the form!" with a **Link my Discord** button.
- **Pressing it** opens a form with a dropdown of every roster name that isn't linked to a Discord account yet (split
  A-Z over up to 3 dropdowns), plus a box to type a name. Picking yours links you, the same as `/iam`: the bot uses
  whoever pressed the button.
- **Already linked:** it just tells you who you're linked as.
- **A name someone else already linked** is refused, with a note to ask a Superflight Admin.
- **The button** keeps working after restarts.

**Join button for new people:** `/panels` → **Join panel** (Superflight Admin; blank channel = #roles) posts: "👋 Hey! If you're new and you haven't been added to the roster yet, click this button!" with a green
**➕ Add me to the roster** button. The button keeps working after the bot restarts.
- **Pressing it** opens a form: first name, last name, school house (Dolan / Thompson), and starts as (AL Prospective /
  Drill Prospective), the same as `/trainee add`. It never asks for their Discord: the bot links whoever pressed it.
- **New last name:** they're added to both rosters (Status Good, checkboxes and borders), get their Communication tab
  row, and their Discord is linked to the name. They can use the bot's commands straight away.
- **That last name is already on the roster:** they're asked privately, "Johnson is already on the roster. Is that
  you?" (it also says if that name is already linked to someone).
  - **Yes, I'm Johnson** links them to it, unless it's already linked to someone else's Discord. Then they're told
    to ask a Superflight Admin.
  - **No - add me as B. Johnson** adds them with their first initial in front.
- **Already linked:** pressing it just tells them who they're linked as.
- **Every add or link** is posted in the log channel.

**Buttons:** `/me` has **Skip Morning / Afternoon / Both** and **Set Status** buttons. `/panels` → **Skip panel** (admin) opens a
form: **Morning only**, **Afternoon only**, or **Both** (Skip Morning, Skip Afternoon and Skip Both buttons), and
the channel (default #accountability-issues). And posts those buttons for everyone: pressing one asks "Skip you for Morning?" privately,
then does `/skip` for you. Only works once you've linked with `/iam`. Replies are private; the log channel still
gets the post (with the Superflight Admin ping). The panel keeps working after the bot restarts.
**Next day's rosters ("Morning 11/13/2026" / "Afternoon 11/13/2026"):** each session has a second, dated
roster tab for the **next marching day**. It's a full copy of the real Morning / Afternoon tab (same layout,
formatting and colors), made by the bot and kept blank until someone fills it in. It starts the way `/reset` leaves a tab: nothing
slotted, nothing ticked and an **empty Jodies box**.
- **Filling it in:** fill it ahead of time like the real tab: flight slots, Training?, MID boxes, the Standby box,
  Skipping / Standby ticks. The skip panel's **Skip tomorrow Morning / Skip tomorrow Afternoon / Skip both tomorrow** buttons ("tomorrow" = the next marching day, so on Friday it means Monday) ask
  "Mark you as skipping … on Friday 11/13?" privately. On Yes they tick **Skipping** on the dated tab, take
  the person out of any slot / MID spot / Standby box there, and post it in the log channel.
- **Kept in step every minute:**
  - Its roster table (names, roles / ropes / certs, school house, **Status**) follows the real tab. So `/status`,
    `/addcert`, `/rope`, `/set`, `/changehall` and `/trainee` carry over to tomorrow too.
  - Someone taken off the roster also comes out of any spot planned for them there.
  - A name planned in a slot / MID spot / Standby box picks up the roster's current tags ("Luna [G]" -> "Luna [Y]").
  - **Standby lasts from day to day,** so it's kept the same on both tabs **both ways**: tick or untick it on either
    tab and the other follows within a minute. People ticked Skipping on the dated tab are left out of this; their
    Standby comes off at 7:30 PM, like `/skip` does.
  - **Skipping** on the dated tab is that day's alone.
  - **Trainer / trainee pairs, Ready For Eval, Positions and Evaluators** are their own tabs, shared by both days, so
    `/pair`, `/trainer`, `/evals`, `/position` and `/evaluator` already count for tomorrow.
- **Roster Rollover box** (Communication tab, under Marching Roles): ticked (the default) = the rollover
  happens. Unticked = it doesn't: the dated tabs stay as they are and are still kept in step, and the log
  says so once. Tick it again and it rolls over within a minute, even if it's late.
- **Rollover at 7:30 PM Central, Sunday to Thursday** (the evening before a marching day; **never Friday or
  Saturday**): Friday's roster stays on Morning / Afternoon and Monday's on the dated tabs all weekend, and Monday's
  comes in Sunday at 7:30 PM. On the weekend, skipping "today" (`/skip`, `/me`, the skip panel's first row) marks
  you on Monday's dated tab, since Friday's is over. Everything day-specific on the dated tab is copied onto the real
  Morning / Afternoon tab: flight slots, Training?, MID boxes, the Standby box, Skipping ticks, the
  **Jodies** box and the date (if the tab has a date cell). The real tab then **is** that day's roster. The dated tab is deleted and a
  fresh blank copy for the following marching day is made **in the same tab position** (Sunday evening: Monday's
  roster comes in, Tuesday's blank tab is made). The log channel says what moved.
- **`/reset`** leaves the Skipping boxes that came over from the dated tab. If the bot was down for a whole day,
  the old dated tab is replaced with a blank one for the right day, and the log says so.
- **Don't rename the dated tabs:** the bot finds them by their names ("Morning 11/13/2026"). They replaced
  the earlier single **Next Day** checkbox tab. Its ticks were carried over as Skipping, then it was removed.

The Skip panel has two more choices: **Tomorrow only** (the three Skip tomorrow buttons) and **Today and tomorrow**
(all six). The panel explains the Skip tomorrow buttons when it has them.

**Posting it:** `/panels` → Skip panel → a dropdown, **Which Skip buttons?** → the form (channel, time to take
the buttons away, and **When the buttons go away**).

**Or right after posting a roster:** when a roster is posted for real (`/roster` → Post, or the **Post the roster**
button), a private **Post tomorrow's Skip panel (Tuesday 11/17)** button comes up. It posts a **Tomorrow only**
panel in #accountability-issues for the marching day after the roster just posted, closing at **6:00 PM the evening
before that day** (Friday's roster → Monday's panel, closing Sunday 6 PM), then auto-assigns that day and pings
Superflight Admin. A roster posted early from the dated tabs (before the rollover, e.g. Monday's on Sunday
afternoon) gets the button too: clicking it saves the request (`pending_skip_panels.json`), and the bot posts the
panel **right after the rollover**, when that day becomes the real roster (before then its "tomorrow" buttons would
be for the wrong day). If the close time comes before the rollover does (rollover off, bot down), it pings
Superflight Admin instead. After 6 PM the evening before, it says there's no time left for one.

**When the buttons go away:** the choices name the days: **Nothing else**, **Auto-assign Monday 11/16/2026 (the
Morning / Afternoon tabs)** (not on the weekend, when those are Friday's) and **Auto-assign Tuesday 11/17/2026 (the
dated 11/17 tabs)**. A **Tomorrow only** panel starts on the dated tabs' day; the others start on Nothing else.
Either can be changed. Right when the buttons are taken away, the bot runs a full auto-assign (stretch on, no
preview) of **that day**, for the sessions the panel's buttons are for (**Morning only** = just Morning,
**Afternoon only** = just Afternoon, any panel with both, including Tomorrow only = both): on the dated tabs if that day hasn't rolled over yet, on Morning / Afternoon if it has (a
rollover that's due always happens first). If that day has passed by then, nothing is assigned and the ping says
so. It posts one short message in the log channel, @mentioning **Superflight Admin**: "✅ **Morning and Afternoon
roster autofilled** (day)", with the **Post the roster** button under it (the details of what moved go only to the
bot's own log, since the roster gets reviewed anyway). Several panels closing at once for the same day get **one**
auto-assign and one message, and a panel that was deleted before it closed doesn't auto-assign at all. The panel
itself says just "If you can't make it, use the buttons below. They go away at (time)." Auto-assign needs a time
in "Take the buttons away at": without one the panel is still posted and the reply says nothing will be assigned.
If the auto-assign fails, the ping says so and to run `/autoassign` by hand.

**Evals in an auto-assign (once a day, Afternoon first):** someone up for an eval gets it in **one** session, not
both. The Afternoon is filled first; the Morning only gets an eval nobody has in the Afternoon, and only if the
Morning MID boxes still have at least **3 on MID and 2 on Mini Mid** afterwards (`MORNING_MID_MIN`; we'd like 4
and 3). Otherwise that eval waits for the Afternoon (or another day). Evals already on the sheet are left alone.

**Roster pictures (like the screenshots in #✦rosters):** the bot draws a picture of a roster tab straight from the
sheet: the flights, MID / Mini Mid / MEGA boxes, Standby box and Jodies, with the sheet's own colors, borders,
column widths and checkboxes. It uses Pillow (in requirements.txt). No AI or outside service is involved; it's
plain code running on the server.
- When a skip panel's auto-assign runs, the Superflight Admin ping ("roster autofilled") has a **📸 Post the
  roster** button right on it, in the log channel.
- **`/roster` → 🖼️ Update the posted roster (match the sheet)** (Superflight Admin): for an emergency change after
  the roster is posted. Fix the sheet (by hand or with commands), then pick **Morning and Afternoon / Morning only /
  Afternoon only**: the bot redraws that roster from the sheet as it is now and swaps the new picture into **the same
  message** in #rosters (an edit, so nobody is pinged again). The bot remembers each session's last posted roster
  message (`posted_rosters.json`); one posted before that is found in #rosters (the bot's last roster message for
  that session). If that day's roster isn't on the sheet any more, it says so and changes nothing. When the roster looks right, a Superflight Admin presses it and
  the pictures go out. The button knows the day and sessions, so it still works after a restart or the 7:30 PM rollover.
- **`ROSTER_POST=preview`** (in .env, the default for now): they're DMed only to `ROSTER_PREVIEW_USER`, with the message
  they'd be posted with ("@Marching Morning this is the roster for this morning (11/13) let me know if there are
  any problems"). Nothing goes in a channel.
- **`ROSTER_POST=channel`**: they're posted in #✦rosters (`ROSTER_CHANNEL`) with that message, pinging the Marching
  role. Switch to this once the previews look right.
- **`/roster`** (Superflight Admin): a form with **Which roster?** (today's / tomorrow's) and **Which session?**, then it posts
  the pictures, the same as the button.
- Names with accents draw properly. Emoji are left out because the font can't draw them. Long Jodies wrap inside their box.
  A name longer than its cell is cut at the edge, like in Sheets.

**The buttons say which day they're for,** and the bot keeps posted panels up to date. It checks every 2 minutes
and changes the labels at the 7:30 PM rollover and at midnight. The first row is the real roster's day and the
second row is the dated tabs' day: "Skip Morning" (today), "Skip tomorrow Morning", or the day's name when it's
further off. So Friday and over the weekend the buttons read "Skip Monday Morning" / "Skip Tuesday Morning".
The bot keeps a list of the panels it posts (`skippanels.json`), and on startup it also finds older panels in the
skip panel channel.

**Take the buttons away at (optional):** type a time like `6:30 AM`, `18:00`, `6pm` or `11/14 6:30 AM` (Central
time). Without a date it means today, or tomorrow if that time has passed. The panel says when the buttons go
away. At that time the bot removes the buttons, greys the panel out ("Closed... use `/skip`") and logs it.
Times are saved in `skippanel_expiry.json`, so a restart doesn't lose them. A time missed while the bot was down
is handled as soon as it's back. Blank = the buttons stay.

**`/announce`** (admin): a form with a channel picker and a text box; the bot posts it as typed. `@Role` names
(e.g. `@Marching Morning`) and `@everyone` ping.

**Smarter name suggestions:** `/status remove` only suggests people who are out; `/pair remove` only people in
a pair (`/pair add`: free trainers / people with no trainer first); `/evals remove` only who's on Ready For Eval,
plus **Everyone** to clear the list (asks first; `position` = only that list).

**Private reminders:** after a push, anyone the bot couldn't DM (DMs closed) is told how to turn them on, and every
6 hours roster people who never ran `/iam` get a reminder. Each in their own **private thread** under
#accountability-issues (only they and admins see it), at most once a week per person. Unlinked people are only
reminded when exactly one server member's name matches them, and never if that account is (or ever was) linked to
someone else or was reminded as someone else. Kept in `notices.json` next to the bot.

**#┆not-linked:** the bot keeps a **Not Linked** role on every server member who hasn't linked (with the Marching
Roles box ticked, every minute). Only that role sees #┆not-linked (made under #accountability-issues), which has
one message the bot keeps up to date: the roster names that aren't linked and how to fix it (`/iam` right there).
Once someone links, the role comes off and the channel disappears for them. Roster names the bot can't match to an
account are also listed in the log channel (no ping), at most once a week, with the `/link` command to fix them.

**Link first.** Until someone runs `/iam yourname`, every command except `/iam` and `/help` answers
"🔒 Link your Discord account to your roster name first" (only they see it). That includes Trainers and
Admins.

**One command per thing.** `/trainer`, `/trainee`, `/pair`, `/rope`, `/evaluator`, `/position`, `/status`
and `/link` each have an **action** option you pick first: **Add**, **Remove** (and **List** for
`/pair` and `/status`). Below that's written like `/trainer action:add`. (`/assign` and `/unassign` have been removed.)

**Training? follows the certs.** A new person from `/trainee action:add` has no cert, so wherever they're put
in a Command / Shadow slot (`/assign`, `/skip`) its **Training?** box is ticked, and in
MID / Mini Mid / MEGA MID they go in the IN TRAINING spots. **The MID boxes take at most 2 trainees per session** (Morning: MID and Mini Mid together; Afternoon: MEGA MID) -
trainees.** They must have a cert (C or S): someone with no cert never goes there. When they reach **C&S** (`/addcert` or
`/rope action:add`), Training? is unticked in every slot they're in, and they move from an IN TRAINING spot to an
open regular spot in that group (if there is one).

**Anyone (Prospectives included)**. For **yourself**. Leave the name blank and it uses you. Only a
Trainer (or Superflight Admin) can do these for someone else.
| Command | What it does |
|---|---|
| `/iam [name]` | Links your Discord account to your roster name (once). A name someone else already claimed can't be taken. A Superflight Admin fixes that with `/link action:add`. Blank = shows who you're linked as. Links live on the **Communication** tab: one row per roster name with their Discord username (blank until they run `/iam`). New trainees get a row automatically and removed ones are taken off |
| `/skip name session` | Marks them **Skipping** right away (Standby unticked). If they're slotted, it also pulls them out of every slot they hold on that session and fills it (see below); if not, it just marks them. `session` can be **Morning**, **Afternoon** or **Both**. The log channel post @mentions the **Superflight Admin** role. Only when they were slotted (a flight slot or a MID / Mini Mid / MEGA MID spot), since that's when the roster changed. Being in an eval counts as slotted: an **Eval Officer** who skips is replaced by the first free evaluator on the Evaluators list (none free = the eval ends); someone **being evaluated** who skips ends the eval (their preset stays). An ended eval's two rows are refilled. Ex: `/skip Roberts Morning`, `/skip Roberts Both` |
| `/status action:add category [name] [when]` · `/status action:remove [name]` | Sets your roster **Status** to AFI / Waiver / Graduating... (can't march) / back to **Good** (details below) |
| `/postboard session [hall]` | Posts the board to the board channel |
| `/me` | Your own spot(s), role, certs, trainer/trainee, Status, Ready For Eval (only you see it). Needs `/iam` first |
| `/undo` | Undoes the **last change you made** with the bot (any command, including button presses like "Yes, go ahead"). Shows what it'll undo and asks first. Run it again to go further back (up to 10). If someone changed one of those cells since, it changes nothing and tells you which. It can't bring back deleted rows (a Trainers row from `/trainer action:remove`, a Communication row). It says so. Remembered in memory only, so a bot restart clears it |

**Daily reset and push**. Only the **Superflight Admin** role
| Command | What it does |
|---|---|
| `/reset` (form: **which roster**, today's, tomorrow's dated tabs, or both, session, untick Skipping) | Shows a **preview** first, then on Yes: takes **everyone out of every marching slot** on **Morning, Afternoon or both** (`session`, default Both). Every Guide / Command / Shadow slot in every flight (eval names and old-style eval rows too) and every MID / Mini Mid / MEGA MID spot. Empties the **Jodies** box, unticks every **Training?** box (`/autoassign` ticks it again for each trainee it places) and every Skipping box (`clear_boxes: False` keeps the Skipping boxes; Standby boxes are never touched). Nobody leaves the roster. Nothing is filled back in. Run `/autoassign` for that. `/undo` puts it all back |
| `/autoassign` (form: **which roster**, today's or tomorrow's dated tabs, session, stretch) | **Standby:** anyone with Standby ticked is never slotted by autoassign (or the every-minute check). They're taken out of any flight row / MID spot they're in (not an eval; the spot is filled again) and put in the **STANDBY** box (then FILL IN AS NEEDED if it's full), so they're free to fill in where needed. `/skip` still fills from them (and unticks Standby when it does). `stretch` (default on): when there aren't enough people, someone training who already has the other cert moves over to train an unassigned trainee: `stretch:False` turns that off for this run. With stretch on it also does a **max fill** at the end: open Command / Shadow rows take anyone free (Positions-only people too, and a second certified person beside someone certified rather than an empty row, never two trainees alone), then every leftover goes to Mini Mid / MID / MEGA MID (C&S → regular spots, others → IN TRAINING spots only; at most 2 trainees in the MID boxes per session trainees, they need C or S). The normal rules still hold: a certified row needs someone with that cert, a trainee only trains next to someone certified for that position, a regular MID spot needs C&S, and nobody Skipping / not Good is used. Evals are never touched (only empty spots are filled) and standby people stay in reserve for `/skip`. Guide spots still only take people who've guided before. Shows a **preview** first, then on Yes fills every open spot on **Morning, Afternoon or both** (`session`, default Both) (flights on the board only), in this order: **1. evals**: Ready For Eval people + a free evaluator into open Command / Shadow row pairs; **2. trainer / trainee pairs**. As many as fit (a partner next to someone already there, then whole pairs into both open rows), always in the **trainee's school house** (a trainer from the other hall marches there with them, that was OK'd when they were paired); **3. Guides**. That session's Guide list on the Positions tab first (highest rope first), then anyone who's guided before; **4. Mini Mid / MID / MEGA MID**. Only from that box's list on the Positions tab (highest rope first) (C&S in regular spots, everyone else IN TRAINING; at most 2 trainees in the MID boxes per session trainees, they need C or S); **5. flights front to back** (Alpha first, Dolan and Thompson each on their own): first **every trainer / trainee pair** goes in (trainers with a trainee are slotted before anyone without one), highest on the Priority tab first (ranked by the trainer's rope); then **single people** fill the rows still open, also highest on the Priority tab first (same cert rules as `/skip`, own hall first). So ropes march up front and less experienced people toward the back. The every-minute Auto Assign check places pairs the same way. Nobody whose Status isn't Good or who's Skipping is used. Lists what's still open. `/undo` puts it all back |
| `/push session [test]` | Asks first, then DMs everyone linked with `/iam` their spot: flight, position, training, who they're with, eval / Eval Officer, MID / Mini Mid / MEGA MID. Only people slotted to march get one. Standby-only, skipping and away people get nothing. Says who couldn't be DMed (DMs closed) and who isn't linked yet. If that tab's **Jodies** box has text, it's added to every DM. **Test:** fill in `test:` with a name (e.g. `/push Afternoon test:Roberts`) and only that person gets their push, marked as a test. Nobody else gets anything, no confirm needed. Works even if they aren't slotted (it says so), and shows you the message it sent. They need to be linked with `/iam` |

**Automatic push:** on the **Communication** tab there's an **Auto Push** box (columns J-L) with a
checkbox for **Morning · 6:50 AM** and **Afternoon · 3:35 PM**. Tick one and, **Mon-Fri**, the bot DMs
everyone at that time (if the bot was down at that minute, it still sends within 15 minutes). **Last
auto push** shows when it last went out. That's also how it knows not to send twice. Both start off.

**Jodies box:** the **Morning** and **Afternoon** tabs each have a purple **Jodies** box beside the flights
(the bot adds it on startup if it's missing). Type the jodies into the big cell under the header and
every push: `/push` or the automatic one. Adds that text under each person's spot (🎵 **Jodies:**).
Leave it empty and the DMs go out without it. You can move the box anywhere beside the flights;
the bot finds it by the **Jodies** header.

**Positions tab:** a **Morning** section (**Dolan Guide**, **Thompson Guide**, **Mini Mid**, **MID**) and an **Afternoon** section
(**Guide**, **MEGA MID**) with the names the bot may put there for that session. Morning flights are split by hall, so a
Dolan flight's Guide comes from the **Dolan Guide** list and a Thompson flight's from **Thompson Guide**
(someone on a hall's list guides there whatever their own school house). `/position` with plain **Guide** on
Morning uses the person's own hall's list (remove: both lists): **highest rope
picked first** (Priority tab levels), same rope = higher on the list first. Someone on here but not on the Priority tab only
marches in their position. It was filled at first with whoever was in those spots that session; edit it
freely (names have the roster dropdown and role colors), or use the 🔒 Trainer commands
`/position action:add session position name [top]` (adds them at the bottom, or the top with `top: True`) and
`/position action:remove session name [position]` (blank position = every list that session; the names below
move up so there are no gaps). Mini Mid is Morning only and MEGA MID is Afternoon only. The MID boxes take **at most 2 trainees** per session (Morning: MID + Mini Mid together; Afternoon: MEGA MID), and they need C or S.
In MEGA MID, C&S people go in regular spots and everyone else in the IN TRAINING spots. People with a trainer /
trainee aren't put on Guide automatically.

**Priority tab:** who `/autoassign` puts closest to the **front** (Alpha), top = front. Three lists (#, Name,
Rope / Cert, Trainee): **Morning · Dolan** and **Morning · Thompson** (Morning flights are split by hall), and
**Afternoon · Everyone** (Afternoon has no hall split, so it's everyone together by rope). The default order is **Red rope → Yellow
rope → Green & Black rope (same level) → C&S with no rope → C or S only → no cert**. A paired trainee
isn't listed on their own: they march with their trainer, so the pair goes by the **trainer's** rope (the
Trainee column), and on the Morning lists the trainer is listed in the **trainee's school house**, because
that's where the pair marches (a Thompson trainer with a Dolan trainee is on the Dolan list). To configure it:
- **Levels table** (left): change a level's **Priority** number (lower = more to the front; the same number =
  the same level, like Green and Black at 3).
- **Drag people up or down inside their level** to fine-tune who goes first.
- There's no command for it. A Superflight Admin runs **`/sync`**, which re-sorts the lists by level
  (keeping your order inside each level), adds new people, moves anyone whose rope / cert / hall changed,
  and drops anyone who left the roster. `/autoassign` always uses the current ropes and levels, even
  before a sync.
- **It also updates itself:** after any command that changes a rope, cert, name, school house or pair
  (`/rope`, `/set`, `/addcert`, `/trainee`, `/pair`, `/trainer action:remove`, `/changehall`, `/undo`...),
  the bot re-sorts the tab a moment later, so that person moves into the group with everyone else at their
  new level (someone who just got a Green rope goes to the bottom of the Green / Black group).
- **A partner who can't march breaks the pair for the day:** if someone's trainer / trainee is AFI,
  skipping or not on that session's roster, they're slotted **on their own** by their own rope (by
  `/autoassign`, the every-minute check and `/skip`) instead of sitting out.
- **STANDBY / FILL IN AS NEEDED boxes** typed beside the flights count as standby, not as marching: those
  people can be slotted, and when the bot slots one it takes their name out of the box.
- **Position-only people:** someone on a session's **Positions** tab (Guide / Mini Mid / MID / MEGA MID) who
  is **not** on that session's Priority list only ever gets put in their position. Never a Command / Shadow
  row, by `/autoassign`, the every-minute check, or `/skip` (it won't pick or suggest them; a Guide
  slot can still go to someone on the Guide list). To make someone position-only, delete their row from the Priority list; `/sync` won't add them back
  while they're on the Positions tab (take them off Positions and the next sync puts them back on).
- **Positions lists go by rope too:** the bot fills Guide / MID spots **highest rope first** (same levels as
  this tab); people at the same level go in Positions-list order.

**Editing the flights** 🔒 Trainer
| Command | What it does |
|---|---|
| ~~`/assign`~~ · ~~`/unassign`~~ | **Removed (11/12/2026).** Slots are filled by `/autoassign` and `/skip`, and anything else is fixed by hand on the sheet. Their code is still in bot.py, switched off, if they're ever wanted back. |

**People, certs, Status** 🔒
| Command | What it does |
|---|---|
| `/trainee action:add name hall [role]` | Adds a new person to the bottom of **both** rosters as **AL Prospective** (or **Drill Prospective** with `role`) with their school house. If the name is already taken, it tells you to put their first initial in front (`B. Johnson`) |
| `/changehall name hall [session]` | Changes their school house to **Dolan** or **Thompson** (both rosters, or one session). Warns if they're still slotted in a flight of the other hall |
| `/addcert name cert` (**Evaluator** or **Superflight Admin** role only) | Gives them Command or Shadow (or Both). AL Prospective → `AL Prospective [C]` → `AL Prospective [C&S]`; Command/Shadow Cert → `C & S Cert`. Updates both tabs (and fixes a tab that disagrees). Reaching C&S adds them to the Trainers tab. Takes them out of that section of **Ready For Eval** (Command cert → out of Command, Shadow → out of Shadow). Roles with no cert version in the dropdown (Drill Prospective, commanders) are refused |
| `/set name level` (**Evaluator** or **Superflight Admin**; ropes **Superflight Admin** only) | Sets someone straight to **AL** (no cert), **AL C**, **AL S**, **AL C+S**, **C&S Cert**, or a **Green / Yellow / Red / Black Rope**. Up or down, on both tabs. Sets their Role and their name tag (`[G] [Y] [R] [BR]` for a rope, none otherwise, in their flight / MID slots too). Leadership roles (AL Commander, Superflight Admin...) are kept; a rope then only changes the tag. Then: Training? is ticked / unticked in their Command / Shadow slots to match, reaching C&S does the same as `/addcert` (off their trainer, onto the Trainers tab, off Ready For Eval), and dropping below C&S warns if they're still on the Trainers tab |
| `/endeval` (**Evaluator** or **Superflight Admin** role only) | A private message with three dropdowns: **who** was evaluated (everyone on Ready For Eval, e.g. "Trinh: Command"), **Pass ✅ / Fail ❌**, and the **Evaluator** (filled in with you, changeable to anyone on the Evaluators list). **Next** opens the form: **number of demerits**, **demerits** (one per line, optional) and **comments**. (A form holds only 5 questions, hence the dropdowns first.) On Submit, for both Pass and Fail: they come **off Ready For Eval**, and if they're in an eval slot (either session), **they and their Eval Officer are taken out of the flight** with the rows left open. Old-style eval rows get their Command / Shadow label back. A **Pass** also gives the cert for that eval, the same as `/addcert`. Then it posts the write-up in **#evals**: name, "Command Evaluation", the full date (11/13/2026), "Evaluator: Name", "2 demerits" plus each one, "Comments: ...", and Pass ✅ / Fail ❌. If it can't post there, it gives you the text to post yourself. After a Fail, put them up again with `/evals action:Add` |
| `/evals action [name] [position]` | **Add** = "put your trainee up for an eval." Puts them on the **Ready For Eval** tab under **Command** or **Shadow** (default: the cert they don't have yet), with their school house, who added them, and the date. It doesn't slot the eval; `/autoassign` does that and picks the evaluator. **List** (or a blank name) = show the tab plus eval requests from the Schedule Form. **Remove** takes them off (the name list shows who's on it, plus Everyone to clear it). **Re-evals:** someone who already has that cert (or is C&S) gets a warning and a Yes / Cancel (C&S with no position: pick Re-eval Command or Shadow); on Yes they're added as **Name [Re-Eval]** (e.g. `Neumann [Re-Eval]`, the tag takes the rope tag's place there), `/autoassign` slots it like any eval, and `/endeval` takes the re-eval row off the list |
| `/trainee action:remove name` | Asks first, then takes them off **both** rosters: everyone below moves up a row (no gaps, the flights don't move). Also clears their Guide/Command/Shadow slots, unpairs them (or marks them Removed if they were a trainer), and takes them off Ready For Eval. Side groups and eval rows can't be edited by the bot, so it tells you if they're still listed there |
| `/status action:add name category [when]` | Sets their roster **Status** to **AFI / Waiver / Paperwork / Misc. / Graduating / Bracer Brief / CQ**. They can't march. `when` = both sessions (default), mornings only, or afternoons only. (There's no Unable to March tab any more: Status is the list.) |
| `/status action:remove name` | Sets their **Status** back to **Good** |

**Ropes**. Only people with the **Superflight Admin** Discord role (`ADMIN_ROLE` in `.env`)
| Command | What it does |
|---|---|
| `/rope action:add name rope` | Green / Yellow / Red / Black. Sets their Role to `<Color> Rope` and their name tag to `[G] [Y] [R] [BR]` on both tabs and in their flight slots. Leadership roles (AL Commander, Superflight Admin...) are kept and only the tag changes; names with another tag like `[MG]` keep it. A rope = C&S, so they're unpaired from their trainer, added to the Trainers tab, and taken off Ready For Eval |
| `/link action:add user name` · `/link action:remove user` | Set or remove someone's Discord ↔ roster link (e.g. someone claimed the wrong name with `/iam`) |
| `/evaluator action:add name` · `/evaluator action:remove name` | Adds / removes someone on the **Evaluators** list (Ready For Eval tab). Adding shows their Morning / Afternoon boxes right away. Removing moves the people below up so there are no gaps |
| `/rope action:remove name [new_role]` | Takes the rope tag off and sets the Role to `new_role` (default `C & S Cert`). Warns if they're no longer C&S but still on the Trainers tab |

**Trainers** 🔒 (except `/pair action:list`)
| Command | What it does |
|---|---|
| `/pair action:add trainer trainee [training_for] [replace]` | Pair a C&S trainer with a trainee |
| `/pair action:remove name` | Break up a pair (trainer stays on the tab) |
| `/pair action:list` | All pairs, trainers without a trainee, and single-cert people with no trainer |
| `/trainer action:add [name]` | Add a C&S person to the Trainers tab. Leave the name blank to add every C&S person who's missing. Also brings back someone who was removed |
| `/trainer action:remove name` | Take someone off as a trainer. Their trainee is unpaired. Their row is **deleted**. Their name goes on the hidden **Removed Trainers** tab so the bot doesn't add them back on startup; `/trainer action:add name` brings them back and takes them off that list |

**Looking**
| Command | What it does |
|---|---|
| `/help` | Every command, grouped (only you see it) |
| `/check session` | Finds problems: slotted but skipping / away / wrong school house / Status not Good, someone in two places, names not on the roster, open slots, and C-only/S-only people sitting on the position they already have |
| `/certs session` | Who has C only, S only, C&S, and whether they're on the position they still need |
| `/board session [hall]` | Every flight plus the side groups (🎓 = training) |
| `/who name` | Role, certs, school house per session, status, and every spot they hold |
| `/available session [hall]` | Who's free, grouped by cert, plus who's away and why |
| `/status action:list` | Everyone whose Status isn't Good, per session |

Flights can be typed as a letter or name (`B` = Bravo). Names autocomplete and can be typed loosely.

### Evals get slotted automatically
Someone on **Ready For Eval** gets an eval slot as soon as there's:
- a flight with **both rows of that position open** (both Command rows for a Command eval), and
- an evaluator on the Evaluators list who's **green** (free) that session.

The rows keep their Command/Shadow labels. The person being evaluated goes in the certified row with
an eval tag where their rope tag normally is (`Roberts [Comm Eval]` / `[Shad Eval]`), and the evaluator
goes in the other row as `Antonio [Eval Officer]`. Their own hall is tried first, then the other hall.
**Only people who aren't already slotted** (flight or MID box) get an eval. It never pulls someone out of their spot. `/evals` tells you when that's why they're waiting. The tagged names aren't in
the name dropdown, so the sheet may mark those cells with a small red corner; that's expected.

It's checked:
- right after `/evals` adds someone (Morning first, then Afternoon),
- whenever `/skip` or `/unassign` frees a slot. An eval gets it **before** standby/extras, and
- **every minute** in the background **while the Auto Assign box is ticked** (Communication tab, under Auto Push, it starts ticked; untick it to stop the background check, `/autoassign` still works), so a pair that opens any other way (`/reset`, `/assign` moving someone, an edit on the sheet) is caught too. Right after the evals, the same check also puts **as many trainer / trainee pairs as fit** into open row pairs (or next to a partner who's already slotted). Those placements are posted in the log channel. One eval per person per day: once someone's been `[Comm Eval]` / `[Shad Eval]`, they aren't slotted again until tomorrow. Everyone else is only filled by `/autoassign` (or `/skip` for the slot it frees).

When the eval's done, an Evaluator runs `/endeval` (Pass / Fail form), which takes both of them out of the flight. An
evaluator who's currently `[Eval Officer]` shows **Evaluating** (red) on the Evaluators list.

**Run once boxes:** the Auto Assign and Marching Roles boxes on the Communication tab each have a **Run once**
checkbox next to **On?**. Tick it (anyone who can edit the sheet) and within ~20 seconds the bot runs that job once:
a full `/autoassign` on Morning and Afternoon (no preview, and `/undo` can't put it back), or a Marching roles
update. Unticks the box, and posts what it did in the log channel. Works whether **On?** is ticked or not.

### @Marching Morning / @Marching Afternoon
While the **Marching Roles** box on the Communication tab is ticked (under Auto Assign; starts ticked), every
minute everyone linked with `/iam` who has a spot on that roster (flight slot, eval, MID / Mini Mid / MEGA MID)
and isn't skipping / away gets that session's role, and anyone who doesn't loses it. So `@Marching Morning`
pings only the people marching Morning. **From 5 PM** (`MARCH_ROLES_NEXT`) the roles follow **tomorrow's**
roster (the next marching day: Friday after 5 PM and the weekend = Monday's). Until the 7:30 PM rollover that's
the dated tabs (re-read every 2 minutes); after it, Morning / Afternoon. Before 5 PM on a weekday: today's. Unticked = the roles are left as they are. People who aren't linked never
get it. The Discord roles must exist with those exact names, below the **Roster Bot** role, and the bot needs
**Manage Roles**. (The bot can't list server members, so it reads each linked person's roles once an hour; a role
someone adds or removes by hand is corrected within the hour.)

The same box also keeps the **@Trainer** role on exactly the people listed as trainers on the **Trainers** tab,
and the **@Evaluator** role on exactly the **Evaluators** list on the Ready For Eval tab (linked with `/iam`):
added = gets it, taken off = loses it (both lists are re-read every 2 minutes). Those roles also unlock the bot's
trainer / evaluator commands. A role above **Roster Bot** in the server's role list can't be given by the bot.
It posts a warning once in the log channel and skips that role until Roster Bot is moved above it.

### How `/skip` picks a replacement
Anyone who isn't already slotted or in a side group that session, isn't skipping, and whose Status is
Good can be picked. **Extra** = that kind of person who isn't on
standby. Standby just goes first. People from the flight's own school house come first; people from
the other hall come after all of them (the reply says "Thompson → marches to Dolan").

**If the open slot is a training slot (Training? ticked):**
1. Standby, working toward this position (C only on a Shadow slot / S only on a Command slot)
2. Extra, working toward this position
3. Standby, no cert yet
4. Extra, no cert yet
5. Standby, certified
6. Extra, certified

**If the open slot is a certified slot:**
1. Standby, certified
2. Extra, certified
3. Standby, working toward it (goes in as training)
4. Extra, working toward it
5. Standby, no cert yet
6. Extra, no cert yet

**A trainee's spot next to their trainer** goes to someone free who needs that cert and has no trainer
of their own (standby first, then extras), for the day.

**Guide slots:** standby first, then extras. Only people who have guided before or are on that
session's **Guide** list on the Positions tab (`/position action:add`): Morning: that flight's hall list (**Dolan Guide** /
**Thompson Guide**).

**Partner busy → paired up for the day:** if someone's trainer or trainee is already busy somewhere they
can't march next to them (in an eval, as Eval Officer, in a Guide / MID spot, or in a row with no room
beside them), they're free for the day. A free trainer and a free trainee like that are put together as a
pair **for today only** (the trainer certified for that position, the trainee not; in the trainee's hall;
the Trainers tab doesn't change). E.g. Kwong is Eval Officer and Scott's trainee Roberts is in a Command
eval → Scott marches with Kwong's trainee Rivas. Anyone still left goes in on their own. Both `/autoassign`
and the every-minute check do this.

**Pairs get rows first, rank decides the front (`/autoassign`):** trainer / trainee pairs are still slotted
before single people (so a pair is never split for lack of rows), but once everyone's placed the Command / Shadow
row pairs that run filled are put in rank order front to back (per hall and position, by the certified person's
own rank), open rows at the back. So a Yellow Rope without a trainee isn't stuck in the last flight. Rows that had
people before the run and evals don't move. A trainee only borrows their trainer's rank while marching **with**
them; on their own (a single, a Guide, a MID box) they go by their own level.

**Not enough people → stretched (`/autoassign` only):** after everyone's been placed, if a Command / Shadow
row pair is still empty and a trainee is left out because nobody certified is free to march with them, someone
who's marching as a trainee but already has the *other* cert (e.g. Dillard has Shadow, training Command next to
his trainer) moves to that empty row pair as the certified one and trains the left-out trainee there. Their
trainer keeps marching, and the row they left is filled again if anyone fits (often another left-out trainee).
It only happens when it gets more people marching, and it repeats until nothing more fits. Own hall is tried first.

**`/autoassign` makes room for evals:** someone on Ready For Eval who's already slotted (a regular row, MID...)
is moved into an eval anyway, and if every evaluator is busy, one is moved out of a MID / Mini Mid / MEGA MID
spot first (then out of a flight row) to be their Eval Officer. If no Command / Shadow row pair of that position
is open, the eval takes over the one that's cheapest to clear. The fewest people to move (a lone marcher
first), then the pair the person is already in, then the back of the formation; never a pair with an eval in it
(whoever steps out is placed again if there's room). The spots people leave are filled again in the same run, and the reply says who moved.
Nobody is moved unless the eval actually happens. The every-minute check never moves anyone.

**Evals are only slotted by `/autoassign`:** `/evals` just puts someone on the Ready For Eval list, and the
every-minute check only places trainer / trainee pairs. `/autoassign` puts everyone on the list (who doesn't
have that cert yet and isn't already in an eval) into an eval with an evaluator. There's no once-a-day limit.
Don't like who it picked? `/set what:Evaluator name:<person being evaluated> evaluator:<who you want>`. The
evaluator swaps with whoever had it: if they were Eval Officer in another eval, that eval gets the old
officer; if they were marching (a flight row or MID), the old officer takes their spot; otherwise the old
officer just comes out. `session` = Morning, Afternoon or Both (default Both).
The other side: `/set what:Evaluee name:<who should be evaluated> evaluator:<that eval's Eval Officer>` puts
someone else in as the person evaluated. The old one swaps with them the same way (into the eval they were being
evaluated in, or the row / MID spot they had, or out). Someone who's an Eval Officer themselves can't be moved in;
if the new person already has that cert, the reply says it's a re-eval.
**Presets:** if the eval hasn't been slotted yet, either `/set what:Evaluator` (name = evaluee) or
`/set what:Evaluee` (evaluator = who'll evaluate) saves the pairing instead (🔖, shown in `/evals`). When
`/autoassign` slots that person's eval it uses that evaluator. Moving them out of their row / MID spot if they're
marching. Even if they're not on the Evaluators list. If they're busy in another eval, the eval waits for them.
`/endeval` uses the preset up; taking the person off Ready For Eval clears it. Kept in `eval_presets.json`.

**Evals spread out:** a new eval goes in a flight that doesn't already have one (own hall still comes
first), so two evals only share a flight when there's no other open row pair. Evals still go to the front
flights (ahead of everyone), one per flight. If a flight ends up with two (e.g. a Command and a Shadow eval), the
extra eval pair swaps rows with the same-position pair in the frontmost flight (same hall) that has no eval.

**Who counts as certified:** only the role / name tag (and the Role Key). Sitting in a row with Training?
unticked doesn't make someone certified. (Guides: having guided before still counts.)

**One certified person per row pair:** a Command / Shadow row pair gets exactly one person certified for
it. If the other row is empty or has a trainee, only a certified person can fill the slot. If the other row
already has someone certified, only someone **without** the cert goes next to them (as training). Never a
second certified person; if nobody uncertified is free, the certified person **marches alone** and the row
stays open. Same for `/autoassign` and the every-minute check. (People already slotted aren't moved:
`/reset` then `/autoassign` re-does everything this way.)

It changes the slot's name, flips Training? only if it needs to, and unticks the replacement's
Standby. The person who's out is marked **Skipping** (their Standby unticked). If nobody fits, the slot stays open and it says so. The reply lists the next
few options with why they qualify, in case you'd rather `/assign` someone else.

## Setup (about 15 minutes)

### 1. Make the Discord bot
1. Go to https://discord.com/developers/applications → **New Application** → name it.
2. **Bot** tab → **Reset Token** → copy it into `.env` as `DISCORD_TOKEN`.
3. **OAuth2 → URL Generator** → tick `bot` and `applications.commands`. Under bot permissions tick
   *Send Messages* and *Embed Links*. Open the generated URL and add the bot to your server.

### 2. Give the bot access to the sheet
1. Go to https://console.cloud.google.com → create a project (any name).
2. **APIs & Services → Library** → enable **Google Sheets API**.
3. **APIs & Services → Credentials → Create credentials → Service account** → finish → open it →
   **Keys → Add key → JSON**. Save the downloaded file next to `bot.py` as `service_account.json`.
4. Open that JSON, copy the `client_email` (ends in `iam.gserviceaccount.com`).
5. In the Google Sheet click **Share** and give that email **Editor** access.

### 3. Run it
```
pip install -r requirements.txt
cp .env.example .env      # then fill it in
python bot.py
```
When it prints `commands synced`, type `/` in your server.

It only runs while that window is open. To keep it up 24/7, put it on a free/cheap host
(a Raspberry Pi, Oracle Cloud free tier, Railway, or a $5 VPS). Same three commands.

## Notes
- **Every reply is private**. Only the person who ran the command sees it (Yes / Cancel questions too).
  What everyone sees: the **log channel** (every change), `/postboard` in the board channel, and `/push`
  DMs. One exception: when a trainer is out, `/skip`'s "can the trainee go with another trainer?"
  question is posted in the channel, because the trainers it @mentions have to see it to answer.
- **Crash alerts** go to the log webhook: a command that fails unexpectedly (with the error), a failed
  automatic push, setup problems on startup, and "🟢 Roster bot started" every time it starts. If the
  whole bot crashes, systemd runs `notify_exit.py` (`ExecStopPost=` in `superflight.service`), which
  posts "💥 The roster bot crashed". Systemd restarts it 10 seconds later.
- The board shows Dolan Alpha-Charlie, Thompson Alpha-Hotel, and Afternoon Alpha-Hotel (`BOARD_FLIGHTS`).
- Blocks are found by header text ("Flight", "Training?", "Roster", "Skipping", "Dolan or
  Thompson?"). Moving things is fine; renaming those headers will break it.
- Role and school house are dropdowns on the sheet, so the bot only ever writes values from those lists.
- Names on the roster must be unique. Two people with the same last name: put a first initial in
  front of one (`B. Johnson`). The bot treats `B. Johnson` and `Johnson` as different people.
- A webhook can only *post* messages, which is why a separate bot is needed for commands. Keep the
  webhook URL out of anything public. Anyone with it can post in that channel.

## Drill team: the Drill Reqs tab and /drillteam
- **Drill Reqs tab** (one row per Drill-side person):
  - **A-X**: name, first name, rank, Active / Inactive, position (Prospect / Black Rope / Officer), officer position, Regulation / Freestyle / Guidon, projected graduation, drill start, phone, Discord ID; then the 9 requirements (Creed, Jodie, Shadow, Command, 60s, Transitory, Reveille, Retreat, Interview) with Completed / Remaining.
  - **Z-AE**: Requirement Log, newest first.
  - **AG-AH**: Officers, filled from the officer positions.
  - Copied once from the old Drill Team Roster sheet on 11/19/2026. It isn't locked: edit it by hand or with /drillteam.
- **Every 5 minutes the bot**:
  - adds a row for every Drill-side person on the roster
  - spells names like the roster
  - sets Position from the rope (an officer position = Officer)
  - ticks Shadow / Command once they have that cert
  - counts the totals
  - copies phone numbers to the **Communication** tab's **Phone** column (G)
  - never removes anyone
- **/drillteam**, a menu:
  - Record a completed requirement (anyone, for themselves; it only saves with the Drill officer who passed them; it goes in the Requirement Log and the log channel)
  - Look up a member
  - My drill info (phone, rank, graduation, drill start)
  - Set myself Inactive
  - Help
  - Drill officers / Drill Team Officer role / Trainers / Superflight Admin only: set or clear an officer position, set teams, Active / Inactive, remove someone
- **Add me to the roster**: people who join as Drill Prospective get a second step (phone, rank, graduation date, drill start date).
