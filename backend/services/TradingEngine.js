import EventEmitter from "events"
import SignalProcessor from "./SignalProcessor.js"

class TradingEngine extends EventEmitter {
  constructor(finnhubConnector = null, chartDataService = null) {
    super()
    this.isActive = false
    this.currentData = new Map() // symbol -> latest candle data
    this.historicalData = new Map() // symbol -> candle history
    this.settings = {
      symbols: ["BINANCE:BTCUSDT"],
      timeframes: ["1m", "5m", "15m", "30m", "1h", "4h", "1d"],
      maxCandles: 1000,
      // Remove single activeTimeframe - now handled per client
    }

    // Track active timeframes across all clients
    this.activeTimeframes = new Set(["1m"]) // Start with 1m as default
    this.clientTimeframes = new Map() // clientId -> timeframe

    // Accept injected dependencies or create new instances
    this.finnhubConnector = finnhubConnector
    this.chartDataService = chartDataService

    // ✅ FIXED: Create SignalProcessor and immediately set the reference
    this.signalProcessor = new SignalProcessor()
    this.signalProcessor.setTradingEngineRef(this)

    console.log("🔗 TradingEngine: SignalProcessor created and connected")
    console.log(
      `🔍 TradingEngine: SignalProcessor tradingEngineRef status: ${this.signalProcessor.tradingEngineRef ? "CONNECTED" : "UNDEFINED"}`,
    )

    this.setupEventHandlers()
  }

  setupEventHandlers() {
    // Handle new trade data from Finnhub
    if (this.finnhubConnector) {
      this.finnhubConnector.on("trade", (tradeData) => {
        console.log(`📈 TradingEngine: Received ${tradeData.length} trades from Finnhub`)
        this.processTradeData(tradeData)
      })

      // Handle connection events
      this.finnhubConnector.on("connected", () => {
        console.log("🔗 Trading engine: Finnhub connected")
        this.emit("status", { type: "finnhub", status: "connected" })
      })

      this.finnhubConnector.on("disconnected", () => {
        console.log("❌ Trading engine: Finnhub disconnected")
        this.emit("status", { type: "finnhub", status: "disconnected" })
      })
    }

    // CRITICAL: Handle signal generation events from SignalProcessor
    this.signalProcessor.on("signals", (signalData) => {
      console.log(`🔄 TradingEngine: Received signals event - ${signalData.stats?.totalSignals || 0} total signals`)
      this.emit("signals", signalData)
    })

    // CRITICAL: Handle new individual signals for real-time broadcasting
    this.signalProcessor.on("newSignal", (signalData) => {
      console.log(
        `🚨 TradingEngine: Received NEW SIGNAL event - ${signalData.signalType} for ${signalData.symbol}:${signalData.timeframe}`,
      )
      this.emit("newSignal", signalData)
    })

    // Handle signals updated event
    this.signalProcessor.on("signalsUpdated", (signalData) => {
      console.log(
        `📊 TradingEngine: Received signals updated event - ${signalData.stats?.totalSignals || 0} total signals`,
      )
      this.emit("signalsUpdated", signalData)
    })

    // Handle strategy events
    this.signalProcessor.on("strategyEnabled", (data) => {
      console.log(`🎯 TradingEngine: Strategy ${data.strategy} enabled`)
      this.emit("strategyEnabled", data)
    })

    this.signalProcessor.on("strategyDisabled", (data) => {
      console.log(`🎯 TradingEngine: Strategy ${data.strategy} disabled`)
      this.emit("strategyDisabled", data)
    })
  }

  async start() {
    if (this.isActive) return

    console.log("🚀 Starting trading engine...")
    this.isActive = true

    // ✅ VERIFY: Double-check SignalProcessor connection after start
    console.log(
      `🔍 TradingEngine.start(): SignalProcessor tradingEngineRef status: ${this.signalProcessor.tradingEngineRef ? "CONNECTED" : "UNDEFINED"}`,
    )

    // Load historical data for all symbols and timeframes
    await this.loadHistoricalData()

    // Connect to Finnhub if available
    if (this.finnhubConnector) {
      await this.finnhubConnector.connect()

      // Subscribe to symbols
      this.settings.symbols.forEach((symbol) => {
        this.finnhubConnector.subscribe(symbol)
        console.log(`📡 Subscribed to ${symbol}`)
      })
    }

    console.log(
      `✅ Trading engine started successfully - Active timeframes: ${Array.from(this.activeTimeframes).join(", ")}`,
    )
    this.emit("started")
  }

