"""Upload the whole SuperFlight project to the private GitHub repo - safely.

    python publish.py            check every file, then upload (only if nothing personal / secret is found)
    python publish.py --check    only check, upload nothing
    python publish.py "note"     upload, adding your note to each changed file's line

What it does:
  1. Takes every project file git would track (.gitignore already leaves out .env, service_account.json, the bot's
     saved data like *.json / *.db, node_modules ...). A few file kinds are refused even if .gitignore misses them.
  2. Reads every one of those files and looks for:
       - the REAL values in bot/.env, website/.env.local, bot/service_account.json and bot/ms_token.json
         (tokens, keys, webhooks, sheet IDs - whatever is in there now)
       - anything that looks like a key or token (Discord bot tokens, Google / GitHub / OpenAI keys, private keys,
         Discord webhooks), Discord user / channel IDs, Google Sheet / Form IDs, email addresses, phone numbers,
         IP addresses
  3. Anything found -> NOTHING is uploaded; it lists each file and line (the value is hidden) so you can move it to
     .env. Something checked by hand and fine to upload can be added to .publish-allow (one value per line).
  4. All clear -> the files are copied into .github-upload/ (a separate copy with only clean snapshots - your own
     project's history never goes to GitHub) and pushed.
"""
import os
import re
import shutil
import subprocess
import sys
import json
import datetime

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = "https://github.com/brodyroberts1235/superflight-bot.git"
UPLOAD_DIR = os.path.join(ROOT, ".github-upload")
ALLOW_FILE = os.path.join(ROOT, ".publish-allow")
AUTHOR = ["-c", "user.name=brodyroberts1235", "-c", "user.email=brodyroberts1235@users.noreply.github.com"]

SECRET_FILES = ["bot/.env", "website/.env.local", "website/.env", "bot/service_account.json", "bot/ms_token.json"]
# never uploaded, whatever .gitignore says
REFUSE_NAME = re.compile(r"(^|/)(\.env(\.(?!example$)[^/]*)?|service_account[^/]*\.json|[^/]*token[^/]*\.json|"
                         r"[^/]*\.(db|sqlite|pem|key|p12|pfx)|bot/[^/]+\.json)$", re.I)

