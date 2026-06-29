@echo off
title Finance ERP System
cd /d "%~dp0finance_erp"

echo Cleaning up any leftover servers...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8000 ^| findstr LISTENING') do taskkill /f /pid %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :5173 ^| findstr LISTENING') do taskkill /f /pid %%a >nul 2>&1
timeout /t 1 /nobreak >nul

IF NOT EXIST "venv" (
    echo Creating virtual environment...
    python -m venv venv
    if errorlevel 1 (
        echo Python not found. Please install Python 3.10+ and try again.
        pause
        exit /b 1
    )
)

echo Installing dependencies...
call venv\Scripts\activate
pip install -r requirements.txt
if errorlevel 1 (
    echo Failed to install dependencies.
    pause
    exit /b 1
)

cd frontend
if not exist "node_modules" call npm install
cd ..

python check_db.py

echo Starting backend...
start /b "" python -m backend.main > backend.log 2>&1
timeout /t 4 /nobreak >nul

echo Starting frontend...
start /b "" cmd /c "cd /d %~dp0finance_erp\frontend && npx vite --host" > frontend.log 2>&1
timeout /t 3 /nobreak >nul

start "" "http://localhost:5173"

cls
echo ============================================
echo     Finance ERP System
echo ============================================
echo     Backend API : http://localhost:8000
echo     Frontend UI : http://localhost:5173
echo     Logs: backend.log ^& frontend.log
echo.
echo     All servers run in THIS window.
echo     Close this window to shutdown the server.
echo ============================================
pause >nul
