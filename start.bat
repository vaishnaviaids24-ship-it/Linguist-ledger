@echo off
echo Linguist-Ledger - Starting up...
echo.

echo Setting up backend...
cd backend

if not exist venv (
    echo Creating virtual environment...
    python -m venv venv
)

call venv\Scripts\activate.bat

echo Installing Python dependencies...
pip install -r requirements.txt -q

if not exist .env (
    copy .env.example .env
    echo.
    echo IMPORTANT: Edit backend\.env and add your GEMINI_API_KEY
    echo Get one free at: https://aistudio.google.com/app/apikey
    echo.
    pause
)

echo Initialising database...
python init_db.py

echo Starting FastAPI server...
start "Linguist-Ledger Backend" cmd /k "venv\Scripts\activate && uvicorn app.main:app --reload --port 8000"

cd ..\frontend

echo.
echo Setting up frontend...
if not exist node_modules (
    echo Installing npm packages...
    npm install
)

echo Starting Vite dev server...
start "Linguist-Ledger Frontend" cmd /k "npm run dev"

cd ..

echo.
echo Linguist-Ledger is running!
echo.
echo   Frontend:  http://localhost:5173
echo   Backend:   http://localhost:8000
echo   API Docs:  http://localhost:8000/docs
echo.
pause
