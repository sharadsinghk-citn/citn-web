@echo off
rem =============================================================================
rem OpenWA for CITN (Windows): Supabase Postgres, no Docker, no Chromium.
rem Double-click or run from any terminal:  run-local.bat
rem Requires Node.js 22.19+ only. No Visual Studio needed.
rem =============================================================================
setlocal
cd /d "%~dp0"
title OpenWA Gateway (CITN)

rem ---- 1. Node.js version -----------------------------------------------------
where node >nul 2>&1
if errorlevel 1 goto no_node
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a===22&&b>=19||a>22?0:1)"
if errorlevel 1 goto bad_node

rem ---- 2. .env from template (first run) --------------------------------------
if exist .env goto have_env
copy /Y .env.supabase.example .env >nul
echo Created openwa\.env from .env.supabase.example.
:have_env
findstr /C:"=REPLACE_ME" .env >nul 2>&1
if not errorlevel 1 goto need_values

rem ---- 3. Dependencies and build (only when missing) --------------------------
if exist node_modules\.bin\nest.cmd goto have_deps
echo Installing dependencies, this takes a few minutes the first time...
call npm ci
if errorlevel 1 goto failed
:have_deps

if exist dist\main.js goto have_dist
echo Building server...
call npm run build
if errorlevel 1 goto failed
:have_dist

if exist dashboard\dist\index.html goto have_dash
echo Building dashboard...
call npm run dashboard:build
if errorlevel 1 goto failed
:have_dash

if not exist data mkdir data

rem ---- 4. Preflight: env, placeholders, database reachability -----------------
call npm run --silent preflight
if errorlevel 1 goto failed

rem ---- 5. Start ---------------------------------------------------------------
echo.
echo Starting OpenWA on http://127.0.0.1:2785  (keep this window open)
echo Logs also go to openwa\data\openwa.log when started by the backend launcher.
node dist\main
echo.
echo OpenWA stopped.
pause
exit /b 0

:no_node
echo Node.js is not installed. Install Node 22 LTS from https://nodejs.org and open a NEW terminal.
pause
exit /b 1

:bad_node
echo Node.js 22.19 or newer is required. Found:
node -v
echo Install Node 22 LTS from https://nodejs.org and open a NEW terminal.
pause
exit /b 1

:need_values
echo.
echo STOP: openwa\.env still has placeholder values.
echo Open openwa\.env in Notepad and replace the REPLACE_ME values with the
echo Supabase host, user and password. Then run run-local.bat again.
pause
exit /b 1

:failed
echo.
echo STOP: a step failed. Read the messages above. Fix them, then run run-local.bat again.
pause
exit /b 1
