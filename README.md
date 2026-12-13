# SheEvidence Backend API

FastAPI backend for SheEvidence. Built with FastAPI, Supabase (Postgres, Auth, Storage), and Gemini Vision LLM.

## Features
- **Authentication**: JWT verification via Supabase Auth.
- **Security**: Strict Row Level Security (RLS) and endpoint-level ownership checks.
- **Evidence Vault**: File uploads with SHA-256 hashing (server & client validation).
- **AI Pipeline**: Vision LLM OCR and Timeline extraction with strict `quoted_span` validation to prevent hallucinations.
- **Reporting**: Automated PDF generation using ReportLab.
- **Audit Logging**: Logs all critical actions (upload, export, delete).

## Local Setup
1. Create a virtual environment: `python -m venv venv`
2. Activate it: `source venv/bin/activate` (or `.\venv\Scripts\activate` on Windows)
3. Install dependencies: `pip install -r requirements.txt`
4. Create a `.env` file with the required keys.
5. Run the server: `uvicorn app.main:app --reload`

## Deployment
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Requires environment variables for Supabase and Gemini API.

## Limitations (Hackathon MVP)
- Urdu OCR is tested on one sample only.
- Background tasks use FastAPI `BackgroundTasks` (not a distributed queue like Redis).
- No speech-to-text.
