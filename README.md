# Linguist Ledger

Linguist Ledger is a personal expense tracker for recording and reviewing transactions in plain English. It includes an AI assistant, category summaries, and monthly budget tracking.

## Features

- Record expenses and income with natural-language messages.
- Ask about transactions by category or date, including lists and spending breakdowns.
- Browse, filter, and delete transactions.
- Review totals, spending categories, and budget predictions.
- Use browser speech recognition for voice input.
- Register and sign in to a personal ledger.

## Tech stack

- React, Vite, and Axios
- FastAPI and Python
- SQLite
- Google Gemini API (optional; a rule-based parser is used without a key)

## Run locally

Requirements: Python 3.10+ and Node.js 18+.

### Backend

From the repository root, in PowerShell:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Set `GEMINI_API_KEY` (optional) and a long random `SECRET_KEY` in `backend/.env`, then run:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### Frontend

In another terminal:

```powershell
cd frontend
npm ci
npm run dev -- --host 127.0.0.1
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). API documentation is at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

## Deploy to Render

The root `render.yaml` and `Dockerfile` configure a single web service that builds and serves the frontend and backend together. SQLite data is stored on a persistent disk.

1. Merge this branch into `main`.
2. In Render, select **New → Blueprint** and connect this repository.
3. Review the `linguist-ledger` service and confirm its paid Starter plan and 1 GB persistent disk. Persistent disks require a paid service plan.
4. Add `GEMINI_API_KEY` to the service environment if Gemini-powered parsing is wanted; the fallback parser works without it.
5. Deploy and wait for the `/healthz` health check to pass.

Render generates the production `SECRET_KEY`. Keep all real credentials in environment variables or `backend/.env`; never commit them.

## Notes

- The database defaults to `backend/ledger.db` locally. Set `DATABASE_PATH` to choose another location.
- Existing legacy password hashes are upgraded after a successful sign-in.
- Voice input requires browser speech-recognition support and microphone permission.
