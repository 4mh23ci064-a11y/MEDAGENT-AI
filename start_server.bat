@echo off
title MedAgent AI - Server
color 0A
cls
echo.
echo  ========================================================
echo   MedAgent AI - Real-Time Healthcare Assistant
echo   Starting server at http://127.0.0.1:8000
echo  ========================================================
echo.

cd /d "%~dp0"

:: Check Python
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python is not installed or not in PATH.
    echo Please install Python 3.10+ from https://www.python.org/downloads/
    pause
    exit /b 1
)

:: Install requirements if needed
echo [1/2] Checking dependencies...
pip install -q -r requirements.txt

:: Set PYTHONPATH so backend module resolves correctly
set PYTHONPATH=%~dp0

echo [2/2] Starting MedAgent AI server...
echo.
echo  Open your browser and go to: http://127.0.0.1:8000
echo  Press Ctrl+C to stop the server.
echo.

python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload

pause
