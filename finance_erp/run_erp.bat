@echo off
title Finance ERP System
cd /d "%~dp0"

IF NOT EXIST "venv" (
    echo Creating virtual environment...
    python -m venv venv
    if errorlevel 1 (
        echo Python not found. Please install Python 3.10+ and try again.
        pause
        exit /b 1
    )
)

echo Installing backend dependencies...
call venv\Scripts\activate
pip install -r requirements.txt -q
if errorlevel 1 (
    echo Failed to install dependencies.
    pause
    exit /b 1
)

echo Installing frontend dependencies...
cd frontend
if not exist "node_modules" (
    call npm install
)
cd ..

echo Starting backend server...
echo Backend starting on http://localhost:8000
echo Frontend starting on http://localhost:5173

start "" "http://localhost:5173"

start "" cmd /c "call venv\Scripts\activate && python -m backend.main"
timeout /t 3 /nobreak >nul
start "" cmd /c "cd frontend && npx vite --host"

echo.
echo Finance ERP System is starting...
echo Backend API: http://localhost:8000
echo API Docs: http://localhost:8000/docs
echo Frontend UI: http://localhost:5173
echo.
pause
