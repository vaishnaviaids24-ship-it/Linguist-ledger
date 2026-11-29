#!/bin/bash
# Linguist-Ledger — One-command startup
set -e

echo "🗒️  Linguist-Ledger — Starting up..."
echo ""

# ── BACKEND ──────────────────────────────────────────────
echo "📦 Setting up backend..."
cd backend

if [ ! -d "venv" ]; then
  echo "   Creating virtual environment..."
  python3 -m venv venv
fi

source venv/bin/activate

echo "   Installing Python dependencies..."
pip install -r requirements.txt -q

if [ ! -f ".env" ]; then
  cp .env.example .env
  echo ""
  echo "⚠️  IMPORTANT: Edit backend/.env and add your GEMINI_API_KEY"
  echo "   Get one free at: https://aistudio.google.com/app/apikey"
  echo ""
fi

echo "   Initialising database..."
python init_db.py

echo "   Starting FastAPI server on port 8000..."
uvicorn app.main:app --reload --port 8000 &
BACKEND_PID=$!
echo "   Backend PID: $BACKEND_PID"

cd ..

# ── FRONTEND ──────────────────────────────────────────────
echo ""
echo "🎨 Setting up frontend..."
cd frontend

if [ ! -d "node_modules" ]; then
  echo "   Installing npm packages..."
  npm install
fi

echo "   Starting Vite dev server on port 5173..."
npm run dev &
FRONTEND_PID=$!

cd ..

# ── DONE ──────────────────────────────────────────────────
echo ""
echo "✅ Linguist-Ledger is running!"
echo ""
echo "   Frontend:  http://localhost:5173"
echo "   Backend:   http://localhost:8000"
echo "   API Docs:  http://localhost:8000/docs"
echo ""
echo "Press Ctrl+C to stop both servers."

# Wait for Ctrl+C
trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo ''; echo 'Stopped.'" INT
wait
