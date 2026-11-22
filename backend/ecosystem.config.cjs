/**
 * PM2 Process Ecosystem for CITN Backend + Standalone Notification Worker
 * Usage:
 *   pm2 start backend/ecosystem.config.cjs
 *   pm2 status
 *   pm2 stop all
 */
module.exports = {
  apps: [
    {
      name: "citn-backend",
      cwd: __dirname,
      script: "src/app.js",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_restarts: 20,
      restart_delay: 3000,
      env: {
        NODE_ENV: "production",
        PORT: 5000,
      },
    },
    {
      name: "citn-notification-worker",
      cwd: __dirname,
      script: "src/worker/notificationWorker.js",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_restarts: 50,
      restart_delay: 4000,
      kill_timeout: 15000,
      env: {
        NODE_ENV: "production",
        COMM_WORKER_ID: "citn-pm2-worker-1",
        COMM_TIMEZONE: "Asia/Kolkata",
      },
    },
  ],
};
