# SheEvidence API

FastAPI backend for SheEvidence: Supabase (Postgres, Auth, private Storage), Gemini for OCR and the timeline draft, ReportLab for the PDF report.

## What it does
- Every route needs a Supabase sign-in, except `/api/public/*` (share links and witness links, which use long random tokens).
- Every record is owner-checked. "Not found" and "not yours" give the same 404.
- Files are checked by their first bytes (PNG, JPEG, WebP, PDF only, 10 MB max), stored in a private bucket, and hashed again on the server. The browser's SHA-256 and the server's must match.
- OCR runs in the background. The machine text is never overwritten; the user's fix is stored next to it.
- Timeline events are kept only if their quote is really found in that file's text. Others are counted as "left out".
- Only events and the summary the user approved go into the PDF.
- Every action on a file is written to an append-only history (chain of custody).
- Without `GEMINI_API_KEY` it runs in demo mode, and every AI output is labelled `demo-sample (no AI key set)`.

## Run locally (Windows PowerShell)
~~~powershell
cd D:\SheEvidence\sheevidence-api
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env   # then fill it in
uvicorn app.main:app --reload --port 8000
~~~
Open http://localhost:8000/api/health

## Database
Run `schema.sql` once in Supabase (SQL Editor). Create a **private** Storage bucket called `evidence`.

## Deploy
Render: New, then Blueprint, then this repo (uses `render.yaml` at the repo root). Set `FRONTEND_ORIGINS` to your Vercel address.
The free plan sleeps after 15 minutes idle, so open `/api/health` a minute before a demo.