module.exports = {
  apps: [
    {
      name: "pssl-trading",
      script: "./backend/index.js",
      cwd: "/home/vgeajlnsex/domains/vgeajlnsex.cfolks.pl/public_html",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "1G",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
        WS_PORT: 8080,
      },
      error_file: "./logs/err.log",
      out_file: "./logs/out.log",
      log_file: "./logs/combined.log",
      time: true,
    },
  ],
}