PATTERNS = [
    ("Discord bot token", re.compile(r"[MNO][A-Za-z0-9_-]{23,25}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{27,}")),
    ("Discord webhook", re.compile(r"discord(?:app)?\.com/api/webhooks/\d+/[A-Za-z0-9_-]+")),
    ("private key", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
    ("Google API key", re.compile(r"AIza[0-9A-Za-z_-]{35}")),
    ("GitHub token", re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}")),
    ("API key", re.compile(r"\bsk-[A-Za-z0-9_-]{20,}|\bxox[baprs]-[A-Za-z0-9-]{10,}")),
    ("Google Sheet / Form ID", re.compile(r"(?<![A-Za-z0-9_-])(?=[A-Za-z0-9_-]{44}(?![A-Za-z0-9_-]))(?=[^\s]*\d)"
                                          r"(?=[^\s]*[a-z])(?=[^\s]*[A-Z])[A-Za-z0-9_-]{44}")),
    ("Discord ID", re.compile(r"(?<!\d)\d{17,20}(?!\d)")),
    ("email address", re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")),
    ("phone number", re.compile(r"(?<!\d)\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}(?!\d)")),
    ("IP address", re.compile(r"(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])")),
]
OK_EMAIL = re.compile(r"@(users\.noreply\.github\.com|example\.(com|org)|\S+\.iam\.gserviceaccount\.com\.example)$", re.I)
OK_IP = {"127.0.0.1", "0.0.0.0"}
NOT_UPLOADED = re.compile(r"(^|/)(AGENTS|CLAUDE|GEMINI)\.md$|(^|/)\.(claude|cursor)/", re.I)   # (coding-tool notes)
PUBLIC_JSON = {"type", "token_uri", "auth_uri", "auth_provider_x509_cert_url", "universe_domain", "token_type", "scope"}
HASHES_ONLY = re.compile(r"(^|/)package-lock\.json$")   # (download checksums look like IDs - only real values checked)

# What each file is: GitHub shows this next to the file (each file is its own commit). A folder shows its README's line.
NOTES = {
    ".gitattributes": "Line endings: LF for text files, images kept as binary",
    ".gitignore": "Keeps secrets, the bot's saved data and build output out of git",
    "README.md": "What SuperFlight is, how the bot and website fit together, and how to hand it over",
    "Upload to GitHub.bat": "Double-click to check for secrets and upload to GitHub",
    "publish.py": "Checks every file for secrets and personal info, then uploads a clean copy to GitHub",
    "bot/.env.example": "Template for the bot's settings and secrets (all values blank)",
    "bot/README.md": "The Roster, Drill and AL Discord bots: how to use them",
    "bot/TECHNICAL.md": "How every part of the bots works, and setting them up from scratch",
    "bot/apps_script.gs": "Google Apps Script that tells the bot whenever the sheet is edited",
    "bot/bot.py": "The Roster, Drill and AL bots plus the website's API, in one Python program",
    "bot/notify_exit.py": "Posts a crash alert to the log channel when the bot stops unexpectedly",
    "bot/requirements.txt": "Python packages the bot needs",
    "bot/sim/README.md": "Roster simulator: runs the real bot code on the live sheet with every write blocked",
    "bot/sim/dig.py": "Looks into two heavy-skip scenarios to see why spots stayed open",
    "bot/sim/fakesheet.py": "In-memory fake sheet so the real /skip code can run end to end",
    "bot/sim/flightcheck.py": "Checks the Alpha-Zulu flights parse right and the roster picture stops at the last flight",
    "bot/sim/hallsim.py": "Tests renaming, adding and removing school houses on a copy of the roster tabs",
    "bot/sim/harness.py": "Loads the bot against the sheet (read once) and blocks every write",
    "bot/sim/healsim.py": "Breaks rosters on purpose and checks the self-repair fixes them",
    "bot/sim/healsim2.py": "Checks the self-repair respects Skipping boxes and spots placed on purpose",
    "bot/sim/run.py": "Runs auto-assign through skip / standby / away scenarios and lists roster problems",
    "bot/sim/settingscheck.py": "Checks every website setting survives a save and reload unchanged",
    "bot/sim/shadowcheck.py": "Checks new trainees start on Shadow and only train Command once Shadow is full",
    "bot/sim/skipsim.py": "Runs the real /skip code on random call-outs and checks the refilled roster",
    "website/.env.example": "Template for the website's settings and secrets (all values blank)",
    "website/README.md": "The SuperFlight website (Next.js on Vercel): what it does and how to set it up",
    "website/package.json": "Website dependencies and npm scripts",
    "website/package-lock.json": "Exact versions of the website's dependencies",
    "website/jsconfig.json": "Import path shortcuts for the website code",
    "website/next.config.mjs": "Next.js settings",
    "website/vercel.json": "Vercel hosting settings",
    "website/public/logo.png": "SuperFlight logo",
    "website/lib/bot.js": "Sends signed requests to the Roster Bot for whoever is signed in",
    "website/lib/google.js": "Optional Sign in with Google, linked to a Discord account",
    "website/lib/report.js": "Turns the bot's /me text into the name, role, certs and details the page shows",
    "website/lib/session.js": "The signed sign-in cookie: who is logged in",
    "website/lib/text.js": "Turns the Discord formatting in bot replies into page text",
    "website/app/layout.jsx": "Frame for every page: fonts, title and navigation",
    "website/app/page.jsx": "Home page: sign in, see your spot, skip or set your status",
    "website/app/loading.jsx": "Loading screen while a page's data comes from the bot",
    "website/app/globals.css": "Site-wide styles and colors",
    "website/app/nav.jsx": "Top navigation bar and profile menu",
    "website/app/actions.jsx": "Skip, status and check-in buttons that send requests to the bot",
    "website/app/session-card.jsx": "Card showing your spot for one session",
    "website/app/name-input.jsx": "Name box that suggests roster names as you type",
    "website/app/google-mark.jsx": "Google logo for the Google sign-in buttons",
    "website/app/favicon.ico": "Browser tab icon",
    "website/app/icon.png": "Site icon",
    "website/app/apple-icon.png": "Home-screen icon for iPhone and iPad",
    "website/app/account/page.jsx": "Sign-in options page: link or unlink a Google account",
    "website/app/api/auth/login/route.js": "Starts Sign in with Discord",
    "website/app/api/auth/callback/route.js": "Finishes Discord sign-in and starts the session",
    "website/app/api/auth/logout/route.js": "Signs out",
    "website/app/api/auth/google/start/route.js": "Starts Sign in with Google, or linking a Google account",
    "website/app/api/auth/google/callback/route.js": "Finishes Google sign-in or linking",
    "website/app/api/auth/google/dismiss/route.js": "Hides the one-time 'link Google?' banner",
    "website/app/api/auth/google/unlink/route.js": "Unlinks a Google account",
    "website/app/api/bot/[action]/route.js": "Passes the page's buttons to the bot as the signed-in person",
    "website/app/api/roster/route.js": "Serves the roster pictures the bot draws, cached until the roster changes",
    "website/app/ceremony/page.jsx": "Rope ceremony page: who's being roped or de-roped, by whom, and when",
    "website/app/ceremony/ceremony-ui.jsx": "Add and reorder people on the rope ceremony list",
    "website/app/drill/page.jsx": "Old Drill page address, now sends people to Teams",
    "website/app/duties/page.jsx": "Weekly duties page: sign up and see who's on each duty",
    "website/app/duties/duties-ui.jsx": "Weekly duty sign-up buttons and lists",
    "website/app/evaluators/page.jsx": "Evaluator priority page: the order evaluators are picked in",
    "website/app/evaluators/evaluators-ui.jsx": "Drag evaluators into order for Morning and Afternoon",
    "website/app/excuses/page.jsx": "Excuse requests page for late call-outs",
    "website/app/excuses/excuses-ui.jsx": "Excuse or don't-excuse buttons for each request",
    "website/app/flag/page.jsx": "Flag detail page: Reveille and Retreat sign-ups, call-outs and the board",
    "website/app/flag/flag-ui.jsx": "Flag detail board: sign up, call out and move people between spots",
    "website/app/history/page.jsx": "History page: Drill, AL, eval and bot log entries",
    "website/app/history/history-ui.jsx": "Filters and paging for the history list",
    "website/app/privacy/page.jsx": "Privacy page",
    "website/app/rosters/page.jsx": "Rosters page: today's and tomorrow's roster pictures",
    "website/app/rosters/tabs.jsx": "Day and session tabs on the Rosters page",
    "website/app/teams/page.jsx": "Teams page: the Drill and AL team tools",
    "website/app/tools/page.jsx": "Tools page: everything else the bot can do from the site",
    "website/app/tools/tools-page.jsx": "Shared layout for the Tools and Teams pages, grouped by section",
    "website/app/tools/tools-ui.jsx": "The tool buttons and forms",
}


def commit_order(files: list) -> list:
    """Each folder's subfolders first, then its files, then its README / page.jsx last - so a folder's row on GitHub
    shows the line for its README (or its page)."""
    def last(name):
        return name.lower() in ("readme.md", "page.jsx")

    def walk(prefix, paths):
        here = sorted((p for p in paths if "/" not in p[len(prefix):]), key=lambda p: (last(p.rsplit("/", 1)[-1]), p))
        subs = sorted({p[len(prefix):].split("/")[0] for p in paths if "/" in p[len(prefix):]})
        out = []
        for d in subs:
            out += walk(f"{prefix}{d}/", [p for p in paths if p.startswith(f"{prefix}{d}/")])
        return out + here
    return walk("", files)


def run(*args, cwd=ROOT, check=True) -> str:
    r = subprocess.run(args, cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if check and r.returncode:
        raise SystemExit(f"'{' '.join(args)}' failed:\n{r.stdout}{r.stderr}")
    return r.stdout


def project_files() -> list:
    out = run("git", "ls-files", "--cached", "--others", "--exclude-standard")
    return sorted({p for p in out.splitlines() if p and os.path.isfile(os.path.join(ROOT, p)) and not NOT_UPLOADED.search(p)})


def secret_values() -> dict:
    """{value: where it's from} - the real values in the local secret files (worth hiding: has a digit, 8+ long)."""
    vals = {}

    def add(v, src):
        v = str(v).strip().strip('"').strip("'")
        if len(v) >= 8 and re.search(r"\d", v):
            vals[v] = src
    for rel in SECRET_FILES:
        p = os.path.join(ROOT, rel)
        if not os.path.isfile(p):
            continue
        text = open(p, encoding="utf-8", errors="replace").read()
        if rel.endswith(".json"):
            try:
                def walk(x, path=""):
                    if isinstance(x, dict):
                        for k, v in x.items():
                            if k not in PUBLIC_JSON:   # (Google's public sign-in addresses etc. - not secret)
                                walk(v, f"{path}.{k}")
                    elif isinstance(x, str):
                        for line in x.splitlines():   # (a private key: every line of it)
                            add(line, f"{rel}{path}")
                walk(json.loads(text))
            except ValueError:
                pass
        else:
            for line in text.splitlines():
                if "=" in line and not line.lstrip().startswith("#"):
                    k, v = line.split("=", 1)
                    add(v, f"{rel} ({k.strip()})")
    return vals


def allowed() -> set:
    try:
        return {l.strip() for l in open(ALLOW_FILE, encoding="utf-8") if l.strip() and not l.startswith("#")}
    except FileNotFoundError:
        return set()


def hide(v: str) -> str:
    return v[:3] + "…" + f"({len(v)} chars)" if len(v) > 6 else "…"


def scan(files: list) -> list:
    """[(file, line no, what, hidden value)] - everything that shouldn't go up."""
    secrets, ok, hits = secret_values(), allowed(), []
    for rel in files:
        if REFUSE_NAME.search(rel):
            hits.append((rel, 0, "a secret / data file (never uploaded)", ""))
            continue
        try:
            text = open(os.path.join(ROOT, rel), encoding="utf-8").read()
        except UnicodeDecodeError:
            continue   # (images and other binary files: no text to leak)
        for n, line in enumerate(text.splitlines(), 1):
            for v, src in secrets.items():
                if v in line and v not in ok:
                    hits.append((rel, n, f"the real value from {src}", hide(v)))
            for what, rx in ([] if HASHES_ONLY.search(rel) else PATTERNS):
                for m in rx.finditer(line):
                    v = m.group(0)
                    if v in ok or (what == "email address" and OK_EMAIL.search(v)) or (what == "IP address" and v in OK_IP) \
                            or (what == "phone number" and re.search(r"555[-. ]\d{4}$", v)):
                        continue   # (555 numbers are the made-up examples)
                    hits.append((rel, n, what, hide(v)))
    return hits


def upload(files: list, message: str):
    if not os.path.isdir(os.path.join(UPLOAD_DIR, ".git")):
        print("First upload from this computer: getting the GitHub copy...")
        run("git", "clone", "-q", REPO, UPLOAD_DIR)
    run("git", "pull", "-q", "--ff-only", cwd=UPLOAD_DIR, check=False)
    for name in os.listdir(UPLOAD_DIR):   # the copy becomes exactly these files (deleted ones go too)
        if name != ".git":
            p = os.path.join(UPLOAD_DIR, name)
            shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
    for rel in files:
        dst = os.path.join(UPLOAD_DIR, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(os.path.join(ROOT, rel), dst)
    run("git", "add", "-A", cwd=UPLOAD_DIR)
    changed = [l[3:].strip().strip('"') for l in run("git", "status", "--porcelain", cwd=UPLOAD_DIR).splitlines()]
    if not changed:
        return print("Nothing changed since the last upload - GitHub is already up to date.")
    run("git", "reset", "-q", cwd=UPLOAD_DIR)
    gone = [c.split(" -> ")[0] for c in changed if not os.path.exists(os.path.join(UPLOAD_DIR, c.split(" -> ")[-1]))]
    for rel in commit_order([c.split(" -> ")[-1] for c in changed if c not in gone]) + gone:
        run("git", "add", "-A", "--", rel, cwd=UPLOAD_DIR)
        what = NOTES.get(rel) or (f"Removed {rel}" if rel in gone else f"Update {rel}")
        run("git", *AUTHOR, "commit", "-q", "-m", what + (f" ({message})" if message else ""), cwd=UPLOAD_DIR)
    run("git", "push", "-q", "origin", "HEAD", cwd=UPLOAD_DIR)
    print(f"✅ Uploaded {len(files)} files: {REPO[:-4]}")


def selftest():
    """The checker catches what it should (made-up values) and lets ordinary code through."""
    j = "".join   # (made-up values, written in pieces so this file never matches its own checks)
    fake = {"t.py": f"TOKEN = '{j(['MTIzNDU2Nzg5MDEyMzQ1Njc4', '.GaBcDe.', 'abcdefghijklmnopqrstuvwxyz1234'])}'\n"
                    f"hook = 'https://{j(['discord.com/api/web', 'hooks/'])}{j(['1122334455', '66778899'])}/abcDEF'\n"
                    f"SHEET = '{j(['1AbCdEfGhIjKlMnOpQrStUv', 'WxYz0123456789_-AbCdE'])}'\n"
                    f"who = '{j(['someone', '@', 'gmail.com'])}'\n"
                    f"call = '{j(['(210) 86', '7-5309'])}'\nserver = '{j(['203.0.', '113.7'])}'\n"
                    f"admin = {j(['1122334455', '66778899'])}\n",
            "ok.py": "x = '(210) 555-1234'  # example\nhost = '127.0.0.1'\ndef roster_errors(lay): return []\n"}
    tmp = os.path.join(ROOT, ".publish-selftest")
    os.makedirs(tmp, exist_ok=True)
    try:
        for n, t in fake.items():
            open(os.path.join(tmp, n), "w", encoding="utf-8").write(t)
        hits = scan([".publish-selftest/t.py", ".publish-selftest/ok.py"])
        kinds = {h[2] for h in hits if h[0].endswith("t.py")}
        want = {"Discord bot token", "Discord webhook", "Google Sheet / Form ID", "email address", "phone number",
                "IP address", "Discord ID"}
        assert want <= kinds, f"missed: {want - kinds}"
        assert not [h for h in hits if h[0].endswith("ok.py")], [h for h in hits if h[0].endswith("ok.py")]
        assert REFUSE_NAME.search("bot/.env") and REFUSE_NAME.search("bot/service_account.json") \
            and REFUSE_NAME.search("bot/roster_heal.json") and not REFUSE_NAME.search("bot/.env.example") \
            and not REFUSE_NAME.search("website/package.json")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print("self-test ok")


def main():
    if "--selftest" in sys.argv:
        return selftest()
    files = project_files()
    hits = scan(files)
    print(f"Checked {len(files)} files.")
    if hits:
        print(f"\n🛑 NOT uploaded - {len(hits)} thing(s) that may be personal / secret:")
        for f, n, what, v in hits:
            print(f"  {f}" + (f":{n}" if n else "") + f"  {what} {v}")
        print("\nMove each one to .env (or delete it). If you checked one by hand and it's fine to upload, put the "
              "exact value on its own line in .publish-allow.")
        raise SystemExit(1)
    print("✅ Nothing personal or secret found.")
    if "--check" in sys.argv:
        return
    msg = next((a for a in sys.argv[1:] if not a.startswith("--")), None)   # (optional note added to each line)
    upload(files, msg)


if __name__ == "__main__":
    main()
