@echo off
title Chronicles of Aethervale - Launcher
cd /d "%~dp0"

echo ==================================================
echo   Chronicles of Aethervale - Direct Game Launcher
echo ==================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed on this PC.
    echo Please download and install Node.js LTS from: https://nodejs.org/
    echo After installing Node.js, double-click START-GAME.bat again.
    echo.
    pause
    exit /b 1
)

if not exist "node_modules\" (
    echo Installing game dependencies for the first time...
    echo Please wait a moment...
    call npm install
    if %errorlevel% neq 0 (
        echo Retrying dependency install with legacy peer deps...
        call npm install --legacy-peer-deps
        if %errorlevel% neq 0 (
            echo [ERROR] Failed to install dependencies.
            pause
            exit /b 1
        )
    )
    echo.
)

echo Starting game server and opening your browser...
echo (Keep this window open while playing. Close it when finished.)
echo.

start "" /b cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3000"
call npm run dev
pause
