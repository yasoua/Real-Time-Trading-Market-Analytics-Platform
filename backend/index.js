import express from "express"
import http from "http"
import cors from "cors"
import path from "path"
import { fileURLToPath } from "url"
import config from "./config/index.js"
import TradingEngine from "./services/TradingEngine.js"
import { setupWebSocket } from "./websocket.js"
import FinnhubConnector from "./services/FinnhubConnector.js"
import ChartDataService from "./services/ChartDataService.js"
import redisClient from "./redisClient.js"

// ES module __dirname equivalent
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Initialize Express app
const app = express()
const PORT = config.PORT

console.log(`🚀 Starting server in ${config.NODE_ENV} mode`)
console.log(`📡 Domain: ${config.DOMAIN}`)
console.log(`🔌 HTTP Port: ${PORT}`)

// Middleware
app.use(
  cors({
    origin: config.CORS_ORIGIN,
    credentials: true,
  }),
)
app.use(express.json())

// Serve static files from React build (production only)
if (config.NODE_ENV === "production") {
  const buildPath = path.join(__dirname, "..", "frontend", "build")
  app.use(express.static(buildPath))
  console.log(`📁 Serving static files from: ${buildPath}`)
}

// Create HTTP server
const server = http.createServer(app)

// Initialize services
const finnhubConnector = new FinnhubConnector(process.env.FINNHUB_API_KEY || "")
const chartDataService = new ChartDataService(redisClient)
const tradingEngine = new TradingEngine(finnhubConnector, chartDataService)

// Use the SignalProcessor from TradingEngine
const signalProcessor = tradingEngine.signalProcessor

// Initialize WebSocket server attached to HTTP server
const webSocketService = setupWebSocket(server, tradingEngine, signalProcessor)

// Start data collection
tradingEngine.start()

// API Routes
app.get("/", (req, res) => {
  if (config.NODE_ENV === "production") {
    // Serve React app in production
    const buildPath = path.join(__dirname, "..", "frontend", "build", "index.html")
    res.sendFile(buildPath)
  } else {
    res.send("TradePate API is running")
  }
})

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    environment: config.NODE_ENV,
    domain: config.DOMAIN,
    tradingEngine: tradingEngine.isActive ? "active" : "inactive",
    signalProcessor: signalProcessor.isActive() ? "active" : "inactive",
    webSocket: webSocketService.isConnected() ? "connected" : "disconnected",
    activeTimeframes: tradingEngine.getActiveTimeframes(),
    timestamp: new Date().toISOString(),
  })
})

