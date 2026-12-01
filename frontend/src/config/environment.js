// Environment configuration for frontend
const config = {
  development: {
    API_BASE_URL: "http://localhost:5000/api",
    WS_URL: "ws://localhost:8080",
    DOMAIN: "localhost",
  },
  production: {
    API_BASE_URL: "https://vgeajlnsex.cfolks.pl/api",
    WS_URL: "wss://vgeajlnsex.cfolks.pl:8080",
    DOMAIN: "vgeajlnsex.cfolks.pl",
  },
}

const environment = process.env.NODE_ENV || "development"

export default config[environment]
