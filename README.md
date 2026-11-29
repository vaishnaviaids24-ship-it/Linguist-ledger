# Linguist Ledger

Linguist Ledger is a personal expense tracker that lets you record and review transactions using plain English. It includes an AI assistant, spending summaries, and budget tracking.

## Features

- Record expenses and income with natural-language messages, such as “Paid 500 for groceries”
- Ask about spending by date or category, or view transaction lists and category breakdowns
- Browse, filter, and delete transactions
- View totals, category summaries, and budget predictions
- Use browser speech recognition for voice input
- Sign up and sign in to a personal ledger

## Tech stack

- **Frontend:** React, Vite, Axios
- **Backend:** FastAPI, Python
- **Database:** SQLite
- **AI:** Google Gemini API, with a rule-based fallback

## Requirements

- Python 3.10 or newer
- Node.js 18 or newer
- A Gemini API key for AI-powered natural-language processing (optional; the fallback parser works without it)

## Run locally

### 1. Configure and start the backend

In PowerShell:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```
Edit backend/.env and set your values:
GEMINI_API_KEY=your-gemini-api-key
SECRET_KEY=replace-with-a-long-random-secret
Then start the API:
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
he API documentation is available at http://127.0.0.1:8000/docs.

2. Start the frontend
Open another PowerShell window:

```
cd frontend
npm install
npm run dev -- --host 127.0.0.1
```
Open http://127.0.0.1:5173, create an account, and start using your ledger.

Configuration notes
Keep real credentials in backend/.env; do not commit that file.
backend/.env.example contains placeholders only.
Without GEMINI_API_KEY, the app uses its rule-based parser.
Voice input depends on browser speech-recognition support and microphone permission.

