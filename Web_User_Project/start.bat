@echo off
chcp 65001 >nul

echo.
echo ============================================
echo   MoySklad + Chestny ZNAK Integration
echo ============================================
echo.

REM Check Python
python --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Python not found!
    echo Install Python 3.8+ from https://www.python.org/downloads/
    pause
    exit /b 1
)

echo [1/3] Checking dependencies...
if not exist "venv" (
    echo Creating virtual environment...
    python -m venv venv
)

echo [2/3] Installing dependencies...
call venv\Scripts\activate.bat
pip install -r requirements.txt -q

echo [3/3] Starting server...
echo.
echo ============================================
echo   Server started!
echo   Open: http://localhost:5000
echo   Press Ctrl+C to stop
echo ============================================
echo.

python server.py

pause
