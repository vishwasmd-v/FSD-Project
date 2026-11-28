/**
 * MediWise Healthcare Platform
 * PM2 Production Ecosystem Configuration
 * Module: Phase 8 Production Deployment
 */

module.exports = {
  apps: [
    {
      name: 'mediwise-backend',
      script: 'backend/server.js',
      instances: 'max',
      exec_mode: 'cluster',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 5000,
      },
    },
    {
      name: 'mediwise-frontend',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3000',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
    },
  ],
};
