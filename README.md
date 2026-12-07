# Pathfinder: honest cold outreach for startup roles in India
Assignment build for Proofr. Upload a CV, rank founders by real overlap, edit a drafted email, test-send it to yourself, and track status.

## Run
```
npm install && npm run dev      # http://localhost:3000
```
Deploy: import the repo in Vercel (no environment variables, no API keys).

## Founder emails
`python -m pip install dnspython` then `python scripts/verify_emails.py` (needs outbound port 25; set MAIL_FROM and EHLO_HOST to values you control).
It checks MX provider, detects catch-all domains, probes 6 name patterns by SMTP without sending mail, and checks Gravatar. Results go to `data/emails.json` as verified / likely / unverified with the evidence listed. Verification runs offline because Vercel blocks port 25.

## Data
`data/startups.json`: company, domain, tags, founders. Founder education and past companies must be added with a source link before they drive matching. Add `"seedPattern": "first.last"` to a startup once a real public address reveals its pattern.

## Rules followed
No LinkedIn scraping, no sign-in probing, no emails to real founders, no keys in the repo.
