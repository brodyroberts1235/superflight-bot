"""Upload the whole SuperFlight project to the private GitHub repo - safely.

    python publish.py            check every file, then upload (only if nothing personal / secret is found)
    python publish.py --check    only check, upload nothing
    python publish.py "message"  upload with your own note for the change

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
PUBLIC_JSON = {"type", "token_uri", "auth_uri", "auth_provider_x509_cert_url", "universe_domain", "token_type", "scope"}
HASHES_ONLY = re.compile(r"(^|/)package-lock\.json$")   # (download checksums look like IDs - only real values checked)


def run(*args, cwd=ROOT, check=True) -> str:
    r = subprocess.run(args, cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if check and r.returncode:
        raise SystemExit(f"'{' '.join(args)}' failed:\n{r.stdout}{r.stderr}")
    return r.stdout


def project_files() -> list:
    out = run("git", "ls-files", "--cached", "--others", "--exclude-standard")
    return sorted({p for p in out.splitlines() if p and os.path.isfile(os.path.join(ROOT, p))})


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
    if not run("git", "status", "--porcelain", cwd=UPLOAD_DIR).strip():
        return print("Nothing changed since the last upload - GitHub is already up to date.")
    run("git", *AUTHOR, "commit", "-q", "-m", message, cwd=UPLOAD_DIR)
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
    msg = next((a for a in sys.argv[1:] if not a.startswith("--")), None) or \
        f"Update {datetime.datetime.now().strftime('%m/%d/%Y %I:%M %p')}"
    upload(files, msg)


if __name__ == "__main__":
    main()
