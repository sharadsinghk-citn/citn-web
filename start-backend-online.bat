@echo off

echo Starting OpenWA WhatsApp Gateway...
start "OpenWA Gateway" cmd /k "cd /d E:\citn-web\openwa && run-local.bat"

echo Starting Backend...
start "Backend Server" cmd /k "cd /d E:\citn-web\backend && npm start"

echo Starting CITN Notification Worker...
start "CITN Notification Worker" cmd /k "cd /d E:\citn-web\backend && npm run worker"

echo Starting Cloudflare Tunnel...
start "Cloudflare Tunnel" cmd /k "cloudflared tunnel run citn-api"

echo All services started.
pause