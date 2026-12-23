@echo off
setlocal
title DevSync AI Launcher
set "APP_DIR=%~dp0"
set "URL=http://127.0.0.1:8000"

echo Starting DevSync AI...

:: Check if backend is already running on port 8000
powershell -NoProfile -Command "try { Invoke-WebRequest -Uri '%URL%/api/health' -TimeoutSec 2 -UseBasicParsing | Out-Null; exit 0 } catch { exit 1 }"
if %errorlevel% neq 0 (
  echo Launching DevSync AI backend server...
  start "DevSync AI Server" /min cmd /c "cd /d ""%APP_DIR%backend"" && .\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000"
  timeout /t 3 /nobreak >nul
)

:: Open in standalone borderless app window (Edge first, then Chrome, then default browser)
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=%URL% --window-size=1360,860
  exit /b 0
)
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=%URL% --window-size=1360,860
  exit /b 0
)
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=%URL% --window-size=1360,860
  exit /b 0
)
start "" "%URL%"
exit /b 0
