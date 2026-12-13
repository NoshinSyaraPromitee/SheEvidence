# SheEvidence

Privacy-first evidence organiser (hackathon project).

- `sheevidence-web/`: React + TypeScript + Vite + Tailwind frontend (Noshin)
- `sheevidence-api/`: FastAPI backend (Alisba)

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

API: `API_CONTRACT.md` (Alisba) + `API_CONTRACT_ADDITIONS.md` (endpoints the new features need).
In mock mode (`VITE_USE_MOCK=true`) everything runs in the browser; share and witness links only open in the same browser.

## Credits

Loading animation: [Glowing Girl Levitation](https://rive.app/marketplace/4125-8521-glowing-girl-levitation/) by gouthamravisankar, licensed CC BY.
