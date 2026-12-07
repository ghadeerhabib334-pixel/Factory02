@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Error: Node.js is not installed or not in PATH.
  pause
  exit /b 1
)

if "%PORT%"=="" set PORT=8080
echo Starting ChocoSort local server on http://localhost:%PORT% ...
node server.mjs --open
if errorlevel 1 pause
