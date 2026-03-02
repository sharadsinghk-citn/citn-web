@echo off

echo Stopping Backend (Node)...
taskkill /F /IM node.exe >nul 2>&1

echo Stopping Cloudflare Tunnel...
taskkill /F /IM cloudflared.exe >nul 2>&1

echo All services stopped.
pause