@echo off
rem Windows launcher for OpenWA (no Docker). Run this in its own window; Ctrl+C or closing the window stops it.
rem First run: creates .env, installs, builds the API and dashboard. Then starts on 127.0.0.1:2785.
setlocal
cd /d "%~dp0"

where node >nul 2>&1 || (echo Node.js is not installed. Install Node.js 22 LTS ^(22.19+^) from nodejs.org & exit /b 1)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a===22&&b>=19?0:(a>22?0:1))" || (echo Node.js 22.19+ is required. Your version is: & node -v & echo Install Node.js 22 LTS from nodejs.org and open a NEW terminal. & exit /b 1)
if not exist .env copy /Y .env.local.example .env >nul && echo Created openwa\.env from .env.local.example
if not exist node_modules\.bin\nest.cmd call npm ci || exit /b 1
if not exist dist\main.js call npm run build || exit /b 1
if not exist dashboard\dist\index.html call npm run dashboard:build || exit /b 1
if not exist data mkdir data

echo Starting OpenWA on 127.0.0.1:2785 (dashboard: BASE_URL in .env)
node dist\main.js
