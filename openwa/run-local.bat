@echo off
rem Windows launcher for OpenWA (no Docker). Run this in its own window; Ctrl+C or closing the window stops it.
rem First run: creates .env, installs, builds the API and dashboard. Then starts on 127.0.0.1:2785.
setlocal
cd /d "%~dp0"

where node >nul 2>&1 || (echo Node.js 22.19+ is required & exit /b 1)
if not exist .env copy /Y .env.local.example .env >nul && echo Created openwa\.env from .env.local.example
if not exist node_modules\.bin\nest.cmd call npm ci || exit /b 1
if not exist dist\main.js call npm run build || exit /b 1
if not exist dashboard\dist\index.html call npm run dashboard:build || exit /b 1
if not exist data mkdir data

echo Starting OpenWA on 127.0.0.1:2785 (dashboard: BASE_URL in .env)
node dist\main.js
