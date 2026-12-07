"""
Founder email finder.   Run:  python scripts/verify_emails.py     (setup steps are in the README)

For every founder in data/startups.json we answer two questions:
    1. What is their most likely work email?
    2. How sure are we, and what is the evidence?

Nothing is ever sent. We only ask the company's mail server "does this mailbox exist?" and disconnect.

Steps for each company:
    A. Look up the company's mail servers (DNS MX records).
    B. Catch-all test: ask about a made-up address. If the server says yes, it says yes to everything,
       so we can never confirm a real mailbox there.
    C. (Optional) GitHub seed: a public commit email on the company domain is real proof.
    D. Probe the six common name patterns against the mail server.
    E. Label the result: verified, likely or unverified, and keep the evidence.
Finally, we learn which pattern is most common among verified founders and use it as the best guess
for domains where verification is impossible.
"""
import hashlib
import json
import os
import random
import re
import smtplib
import string
import time
import urllib.parse
import urllib.request
from collections import Counter

import dns.resolver

# ----------------------------------------------------------------------------------------------
# Settings (all come from environment variables, so no secrets are ever stored in the repo)
# ----------------------------------------------------------------------------------------------
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAIL_FROM = os.getenv("MAIL_FROM", "probe@example.com")  # an address you own
EHLO_HOST = os.getenv("EHLO_HOST", "localhost")           # the name we introduce ourselves with
GITHUB_TOKEN = os.getenv("GITHUB_TOKEN")                   # optional, read-only, no permissions needed
LIMIT = int(os.getenv("LIMIT", "0"))                       # 0 = all companies, 3 = quick test
PAUSE_SECONDS = 2.0                                        # polite delay between probes

# Answers from a mail server, in plain words
YES, NO, ERROR = "yes", "no", "error"


# ----------------------------------------------------------------------------------------------
# Step helpers: each function does exactly one thing
# ----------------------------------------------------------------------------------------------
def candidate_addresses(full_name, domain):
    """The six common startup patterns, in the order we try them."""
    words = re.sub(r"[^a-z ]", "", full_name.lower()).split()
    first, last = words[0], words[-1]
    local_parts = {
        "first": first,
        "first.last": f"{first}.{last}",
        "firstlast": first + last,
        "f.last": f"{first[0]}.{last}",
        "flast": first[0] + last,
        "first_last": f"{first}_{last}",
    }
    return {pattern: f"{local}@{domain}" for pattern, local in local_parts.items()}


def find_mail_servers(domain):
    """DNS MX lookup: which servers receive mail for this domain, best first."""
    try:
        answers = sorted(dns.resolver.resolve(domain, "MX"), key=lambda r: r.preference)
        return [str(a.exchange).rstrip(".") for a in answers]
    except Exception:
        return []


def mail_provider(server_name):
    name = server_name.lower()
    if "google" in name:
        return "google"
    if "zoho" in name:
        return "zoho"
    if "outlook" in name or "protection" in name:
        return "microsoft"
    return "other"


def ask_mail_server(server, address):
    """Ask 'does this mailbox exist?'. Returns YES, NO or ERROR (could not talk to the server)."""
    try:
        connection = smtplib.SMTP(timeout=15)
        connection.connect(server, 25)
        connection.ehlo(EHLO_HOST)
        connection.mail(MAIL_FROM)
        code, _ = connection.rcpt(address)
        connection.quit()
        return YES if code in (250, 251) else NO
    except Exception:
        return ERROR


def is_catch_all(server, domain):
    """Ask about an address that cannot exist. Returns True, False, or None if we could not ask."""
    made_up = "".join(random.choices(string.ascii_lowercase, k=14)) + "@" + domain
    answer = ask_mail_server(server, made_up)
    return None if answer == ERROR else answer == YES


def has_gravatar(address):
    """Weak extra signal: does a Gravatar profile exist for this address?"""
    digest = hashlib.md5(address.lower().encode()).hexdigest()
    request = urllib.request.Request(f"https://gravatar.com/avatar/{digest}?d=404", method="HEAD")
    try:
        return urllib.request.urlopen(request, timeout=10).status == 200
    except Exception:
        return False


def github_api(path):
    headers = {"Accept": "application/vnd.github+json"}
    if GITHUB_TOKEN:
        headers["Authorization"] = f"Bearer {GITHUB_TOKEN}"
    try:
        request = urllib.request.Request("https://api.github.com" + path, headers=headers)
        return json.load(urllib.request.urlopen(request, timeout=15))
    except Exception:
        return None


