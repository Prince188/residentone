module.exports = {
  apps: [
    {
      name: "residentone-api",
      script: "./backend/src/server.js",
      instances: process.env.PM2_INSTANCES || "max",
      exec_mode: "cluster",
      max_memory_restart: "512M",
      kill_timeout: 10000,
      listen_timeout: 10000,
      env: {
        NODE_ENV: "production",
        PORT: 5000,
      },
    },
  ],
};
