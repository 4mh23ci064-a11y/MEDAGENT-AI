@echo off
title MedAgent AI Server
echo ========================================================
echo   MedAgent AI - Real-Time Multilingual Medical Assistant
echo ========================================================
echo.

cd /d "%~dp0"
set PYTHONUTF8=1
set PYTHONIOENCODING=utf-8

set PYTHON_EXE=python
if exist "C:\Users\PRAJWAL D L\AppData\Local\Programs\Python\Python314\python.exe" (
    set "PYTHON_EXE=C:\Users\PRAJWAL D L\AppData\Local\Programs\Python\Python314\python.exe"
)

echo Starting MedAgent AI unified server on http://127.0.0.1:8000 ...
"%PYTHON_EXE%" run.py
pause