def github_commit_email(full_name, domain):
    """Look in a founder's public GitHub commits for an email ending in the company domain.
    We keep ONLY company-domain addresses, so personal emails are never stored."""
    time.sleep(2.5)  # GitHub search allows about 30 requests a minute
    query = urllib.parse.quote(full_name + " in:fullname")
    users = (github_api(f"/search/users?q={query}&per_page=3") or {}).get("items", [])
    for user in users:
        for event in github_api(f"/users/{user['login']}/events/public?per_page=100") or []:
            for commit in (event.get("payload") or {}).get("commits") or []:
                email = ((commit.get("author") or {}).get("email") or "").lower()
                if email.endswith("@" + domain):
                    return email, f"public commit email, github.com/{user['login']}"
    return None


# ----------------------------------------------------------------------------------------------
# Check one founder
# ----------------------------------------------------------------------------------------------
def check_founder(founder, domain, server, provider, catch_all):
    candidates = candidate_addresses(founder["name"], domain)
    guess_pattern = "first"
    result = {"pattern": guess_pattern, "address": candidates[guess_pattern], "status": "unverified",
              "evidence": [f"mail provider: {provider}"], "catch_all": catch_all, "name": founder["name"], "domain": domain}
    evidence = result["evidence"]

    # C. A real public address beats everything else.
    if GITHUB_TOKEN:
        seed = github_commit_email(founder["name"], domain)
        if seed:
            address, source = seed
            result.update(address=address, status="verified", pattern=None)
            evidence.append(source)
            return result

    # Cases where the mail server cannot confirm anything.
    if server is None:
        evidence.append("no mail server found for this domain")
        return result
    if provider == "microsoft":
        evidence.append("Microsoft 365 hides whether a mailbox exists: guess only")
        return result
    if catch_all is None:
        evidence.append("could not talk to the mail server (port 25 blocked or refused): guess only")
        return result
    if catch_all:
        evidence.append("catch-all domain: the server accepts any address, so none can be confirmed")
        return result

    # D. Normal case: try every pattern and record which ones the server accepts.
    accepted = []
    for pattern, address in candidates.items():
        time.sleep(PAUSE_SECONDS)
        answer = ask_mail_server(server, address)
        if answer == ERROR:
            evidence.append("connection failed mid-run: not counted as a rejection")
            return result
        if answer == YES:
            accepted.append(pattern)

    if accepted:
        best = accepted[0]  # patterns are ordered by how common they are
        result.update(pattern=best, address=candidates[best], status="verified")
        evidence.append("server confirmed the mailbox exists (not a catch-all domain)")
        if len(accepted) > 1:
            evidence.append("also accepted: " + ", ".join(accepted[1:]) + " (aliases)")
    else:
        evidence.append("server rejected all 6 patterns: the founder may use a different address")
        if has_gravatar(result["address"]):
            result["status"] = "likely"
            evidence.append("Gravatar profile exists for the guessed address")
    return result


# ----------------------------------------------------------------------------------------------
# Run everything
# ----------------------------------------------------------------------------------------------
def main():
    startups = json.load(open(os.path.join(ROOT, "data/startups.json")))
    startups = startups[: LIMIT or None]
    results = {}

    for startup in startups:
        domain = startup["domain"]
        servers = find_mail_servers(domain)
        server = servers[0] if servers else None
        provider = mail_provider(server) if server else "none"
        catch_all = is_catch_all(server, domain) if server else None
        print(f"{startup['name']}: provider={provider} "
              f"probe={'ok' if catch_all is not None else 'BLOCKED/failed'} catch_all={catch_all}")
        for founder in startup["founders"]:
            results[founder["id"]] = check_founder(founder, domain, server, provider, catch_all)

    # E. Learn the most common pattern from verified founders. Use it as the best guess where the
    #    server cannot confirm anything (catch-all domains). These are labelled "likely", never "verified".
    verified_patterns = Counter(r["pattern"] for r in results.values() if r["status"] == "verified" and r["pattern"])
    if sum(verified_patterns.values()) >= 10:
        top_pattern, count = verified_patterns.most_common(1)[0]
        total = sum(verified_patterns.values())
        for r in results.values():
            if r["status"] == "unverified" and r["catch_all"]:
                r["address"] = candidate_addresses(r["name"], r["domain"])[top_pattern]
                r["pattern"], r["status"] = top_pattern, "likely"
                r["evidence"].append(f"guess uses the most common pattern among verified founders ({count} of {total} use '{top_pattern}')")

    # Save. The public file masks addresses (a***@domain). The full file is gitignored.
    mask = lambda address: address[0] + "***@" + address.split("@")[1]
    keep = ("address", "status", "evidence", "pattern")
    full = {k: {f: v[f] for f in keep} for k, v in results.items()}
    json.dump(full, open(os.path.join(ROOT, "data/emails.private.json"), "w"), indent=1)
    json.dump({k: {**v, "address": mask(v["address"])} for k, v in full.items()},
              open(os.path.join(ROOT, "data/emails.json"), "w"), indent=1)
    print("wrote data/emails.json (masked, safe to commit) and data/emails.private.json (full, gitignored)")


if __name__ == "__main__":
    main()
