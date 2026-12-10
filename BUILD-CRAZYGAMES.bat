@echo off
title Build CrazyGames ZIP - Chronicles of Aethervale
cd /d "%~dp0"

echo ==================================================
echo   Building CrazyGames Ready Package
echo ==================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed. Get it from https://nodejs.org/
    pause
    exit /b 1
)

if not exist "node_modules\" (
    echo Installing dependencies...
    call npm install || call npm install --legacy-peer-deps
)

echo Building production game files...
call npm run build
if %errorlevel% neq 0 (
    echo [ERROR] Build failed.
    pause
    exit /b 1
)

if exist "dist\assets\aistudio\" (
    rmdir /s /q "dist\assets\aistudio"
)

if exist "aethervale-crazygames.zip" (
    del /f /q "aethervale-crazygames.zip"
)

echo Creating aethervale-crazygames.zip...
powershell -NoProfile -Command "Compress-Archive -Path 'dist\*' -DestinationPath 'aethervale-crazygames.zip' -Force"

echo.
echo [DONE] Created: aethervale-crazygames.zip
echo Upload aethervale-crazygames.zip directly to developer.crazygames.com!
echo.
pause
