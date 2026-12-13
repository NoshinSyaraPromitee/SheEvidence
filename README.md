# SheEvidence

Privacy-first evidence organiser (hackathon project).

- `sheevidence-web/`: React + TypeScript + Vite + Tailwind frontend
- `sheevidence-api/`: FastAPI backend (Supabase Postgres, Auth, private Storage; Gemini; ReportLab)

## Run frontend
cd sheevidence-web
npm install
npm run dev

## Features
- Evidence upload with browser + server SHA-256, OCR review, grounded timeline, PDF report
- **Integrity passport**: per-file hash, upload time, name, type and full processing/export/share history; downloadable integrity manifest; `/verify` page for recipients
- **Gap detector**: optional questions about missing information, never invents facts
- **Discreet safety mode**: neutral "Notes" name, hidden titles on the home list, PIN lock with idle and switch-away lock, quick exit toggle, neutral reminders
- **Trusted circle**: view-only, expiring, revocable links to chosen files, with access history
- **Case journey tracker**: stages, reference number, follow-up date and discreet reminders
- **Patterns**: repeated contact, rising threats, same account (as identified by the user), money requests, across your own records only
- **Community insights**: opt-in, aggregated counts by type and division, buckets under 5 hidden
- **Relationship graph**: incident, events, files, dates and witness statements as a clickable graph
- **Witness portal**: one-time links; the witness submits a statement and files without seeing the vault
- **Scam explainer**: explains possible warning signs in a job offer or message, with quotes, no verdict

## Security

| Protection | How |
|---|---|
| Owner-only access | Every API query filters by the signed-in user's id; "not yours" looks the same as "doesn't exist" (404). Files live in a private bucket under the owner's id and open only through 5-minute signed links. The public Supabase keys have no access to any table (`migrations/002`). |
| Password reset links | Expire after 30 minutes and work once (Supabase: Email OTP expiration = 1800 s). |
| Injection and XSS | All SQL uses parameters. Text input is cleaned (control and direction-override characters removed, lengths capped, labels lose `< >`, file names are made safe). React escapes all output; the PDF escapes too. Strict Content-Security-Policy on the site and API. |
| Hidden API | The browser calls `/api/*` on the site itself; Vercel forwards it to Render, so the API address isn't in the app. API docs are switched off in production. |
| Rate limiting | Per IP (300 requests a minute) and per user on costly actions (uploads, AI, reports, sharing); public links have tighter limits. Supabase Auth has its own sign-in limits. |
| Error handling | Every page has a loading state, a friendly error screen (offline, timeout, not found, signed out, too many tries, server problem, AI problem) and a crash screen. Messages are in English, Bangla and Urdu. |
| Indexes | On every column the busy queries filter or sort by (`migrations/002`). |
| Logging and alerts | One JSON log line per request (route pattern, status, time, an anonymous user tag; never content). Critical failures (database down, crashes, AI or storage failing) post to a Discord/Slack webhook. An outside uptime monitor watches `/api/health`. |
| Safe deploys and rollback | CI (`.github/workflows/ci.yml`) builds the site and runs the API smoke and security tests. Render deploys only after CI passes, starts the new version next to the old one and switches only when `/api/health` passes, otherwise the old version keeps running. One-click rollback on Render and Vercel. |

## Credits

Loading animation: [Glowing Girl Levitation](https://rive.app/marketplace/4125-8521-glowing-girl-levitation/) by gouthamravisankar, licensed CC BY.
## Team
- Noshin Syara Promitee: frontend, backend, design
- Alisba: backend prototype (branch `backend-setup`); her timeline quote validator is used in `sheevidence-api/app/validate.py`
