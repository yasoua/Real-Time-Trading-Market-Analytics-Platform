export const developmentConfig = {
  // Development configuration
  DOMAIN: "localhost",

  // Port configuration for development
  PORT: 5000,
  WS_PORT: 8080,

  // WebSocket URL for development
  WS_URL: "ws://localhost:8080",

  // API base URL
  API_BASE_URL: "http://localhost:5000/api",

  // Static files configuration
  STATIC_PATH: "./frontend/build",

  // CORS configuration
  CORS_ORIGIN: ["http://localhost:3000", "http://localhost:3001"],

  // Environment
  NODE_ENV: "development",
}
