import config from "../config/environment.js"

class ApiClient {
  constructor() {
    this.baseURL = config.API_BASE_URL
    this.wsURL = config.WS_URL
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`

    const defaultOptions = {
      headers: {
        "Content-Type": "application/json",
      },
    }

    const mergedOptions = {
      ...defaultOptions,
      ...options,
      headers: {
        ...defaultOptions.headers,
        ...options.headers,
      },
    }

    try {
      const response = await fetch(url, mergedOptions)

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      return await response.json()
    } catch (error) {
      console.error("API request failed:", error)
      throw error
    }
  }

  // GET request
  async get(endpoint, params = {}) {
    const queryString = new URLSearchParams(params).toString()
    const url = queryString ? `${endpoint}?${queryString}` : endpoint

    return this.request(url, {
      method: "GET",
    })
  }

  // POST request
  async post(endpoint, data = {}) {
    return this.request(endpoint, {
      method: "POST",
      body: JSON.stringify(data),
    })
  }

  // PUT request
  async put(endpoint, data = {}) {
    return this.request(endpoint, {
      method: "PUT",
      body: JSON.stringify(data),
    })
  }

  // DELETE request
  async delete(endpoint) {
    return this.request(endpoint, {
      method: "DELETE",
    })
  }

  // Health check
  async healthCheck() {
    return this.get("/health")
  }

  // Get historical data
  async getHistoricalData(symbol = "BINANCE:BTCUSDT", timeframe = "1m", limit = 1000) {
    return this.get("/historical", { symbol, timeframe, limit })
  }

  // Get current signals
  async getCurrentSignals(symbol, timeframe) {
    return this.get("/signals/current", { symbol, timeframe })
  }

  // Process signals
  async processSignals(symbol, timeframe) {
    return this.post("/signals/process", { symbol, timeframe })
  }

  // Toggle strategy
  async toggleStrategy(strategy, enabled, symbol = "BINANCE:BTCUSDT", timeframe = "1m", forceReprocess = true) {
    return this.post("/strategies/toggle", {
      strategy,
      enabled,
      symbol,
      timeframe,
      forceReprocess,
    })
  }

  // Update strategies
  async updateStrategies(enabledStrategies, symbol, timeframe, forceReprocess = true) {
    return this.post("/strategies/update", {
      enabledStrategies,
      symbol,
      timeframe,
      forceReprocess,
    })
  }

  // Get settings
  async getSettings() {
    return this.get("/settings")
  }

  // Update settings
  async updateSettings(settings) {
    return this.post("/settings", { settings })
  }

  // Get connection stats
  async getConnectionStats() {
    return this.get("/connections")
  }

  // Switch timeframe
  async switchTimeframe(timeframe, clientId) {
    return this.post("/timeframe/switch", { timeframe, clientId })
  }

  // Get active timeframes
  async getActiveTimeframes() {
    return this.get("/timeframe/active")
  }

  // Debug connections
  async debugConnections() {
    return this.get("/debug/connections")
  }
}

// Create and export a singleton instance
const apiClient = new ApiClient()
export default apiClient