  async stop() {
    if (!this.isActive) return

    console.log("🛑 Stopping trading engine...")
    this.isActive = false

    if (this.finnhubConnector) {
      await this.finnhubConnector.disconnect()
    }

    console.log("✅ Trading engine stopped")
    this.emit("stopped")
  }

  async loadHistoricalData() {
    console.log("📊 Loading historical data...")

    if (!this.chartDataService) {
      console.log("⚠️ No chart data service available, skipping historical data load")
      return
    }

    for (const symbol of this.settings.symbols) {
      for (const timeframe of this.settings.timeframes) {
        try {
          const data = await this.chartDataService.getHistoricalData(symbol, timeframe, this.settings.maxCandles)

          const key = `${symbol}:${timeframe}`
          this.historicalData.set(key, data)

          console.log(`✅ Loaded ${data.length} candles for ${key}`)
        } catch (error) {
          console.error(`❌ Failed to load data for ${symbol}:${timeframe}:`, error)
        }
      }
    }
  }

  // NEW: Register client timeframe
  registerClientTimeframe(clientId, timeframe) {
    const oldTimeframe = this.clientTimeframes.get(clientId)
    this.clientTimeframes.set(clientId, timeframe)
    this.activeTimeframes.add(timeframe)

    console.log(`📋 Client ${clientId} registered for timeframe: ${timeframe}`)
    console.log(`📊 Active timeframes: ${Array.from(this.activeTimeframes).join(", ")}`)

    // Clean up old timeframe if no other clients are using it
    if (oldTimeframe && oldTimeframe !== timeframe) {
      this.cleanupUnusedTimeframe(oldTimeframe)
    }
  }

  // NEW: Unregister client
  unregisterClient(clientId) {
    const timeframe = this.clientTimeframes.get(clientId)
    this.clientTimeframes.delete(clientId)

    if (timeframe) {
      console.log(`📋 Client ${clientId} unregistered from timeframe: ${timeframe}`)
      this.cleanupUnusedTimeframe(timeframe)
    }
  }

  // NEW: Clean up unused timeframes
  cleanupUnusedTimeframe(timeframe) {
    const isStillUsed = Array.from(this.clientTimeframes.values()).includes(timeframe)
    if (!isStillUsed && timeframe !== "1m") {
      // Always keep 1m active
      this.activeTimeframes.delete(timeframe)
      console.log(`🧹 Removed unused timeframe: ${timeframe}`)
      console.log(`📊 Active timeframes: ${Array.from(this.activeTimeframes).join(", ")}`)
    }
  }

  // NEW: Check if timeframe is active (used by any client)
  isActiveTimeframe(timeframe) {
    const isActive = this.activeTimeframes.has(timeframe)
    console.log(`🔍 TradingEngine.isActiveTimeframe(${timeframe}): ${isActive}`)
    return isActive
  }

  // NEW: Get all active timeframes
  getActiveTimeframes() {
    return Array.from(this.activeTimeframes)
  }

  processTradeData(trades) {
    if (!Array.isArray(trades)) {
      console.log("⚠️ Invalid trade data received")
      return
    }

    console.log(
      `📈 Processing ${trades.length} trades for ACTIVE timeframes: ${Array.from(this.activeTimeframes).join(", ")}`,
    )
    const candleUpdates = new Map()

    trades.forEach((trade) => {
      if (!trade.s || !trade.t || !trade.p) return

      const symbol = trade.s
      const price = Number(trade.p)
      const volume = Number(trade.v) || 0
      const timestamp = Number(trade.t)

      // 🚀 PERFORMANCE OPTIMIZATION: Process ALL active timeframes
      this.activeTimeframes.forEach((timeframe) => {
        const intervalMs = this.getIntervalMs(timeframe)
        const candleTime = Math.floor(timestamp / intervalMs) * intervalMs

        const key = `${symbol}:${timeframe}`
        const candleKey = `${key}:${candleTime}`

        if (!candleUpdates.has(candleKey)) {
          // Get existing candle or create new one
          const existingCandles = this.historicalData.get(key) || []
          const existingCandle = existingCandles.find((c) => c.time === candleTime)

          candleUpdates.set(candleKey, {
            symbol,
            timeframe,
            time: candleTime,
            open: existingCandle?.open || price,
            high: existingCandle ? Math.max(existingCandle.high, price) : price,
            low: existingCandle ? Math.min(existingCandle.low, price) : price,
            close: price,
            volume: (existingCandle?.volume || 0) + volume,
          })
        } else {
          // Update existing candle
          const candle = candleUpdates.get(candleKey)
          candle.high = Math.max(candle.high, price)
          candle.low = Math.min(candle.low, price)
          candle.close = price
          candle.volume += volume
        }
      })
    })

    // Process updated candles - for ALL active timeframes
    console.log(`🕯️ Processing ${candleUpdates.size} candle updates for active timeframes...`)
    candleUpdates.forEach((candle, candleKey) => {
      this.updateCandleData(candle)
    })
  }

