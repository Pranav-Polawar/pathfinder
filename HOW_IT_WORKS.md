# How Pathfinder works (read this before the walkthrough)

## The big picture
```
CV (PDF)  ->  facts: college, past orgs, skills, interests      (lib/match.mjs: parse)
facts + founders list  ->  ranked people with reasons            (lib/match.mjs: rank)
person + facts  ->  draft email, built only from true overlaps   (lib/match.mjs: draft)
tracker  ->  who you contacted and what happened                 (app/page.js, saved in localStorage)

OFFLINE, separate:  founders + domains -> work email + confidence (scripts/verify_emails.py)
```

## Files
| File | What it does |
|---|---|
| `app/page.js` | The whole screen flow: 5 steps, state, PDF reading, tracker. |
| `lib/match.mjs` | Pure logic with no UI: read CV facts, score people, write drafts. Easy to test. |
| `data/startups.json` | 29 startups, 56 founders, tags, and source links where researched. |
| `data/emails.json` | Output of the email pipeline, addresses masked. |
| `scripts/verify_emails.py` | The founder-email pipeline. Runs on your laptop, not in the app. |
| `tests/match.test.mjs` | Runs 4 different CVs through the ranking: `node tests/match.test.mjs`. |

## Ranking points
Same college 3 | same college network (IIT, IIIT, NIT, BITS) 2 | shared past organisation 3 | each shared sector 2 | skills that fit the company, up to 3.

## Email pipeline, in one breath
Find the company's mail server, test whether it accepts made-up addresses (catch-all), then ask it about six name patterns and keep the ones it confirms. Label each founder verified, likely or unverified, and save the evidence. Nothing is ever sent.

## Questions you will probably get, and honest answers
- **Why no backend?** Free, private (the CV never leaves the browser), and nothing to maintain for a prototype.
- **Why is email checking offline?** It needs outbound port 25, which serverless hosting typically blocks, and it is a batch job, not something to run per click.
- **Why no LLM?** The brief says free tools. Rules are predictable, testable and cannot invent facts in an email.
- **Is the SMTP check reliable?** Only on domains that are not catch-all and not Microsoft 365. In my run, 33 of 56 founders were confirmed, and 18 sit on catch-all domains where nothing can be confirmed.
- **Why did almost every verified address use first@?** Founders of small companies usually get the shortest address. It is a real pattern, but first-name-only addresses are also the most likely to be shared or ambiguous, so I treat the result as "the server accepts it", not "the founder reads it".
- **What would you fix first?** Source backgrounds for the 44 founders who have none, and replace big, established companies with seed to Series B startups.