// Get historical data
app.get("/api/historical", async (req, res) => {
  try {
    const { symbol = "BINANCE:BTCUSDT", timeframe, limit } = req.query

    const requestedTimeframe = timeframe || "1m"
    const data = tradingEngine.getHistoricalData(symbol, requestedTimeframe, Number.parseInt(limit) || 1000)

    res.json({
      success: true,
      data,
      timeframe: requestedTimeframe,
      symbol,
    })
  } catch (error) {
    console.error("Error fetching historical data:", error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// Get current signals
app.get("/api/signals/current", async (req, res) => {
  try {
    const { symbol, timeframe } = req.query
    if (!symbol || !timeframe) {
      return res.status(400).json({ success: false, error: "Symbol and timeframe are required" })
    }

    const signals = await signalProcessor.getCurrentSignals(symbol, timeframe)

    if (!signals) {
      return res.json({
        success: true,
        signals: {
          symbol,
          timeframe,
          liquidity: [],
          threeWave: [],
          predictive: [],
          rsiSwing: [],
          volume: [],
          advancedPattern: [],
          divergence: [],
          stats: {
            totalSignals: 0,
            enabledStrategies: signalProcessor.strategyManager.getEnabledStrategies(),
          },
        },
        message: "No signals found for the specified symbol and timeframe",
      })
    }

    res.json({ success: true, signals })
  } catch (error) {
    console.error("Error fetching current signals:", error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// Process signals manually
app.post("/api/signals/process", async (req, res) => {
  try {
    const { symbol, timeframe } = req.body
    if (!symbol || !timeframe) {
      return res.status(400).json({ success: false, error: "Symbol and timeframe are required" })
    }

    const candles = tradingEngine.getHistoricalData(symbol, timeframe, 1000)

    if (!candles || candles.length === 0) {
      return res.status(404).json({ success: false, error: "No candles found for processing" })
    }

    const signals = await signalProcessor.forceReprocessing(symbol, timeframe, candles)

    res.json({
      success: true,
      signals,
      message: `Processed ${signals?.stats?.totalSignals || 0} signals for ${symbol}:${timeframe}`,
    })
  } catch (error) {
    console.error("Error processing signals:", error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// Toggle strategy
app.post("/api/strategies/toggle", async (req, res) => {
  try {
    const { strategy, enabled, symbol = "BINANCE:BTCUSDT", timeframe, forceReprocess } = req.body

    if (!strategy || typeof enabled !== "boolean") {
      return res.status(400).json({
        success: false,
        error: "Strategy name and enabled status are required",
      })
    }

    const targetTimeframe = timeframe || "1m"
    console.log(`🎯 API request to ${enabled ? "enable" : "disable"} ${strategy} for ${targetTimeframe}`)

    const updatedStrategies = await signalProcessor.toggleStrategy(strategy, enabled, symbol, targetTimeframe)

    if (enabled && (forceReprocess || forceReprocess === undefined)) {
      console.log(`🔄 Force reprocessing historical data for enabled ${strategy} strategy`)
      await tradingEngine.forceSignalReprocessing(symbol, targetTimeframe)
    }

    res.json({
      success: true,
      strategy,
      enabled,
      timeframe: targetTimeframe,
      enabledStrategies: updatedStrategies,
      message: `Strategy ${strategy} ${enabled ? "enabled" : "disabled"} successfully`,
      timestamp: Date.now(),
    })
  } catch (error) {
    console.error("Error toggling strategy:", error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// Update all strategies
app.post("/api/strategies/update", async (req, res) => {
  try {
    const { enabledStrategies, symbol, timeframe, forceReprocess } = req.body

    if (!enabledStrategies) {
      return res.status(400).json({ success: false, error: "Enabled strategies object is required" })
    }

    signalProcessor.updateSettings({ enabledStrategies })

    let signals = null
    if (forceReprocess && symbol && timeframe) {
      const candles = tradingEngine.getHistoricalData(symbol, timeframe, 1000)
      if (candles && candles.length > 0) {
        signals = await signalProcessor.forceReprocessing(symbol, timeframe, candles)
      }
    }

    res.json({
      success: true,
      enabledStrategies: signalProcessor.strategyManager.getEnabledStrategies(),
      signals,
      message: `All strategies updated successfully`,
    })
  } catch (error) {
    console.error("Error updating strategies:", error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// Get signal processor settings
app.get("/api/settings", (req, res) => {
  try {
    const settings = signalProcessor.getSettings()
    res.json({ success: true, settings })
  } catch (error) {
    console.error("Error fetching settings:", error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// Update signal processor settings
app.post("/api/settings", (req, res) => {
  try {
    const { settings } = req.body
    signalProcessor.updateSettings(settings)
    res.json({ success: true, message: "Settings updated successfully" })
  } catch (error) {
    console.error("Error updating settings:", error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// Get WebSocket connection stats
app.get("/api/connections", (req, res) => {
  try {
    const stats = webSocketService.getConnectionStats()
    res.json({ success: true, stats })
  } catch (error) {
    console.error("Error fetching connection stats:", error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// Switch timeframe
app.post("/api/timeframe/switch", async (req, res) => {
  try {
    const { timeframe, clientId } = req.body
    if (!timeframe) {
      return res.status(400).json({ success: false, error: "Timeframe is required" })
    }

    console.log(`🔄 API request to switch timeframe to ${timeframe} for client ${clientId || "API"}`)
    await tradingEngine.switchTimeframe(timeframe, clientId)

    res.json({
      success: true,
      timeframe,
      message: `Successfully switched to ${timeframe}`,
      timestamp: Date.now(),
    })
  } catch (error) {
    console.error("Error switching timeframe:", error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// Get active timeframes
app.get("/api/timeframe/active", (req, res) => {
  try {
    const activeTimeframes = tradingEngine.getActiveTimeframes()
    res.json({
      success: true,
      activeTimeframes,
      timestamp: Date.now(),
    })
  } catch (error) {
    console.error("Error getting active timeframes:", error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// Debug endpoint
app.get("/api/debug/connections", (req, res) => {
  try {
    const connectionStatus = {
      signalProcessor: {
        hasTradingEngineRef: !!signalProcessor.tradingEngineRef,
        isActive: signalProcessor.isActive(),
        enabledStrategies: signalProcessor.strategyManager.getEnabledStrategies(),
      },
      tradingEngine: {
        isActive: tradingEngine.isActive,
        activeTimeframes: tradingEngine.getActiveTimeframes(),
        hasSignalProcessor: !!tradingEngine.signalProcessor,
        signalProcessorMatch: tradingEngine.signalProcessor === signalProcessor,
      },
      timestamp: Date.now(),
    }

    console.log("🔍 Debug connection status:", connectionStatus)
    res.json({ success: true, connectionStatus })
  } catch (error) {
    console.error("Error getting debug connection status:", error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// Catch all handler: send back React's index.html file in production
if (config.NODE_ENV === "production") {
  app.get("*", (req, res) => {
    const buildPath = path.join(__dirname, "..", "frontend", "build", "index.html")
    res.sendFile(buildPath)
  })
}

// Start the server
server.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 HTTP Server running on port ${PORT}`)
  console.log(`📡 WebSocket server running on port ${WS_PORT}`)
  console.log(
    `🌐 Access your app at: ${config.NODE_ENV === "production" ? `https://${config.DOMAIN}` : `http://localhost:${PORT}`}`,
  )
})

// Handle graceful shutdown
process.on("SIGINT", async () => {
  console.log("Shutting down server...")

  tradingEngine.stopDataCollection()
  webSocketService.close()

  await redisClient.quit()

  server.close(() => {
    console.log("Server shut down successfully")
    process.exit(0)
  })
})
