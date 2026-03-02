@echo off

echo Starting Frontend...
start "Frontend Server" cmd /k "cd /d E:\citn-web\frontend && npm run dev"

echo Waiting for frontend to start...
timeout /t 10 > nul

echo Opening Frontend in browser...
start http://localhost:3000/admin/dashboard

echo All services started.
pause