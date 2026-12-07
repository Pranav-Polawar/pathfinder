# Pathfinder: cold outreach that stays true

Upload a CV, see which Indian startup founders you share ground with, and send emails built only from facts you can stand behind. Built for the Proofr founding full-stack internship assignment.

**Live tool:** `https://pathfinder-beta-teal.vercel.app/` · **Methodology doc:** `https://docs.google.com/document/d/1eYgfsz7WhuG33YTY9c_VPLyHYDGevYf2OF1CP92Z-Jk/edit?usp=sharing`

## What it does

1. **Your background.** Upload a CV PDF (read in the browser, never uploaded) or type your details. It extracts college, past organisations, skills and interests, and you can correct every field.
2. **Matches.** Ranked founders, each with a plain-English reason and an email confidence badge.
3. **Profile.** Role, company, education, past companies, source links and email evidence for each founder.
4. **Email.** A short draft built only from true overlaps. Edit it, then send a test to yourself. Nothing is ever sent to founders.
5. **Tracker.** Drafted, Sent, Replied, Follow-up, saved in your browser.

## Results on the real sample

| | |
|---|---|
| Startups / founders | 29 / 56 across 13 sectors |
| Founders with sourced backgrounds | 12 (5 companies); the rest show "Background not sourced yet" |
| Founder emails: Verified | 33 (mail server confirmed the mailbox) |
| Founder emails: Likely | 18 (9 catch-all domains where nothing can be confirmed) |
| Founder emails: Unverified | 5 (3 rejected on all patterns, 2 connection failures) |
| Cost per 1,000 founders | $0 in fees, about 3 hours of machine time |

## Run it

```
npm install
npm run dev        # http://localhost:3000
```

No API keys, no environment variables. Deploys to Vercel as is.

## Refresh the founder emails (optional, offline)

Needs Python 3 and outbound port 25 from your network.

```
pip install dnspython
```

Windows cmd:
```
set MAIL_FROM=you@gmail.com
set EHLO_HOST=your.domain.com
python scripts/verify_emails.py
python scripts/summary.py
```

macOS / Linux:
```
MAIL_FROM=you@gmail.com EHLO_HOST=your.domain.com python scripts/verify_emails.py
```

Set `LIMIT=3` to test on three companies first. It takes about 15 minutes for all 29. `GITHUB_TOKEN` is optional and never stored in the repo.

## How it works

**Ranking** (`lib/match.mjs`): same college 3, same college network (IIT, IIIT, NIT, BITS) 2, shared past organisation 3, each shared sector 2, skills that fit the company up to 3. People with no overlap are still listed, with a note on how to improve the match.

**Email drafting:** assembled from fields you entered and sourced founder facts. There is no free text generation, so a draft cannot invent a shared school, employer or project.

**Founder emails** (`scripts/verify_emails.py`), for each company:
1. Look up the mail server (DNS MX) and identify the provider.
2. Ask about a made-up address. If it is accepted, the domain is catch-all and no mailbox can be confirmed.
3. Optionally look for a public GitHub commit email on the company domain, which is real proof.
4. Otherwise ask the server about six name patterns (first, first.last, firstlast, f.last, flast, first_last). Nothing is sent: it asks and disconnects.
5. Label each founder Verified, Likely or Unverified and store the evidence. On catch-all domains the guess uses the most common pattern among verified founders and is labelled Likely, never Verified.

Verification runs offline because it needs outbound port 25, which serverless hosting typically blocks.

## Project structure

```
app/page.js              screens, state, PDF reading, tracker
lib/match.mjs            CV parsing, ranking, email drafting (pure logic, no UI)
data/startups.json       startups, founders, tags, source links
data/emails.json         pipeline output, addresses masked
scripts/verify_emails.py founder-email pipeline
scripts/summary.py       counts-only summary of the results
tests/match.test.mjs     ranks four different CVs: node tests/match.test.mjs
HOW_IT_WORKS.md          plain-language walkthrough notes
```

## Privacy and rules followed

- The CV is parsed in your browser and never leaves it.
- Only addresses on the company's own domain are ever stored. The committed file masks them (`a***@domain`). The full file is gitignored.
- No LinkedIn scraping, no sign-in or password-reset probing, no proxy rotation, no emails to real founders, no keys in the repo.

## Limitations

- 44 of 56 founders have no sourced background yet, so college and employer matching is strongest for five companies.
- The database leans toward well-known companies. It is not yet a curated list of early-stage startups.
- Catch-all domains and Microsoft 365 cannot be confirmed. A server accepting a mailbox does not mean the founder reads it.
- 15 of the 33 verified founders accept more than one pattern, so `first@` as the "primary" pattern is not certain.
- Probing from a home connection can be throttled by strict servers. The script reports blocked probes separately from real rejections.
- Skills and interests come from keyword lists, and the ranking weights are hand-set, not tuned on outcomes.
