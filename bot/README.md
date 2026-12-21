# SuperFlight Bots: how to use them

There are three bots. They all work from the same Google Sheet.

| Bot | Where | What it's for |
|---|---|---|
| **Roster Bot** | SuperFlight server | Builds and posts the Morning / Afternoon rosters, handles skips, evals, trainers, accountability |
| **Drill Bot** | Drill team server | Drill requirements, the Drill team panel, weekly duties, event reminders |
| **AL Bot** | AL server | AL requirements, the AL panel, AL weekly duties |

The **sheet is the source of truth.** Edit it and the bots follow within a minute. Each bot button or command
also re-reads it first.

---

## Everyone

**1. Link your Discord (once).** Press **Link my Discord** (or use `/iam`) and pick your name. Without this
the bots can't DM you or know which roster name is you.

**2. See your spot.**
- The roster is posted in **#rosters** every evening at **6:30 PM** for the next day.
- On march days you also get a **DM with your spot**: Morning at **6:50 AM**, Afternoon at **3:35 PM**.
- `/info` shows your spot, certs and trainer at any time.

**3. Can't make it? Skip, don't message.**
- Use the **Skip panel** buttons, `/skip`, or the website. The bot takes you out and fills your spot right away.
- The panel closes at **6 PM the evening before**.
- Skipping **after the roster is posted** (after 6:30 PM) is a **late call-out**. It counts as a strike unless
  an admin excuses it, and you can ask to be excused when you skip.
- **3 unexcused** late call-outs / no-shows = **de-rope** (ropes) or **removed from the roster**
  (prospects). A strike expires after 1 month.
- AFI, graduating, CQ and the like: still use **Skip**, or ask an admin to set your **Status**.

**4. Spot looks wrong?** Press **Something wrong?** under the posted roster. Pick the reason and the bot fixes
it if it can (wrong position, wrong hall, not next to your trainer…).

**5. Requirements (Drill / AL).**
- Record what you passed from the team panel (**Record requirement(s)**).
- The officer you name gets a **DM to confirm**. It's saved when they press **Yes**, and you get a DM either way.

**6. Events / practices.** When check-in opens you'll see it in **#check-in**. Tap **Check in** and type the
4-digit code shown at the event. Checking in after the late time (if there is one) counts as late.

---

## Trainers, evaluators and officers

- **Pairs:** `/pair` adds or removes a trainer + trainee. Paired people march side by side. The trainee goes in
  the trainee's school house, and the trainer comes along.
- **Evals:**
  - Put someone on **Ready For Eval**; the bot slots the eval and an Eval Officer by itself.
  - After the eval, end it with **End the eval** (the DM button, or the Evals panel). `/stats` shows anyone's
    eval history.
  - Passing gives the cert automatically.
- **Positions tab:** who can be a Guide / Mini Mid / MID / MEGA MID (`/position`).
- **Drill team panel** (`/drillteam`): requirements, members, officers, teams, weekly duties, and
  **📣 Event reminders**. Event reminders are the Sunday / Tuesday posts in the Drill server. You can change
  their text, day, time, channel and who they ping, and turn each one on or off. New ones start **off**.
- **AL panel** (`/alteam`): record requirements, check progress, officer tools.

---

## Superflight Admin: what's automatic, and what's yours

**The daily cycle runs by itself:**

| When | What happens |
|---|---|
| 7:30 PM | Rollover: tomorrow's roster moves onto Morning / Afternoon, and a **Skip panel** goes up for the next day |
| 6:00 PM (evening before) | Skip buttons close → **auto-assign** fills the whole roster → quick tidy |
| 6:30 PM | **Check before posting** → posted in #rosters automatically |
| Anytime after posting | **Late call-outs** refill themselves, the posted picture is redrawn, moved people get a DM, and #accountability-issues + the Accountability tab are updated |
| 6:50 AM / 3:35 PM | Everyone is DMed their spot |

**The roster fixes its own mistakes.** Every couple of minutes, any roster that's been filled or posted and
hasn't marched yet is checked. Problems are fixed on the spot, with no ping:
- someone in two places: the spot they were put in last stays;
- someone in a MID box who isn't a rope or officer;
- a trainee alone, an empty Guide, a MID box under its minimum, or a hole in front.

The fix shows in #logs with an **Undo** button. A posted roster is redrawn, and anyone moved gets a DM. The bot waits
until nobody has edited that tab for 3 minutes, so it never interrupts you. If you put a fix back by hand, it
leaves your version alone.

