Add-Type -AssemblyName PresentationFramework

[System.Windows.MessageBox]::Show(
  "CONTACT 8700971745 BEFORE SHUTDOWN",
  "⚠ SHUTDOWN BLOCKED",
  "OK",
  "Warning"
)

# Stop PM2
Write-Host "Stopping PM2..."
pm2 stop all
pm2 save

# Stop Cloudflare Tunnel service
Write-Host "Stopping Cloudflared..."
cloudflared service stop

Start-Sleep -Seconds 5

# Final shutdown
Stop-Computer -Force
