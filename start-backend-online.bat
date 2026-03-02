@echo off

echo Starting Backend...
start "Backend Server" cmd /k "cd /d E:\citn-web\backend && npm start"

echo Starting Cloudflare Tunnel...
start "Cloudflare Tunnel" cmd /k "cloudflared tunnel run citn-api"

echo All services started.
pause