**You only need to step in when you're pinged in #logs.** That happens when:
- the roster has an error the bot really couldn't fix, so the post is held. Fix it on the sheet and the roster
  **posts itself within 2 minutes**. **Post the roster** posts it as it is;
- someone asks to be excused for a late call-out (press **Excuse** or **Don't excuse**);
- a "Something wrong?" report the bot couldn't understand comes in.

**Your hand edits are respected.**
- Anything you change on a roster tab is **never undone**. The bot only fills gaps around it.
- Hand edits are posted in #logs, short, so others can see what changed.
- Setting someone's **Status** (AFI, Graduating…) or ticking **Skipping** on the sheet takes them off the roster
  and refills their spot within ~2 minutes, with no strike.

**Handy tools** (`/roster` menu or the website):
- **Fill open spots:** fills gaps without moving anyone.
- **Reassign:** rebuilds the roster from scratch. Avoid this on a posted roster: everyone's spot changes.
- **No SuperFlight on a day:** skips a day (no panel, no roster, no post).
- `/event`: adds a practice; excuse someone.
- `/status`: sets someone's Status.

**Sheet tabs you'll edit:**
- **Positions**: Guide / MID lists.
- **Priority**: front-to-back order.
- **Trainers**: pairs.
- **Role Key**: roles, colors and tags.
- **Status column** on the roster.

**Two things to keep in mind:**
- **Make the STANDBY box big enough.** People who don't get a spot are listed there, and they're first in
  line when someone calls out.
- People can only march MID if they're a **rope, an officer, or a retired officer**. When you clear an officer
  position (Drill panel → **Clear / retire officer**), pick **Retire** to keep them MID-eligible.

---
---

## How it works (the logic)

### How Roster Bot builds a roster (auto-assign)
In this order, for each session:
1. **Main Guide** → Flight Alpha's Guide spot.
2. **Evals**: everyone on Ready For Eval gets an eval row pair and a free Evaluator. If needed, someone is moved
   out of a spot to make it happen.
3. **Guides**, per hall:
   1. the hall's **Guide list** on the Positions tab;
   2. a Drill team member with **Guide 60s** done (Drill tab) who can be spared, meaning free or marching alone;
   3. **Guide in Training** (never Flight Alpha).

   **Only 2 real Guides per roster** (a real Guide = anyone not on the Guide in Training list). The first flight
   of each school house always gets one; every Guide spot behind them goes to **Guide in Training** people. If
   none are free, that spot stays open.

   The **Drill Master and Drill Vice Comm. are never Guides**. They always march MID.
4. **MID boxes** (Mini Mid / MID / MEGA MID): from their Positions lists, ropes and officers only.
5. **Trainer + trainee pairs** side by side (certified row + training row), front to back.
6. **Everyone else** by the **Priority tab**: the most experienced at the front. Leftover ropes and officers
   go to MID.
7. **MID is never below its minimum** (MID 2, Mini Mid 2, MEGA MID 4). If no one's free, the
   **lowest-priority** person who can march MID goes up. Someone from a flight **behind** them takes their row,
   so the gap ends up at the **back**.
8. Anyone with no spot left goes in the **STANDBY box**. No extra flights are started.

Rules it never breaks:
- A trainee never marches without someone certified next to them.
- Nobody is put in a spot they're not certified for.
- Someone who's Skipping or has a Status that isn't Good is never slotted.

### What happens when someone calls out
1. Their spot is filled: Standby / extras first. A trainer's **trainee stays** and someone certified takes
   the trainer's row: someone free, else someone from MID, else someone from a flight behind.
2. A Guide spot is filled from the hall's Guide list, then Guide 60s people.
3. A MID box that drops below its minimum is refilled (see step 7 above).
4. **Gaps always go to the back of the formation**: a front hole is filled by moving someone up from the
   back-most flight.
5. If the roster was already posted, the picture is redrawn and everyone who moved gets a DM.

### The 6:30 PM check before posting
- It looks for errors: a trainee alone, someone slotted who can't march, a MID box below its minimum, or no
  Guides at all.
- If the tab wasn't hand-edited, it **reassigns** that session to fix them.
- If it was hand-edited, it only **fills gaps**.
- Open spots caused by too few people **don't** stop the post. Real errors do: the post is held and SFA gets
  pinged.

### How Drill Bot works
- Lives in the **Drill team server**. It uses the **Drill** tab on the sheet: the Officers table, the team
  roster, the requirement checkboxes and the Requirement Log.
- **Drill team panel**: register, record requirements (the named officer confirms by DM), look up a member,
  set officers / teams.
- When someone finishes every requirement, the BRG is pinged.
- **Weekly duties** (Wolfpack Wednesday / IP Tour): sign-up panel, notify, weekly reminder DMs.
- **🚩 Flag detail** (separate from weekly duties: the Drill panel's **Flag detail** button / `/drillteam` → 🚩 Flag detail, or the website's Flag detail page under Teams): a Mon–Fri
  week of Reveille (F, H, HA, OIC + 15 Road Guards) and Retreat (F, FA, H, HA, OIC, VC + 15 Road Guards).
  - Ropes and officers are on every day; they **Call out** by the night before - pick the day(s), then the session
    (Reveille / Retreat / Both). Sign-ups and Undo work the same way.
  - Prospects **Sign up** for days. F / FA / H / HA go first to anyone who still needs that ceremony's req
    (prospect, then rope, then officer), then everyone else (prospect, rope, officer) - a better-placed person takes a
    bot-placed spot, the other one becomes a Road Guard.
  - OIC = officers only; VC = ropes or officers. Empty spots refill by themselves.
  - **Flag detail sign-up panel** (🚩 Flag detail → Post the flag detail sign-up panel, or the website's Flag
    detail page): **Sign up** (prospects), **Call out** (ropes / officers), **Undo**, **My spots** for the current
    week, with each day's counts kept up to date; **See the board**; **Start a week** (Drill officers - the
    panels switch to it). Posted panels are tracked in flag_panels.json.
  - Posted mid-week, it only covers what's left (e.g. today's Retreat + tomorrow). A ceremony locks when it starts
    (Reveille 05:40, Retreat 18:30 - FLAG_REVEILLE / FLAG_RETREAT in .env). At those times Drill Bot DMs everyone
    on that ceremony their spot (who has the flag spots + the Road Guard count). Posted the day before or the same day,
    call-outs stay open until the ceremony. Prospects can sign up until the ceremony starts.
  - Drill officers drag people between spots on the website, add and take people off. Their moves are never
    undone, and someone taken off a ceremony isn't put back.