  updateCandleData(newCandle) {
    const key = `${newCandle.symbol}:${newCandle.timeframe}`
    let candles = this.historicalData.get(key) || []

    // Find existing candle or add new one
    const existingIndex = candles.findIndex((c) => c.time === newCandle.time)
    let isClosed = false
    let isNewCandle = false

    if (existingIndex >= 0) {
      // Update existing candle
      const oldCandle = candles[existingIndex]
      candles[existingIndex] = newCandle

      // Check if this is a significant update (price change > 0.01%)
      const priceChange = Math.abs(newCandle.close - oldCandle.close) / oldCandle.close
      const isSignificantUpdate = priceChange > 0.0001 || newCandle.volume !== oldCandle.volume

      if (isSignificantUpdate) {
        console.log(`📈 Significant candle update for ${key}: ${oldCandle.close} -> ${newCandle.close}`)
      }
    } else {
      // Add new candle and sort
      candles.push(newCandle)
      candles.sort((a, b) => a.time - b.time)
      isClosed = true // New candle means previous one is closed
      isNewCandle = true
      console.log(`🕯️ NEW CANDLE added for ${key} at ${new Date(newCandle.time * 1000).toLocaleTimeString()}`)

      // Limit candle count
      if (candles.length > this.settings.maxCandles) {
        candles = candles.slice(-this.settings.maxCandles)
      }
    }

    this.historicalData.set(key, candles)
    this.currentData.set(key, newCandle)

    // Emit updated data
    this.emit("candleUpdate", {
      symbol: newCandle.symbol,
      timeframe: newCandle.timeframe,
      candle: newCandle,
      candles: candles.slice(-100), // Send last 100 candles
      isClosed,
      isNewCandle,
    })

    // 🚀 PERFORMANCE OPTIMIZATION: Only process signals for ACTIVE timeframes
    if (this.isActiveTimeframe(newCandle.timeframe) && candles.length > 30) {
      // Check if any strategies are enabled before processing
      const enabledStrategies = this.signalProcessor.getSettings().enabledStrategies
      const hasEnabledStrategies = Object.values(enabledStrategies).some((enabled) => enabled)

      console.log(`🎯 Strategy check for ACTIVE ${key}:`, {
        hasEnabledStrategies,
        enabledStrategies,
        isNewCandle,
        isClosed,
      })

      if (hasEnabledStrategies) {
        if (isNewCandle) {
          console.log(
            `🔄 PROCESSING SIGNALS for NEW candle (ACTIVE): ${key} at ${new Date(newCandle.time * 1000).toLocaleTimeString()}`,
          )
          // For new candles, always process signals
          this.signalProcessor.processNewCandle(newCandle.symbol, newCandle.timeframe, candles, newCandle)
        } else {
          // For candle updates, process less frequently to avoid spam
          const now = Date.now()
          const lastProcessKey = `${key}_lastProcess`

          if (!this.lastProcessTimes) this.lastProcessTimes = new Map()
          const lastProcessTime = this.lastProcessTimes.get(lastProcessKey) || 0

          // Process signals every 10 seconds for live candle updates
          if (now - lastProcessTime > 10000) {
            console.log(
              `⚡ PROCESSING SIGNALS for UPDATED candle (ACTIVE): ${key} at ${new Date(newCandle.time * 1000).toLocaleTimeString()}`,
            )
            this.signalProcessor.processNewCandle(newCandle.symbol, newCandle.timeframe, candles, newCandle)
            this.lastProcessTimes.set(lastProcessKey, now)
          } else {
            console.log(`⏭️ Skipping signal processing for ${key} (too soon: ${now - lastProcessTime}ms ago)`)
          }
        }
      } else {
        console.log(`⏭️ No strategies enabled for ${key}, skipping signal processing`)
      }
    } else if (!this.isActiveTimeframe(newCandle.timeframe)) {
      console.log(`⏭️ Skipping signal processing for INACTIVE timeframe: ${key}`)
    } else {
      console.log(`⏭️ Not enough candles for ${key} (${candles.length}/30), skipping signal processing`)
    }
  }

