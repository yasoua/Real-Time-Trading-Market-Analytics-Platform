export const productionConfig = {
  // Production domain configuration
  DOMAIN: "vgeajlnsex.cfolks.pl",

  // Port configuration for shared hosting
  PORT: process.env.PORT || 3000,
  WS_PORT: process.env.WS_PORT || 8080,

  // WebSocket URL for production
  WS_URL: "wss://vgeajlnsex.cfolks.pl:8080",

  // API base URL
  API_BASE_URL: "https://vgeajlnsex.cfolks.pl/api",

  // Static files configuration
  STATIC_PATH: "./frontend/build",

  // CORS configuration
  CORS_ORIGIN: ["https://vgeajlnsex.cfolks.pl", "http://vgeajlnsex.cfolks.pl"],

  // Environment
  NODE_ENV: "production",
}