- **Event reminders**: weekly posts in a channel (e.g. Sunday 3:00 PM and 4:15 PM in #announcements
  @everyone; Tuesday 4:00 PM to Officers). The text and on/off are set from the panel or the website.
- An officer position on the Drill tab gives that person the matching roster Role and Discord role.
- **Drill server roles** follow the Drill tab every 5 minutes: officer positions, **Retired …** roles, **Black Rope**
  (Prospective comes off), **Prospective** for prospects, and Regulation / Freestyle / Guidon. Black Rope is never
  taken away; a mismatch is reported in #logs instead. Someone with no team ticked is left alone.
- **Set teams → Add someone to both rosters** puts someone on the Drill tab and the AL tab, then sets their Drill
  team(s).

### How AL Bot works
- Lives in the **AL server**. It uses the **AL** tab: phases (Clear / Green / Yellow / Red rope), each
  requirement and who can sign it off.
- **AL panel**: record requirements (the signer confirms by DM), see your progress, officer / Req Wolf tools.
- What you can work on depends on your rope.
- **AL weekly duties** work like the Drill ones, sent by AL Bot. AL has a third duty: **IP Pickup**.
- **AL server roles** (AL Bot, from the AL tab; needs **Manage Roles**):
  - each officer position → its role (Commander, Vice Commander, Req Wolf, Pack Liaison, Curator, Tech Wolf), plus
    **Officer**;
  - ropes → Green / Yellow / Red Rope, and **Prospective** with no rope yet. A higher rope in Discord than the tab
    shows is never taken; it's reported in #logs;
  - clearing an AL officer with **Retire** → their **Retired …** role.
- **Sign-up sheet for a day** (both teams): the **Post a sign-up sheet** button on the Drill / AL panel (or the
  website) posts "who's coming on <day>?" in that channel. Pick one duty, **All duties** (a button each) or
  type anything else. People press **Sign me up** / **Take me off**. It closes by itself after the day.
- **Post the duty sign-up panel** asks **Which day?** Blank = this week's panel, as before. A day = a sign-up for
  that day, kept a year. **Sign-ups by day** (menu or the website's Weekly duties page) shows who did what on
  each date.

---

*Setup, file list and the full technical detail are in **TECHNICAL.md**.*