  getIntervalMs(timeframe) {
    const intervals = {
      "1m": 60 * 1000,
      "5m": 5 * 60 * 1000,
      "15m": 15 * 60 * 1000,
      "30m": 30 * 60 * 1000,
      "1h": 60 * 60 * 1000,
      "4h": 4 * 60 * 60 * 1000,
      "1d": 24 * 60 * 60 * 1000,
    }
    return intervals[timeframe] || intervals["1m"]
  }

  // API methods
  getCurrentData(symbol, timeframe) {
    const key = `${symbol}:${timeframe}`
    return this.currentData.get(key)
  }

  getHistoricalData(symbol, timeframe, limit = 100, forceRefresh = false) {
    const key = `${symbol}:${timeframe}`
    const candles = this.historicalData.get(key) || []

    // If forcing refresh or no data, reload from service
    if (forceRefresh || candles.length === 0) {
      if (this.chartDataService) {
        // Trigger async reload but return current data immediately
        this.chartDataService
          .getHistoricalData(symbol, timeframe, this.settings.maxCandles)
          .then((newData) => {
            this.historicalData.set(key, newData)
            this.emit("dataRefreshed", {
              symbol,
              timeframe,
              candles: newData.slice(-limit),
              timestamp: Date.now(),
            })
          })
          .catch((error) => {
            console.error(`Failed to refresh data for ${key}:`, error)
          })
      }
    }

    return candles.slice(-limit)
  }

  async getStatistics() {
    const stats = {
      isActive: this.isActive,
      connectedSymbols: this.settings.symbols.length,
      totalCandles: 0,
      lastUpdate: null,
      activeTimeframes: Array.from(this.activeTimeframes),
      clientTimeframes: Object.fromEntries(this.clientTimeframes),
      signals: await this.signalProcessor.getStatistics(),
    }

    // Calculate total candles
    this.historicalData.forEach((candles) => {
      stats.totalCandles += candles.length
    })

    // Get last update time
    let latestTime = 0
    this.currentData.forEach((candle) => {
      if (candle.time > latestTime) {
        latestTime = candle.time
        stats.lastUpdate = new Date(candle.time).toISOString()
      }
    })

    return stats
  }

  isRunning() {
    return this.isActive
  }

  updateSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings }
    this.signalProcessor.updateSettings(newSettings)
  }

  // UPDATED: Switch timeframe method - now per client
  async switchTimeframe(newTimeframe, clientId = null) {
    console.log(`🔄 PERFORMANCE: Switching timeframe to ${newTimeframe} for client ${clientId}`)

    // Register the new timeframe for this client
    if (clientId) {
      this.registerClientTimeframe(clientId, newTimeframe)
    } else {
      // Fallback for API calls without client ID
      this.activeTimeframes.add(newTimeframe)
    }

    const symbol = "BINANCE:BTCUSDT"
    const key = `${symbol}:${newTimeframe}`

    // Force reload historical data for the new timeframe
    try {
      if (this.chartDataService) {
        const data = await this.chartDataService.getHistoricalData(symbol, newTimeframe, this.settings.maxCandles, true)
        this.historicalData.set(key, data)

        // Reprocess signals immediately for the new timeframe
        if (data.length > 30) {
          console.log(`🔄 PERFORMANCE: Processing signals for timeframe: ${newTimeframe}`)
          await this.signalProcessor.forceReprocessing(symbol, newTimeframe, data)
        }

        console.log(`✅ PERFORMANCE: Switched to ${newTimeframe} - Loaded ${data.length} candles`)
        return data
      } else {
        console.log(`⚠️ No chart data service available for timeframe switch`)
        return []
      }
    } catch (error) {
      console.error(`❌ Failed to switch timeframe:`, error)
      throw error
    }
  }

  // UPDATED: Force signal reprocessing - now checks if timeframe is active
  async forceSignalReprocessing(symbol, timeframe) {
    // Only process if it's an active timeframe
    if (!this.isActiveTimeframe(timeframe)) {
      console.log(`⏭️ PERFORMANCE: Skipping reprocessing for INACTIVE timeframe: ${timeframe}`)
      return false
    }

    const key = `${symbol}:${timeframe}`
    const candles = this.historicalData.get(key) || []

    if (candles.length > 30) {
      console.log(`🔄 PERFORMANCE: Force reprocessing signals for ACTIVE timeframe: ${symbol}:${timeframe}`)
      await this.signalProcessor.forceReprocessing(symbol, timeframe, candles)
      return true
    }

    return false
  }

  // Add method to stop data collection
  stopDataCollection() {
    this.stop()
  }

  // DEPRECATED: Remove single activeTimeframe methods
  // getActiveTimeframe() - replaced with getActiveTimeframes()
  // isActiveTimeframe() - now checks the Set
}

export default TradingEngine
