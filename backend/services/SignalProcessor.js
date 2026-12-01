import EventEmitter from "events"
import StrategyManager from "../strategies/StrategyManager.js"

class IndicatorEngine {
  static calculateRSI(candles, period = 14) {
    if (candles.length < period) return []

    const rsi = []
    let gains = 0
    let losses = 0

    for (let i = 1; i < period; i++) {
      const change = candles[i].close - candles[i - 1].close
      if (change > 0) gains += change
      else losses -= change
    }

    gains /= period
    losses /= period

    if (losses === 0) {
      rsi.push(100)
    } else {
      rsi.push(100 - 100 / (1 + gains / losses))
    }

    for (let i = period; i < candles.length; i++) {
      const change = candles[i].close - candles[i - 1].close
      if (change > 0) {
        gains = (gains * (period - 1) + change) / period
        losses = (losses * (period - 1)) / period
      } else {
        gains = (gains * (period - 1)) / period
        losses = (losses * (period - 1) - change) / period
      }

      if (losses === 0) {
        rsi.push(100)
      } else {
        rsi.push(100 - 100 / (1 + gains / losses))
      }
    }

    return rsi
  }

  static calculateATR(candles, period = 14) {
    if (candles.length < period) return []

    const atr = []
    let trSum = 0

    trSum = candles[0].high - candles[0].low

    for (let i = 1; i < period; i++) {
      const tr = Math.max(
        candles[i].high - candles[i].low,
        Math.abs(candles[i].high - candles[i - 1].close),
        Math.abs(candles[i].low - candles[i - 1].close),
      )
      trSum += tr
    }

    atr.push(trSum / period)

    for (let i = period; i < candles.length; i++) {
      const tr = Math.max(
        candles[i].high - candles[i].low,
        Math.abs(candles[i].high - candles[i - 1].close),
        Math.abs(candles[i].low - candles[i - 1].close),
      )
      const prevATR = atr[atr.length - 1]
      atr.push((prevATR * (period - 1) + tr) / period)
    }

    return atr
  }
}

class SignalProcessor extends EventEmitter {
  constructor() {
    super()
    this.signals = new Map()
    this.settings = {
      rsiPeriod: 14,
      atrPeriod: 14,
      // Remove enabledStrategies - StrategyManager is now source of truth
    }
    this.isProcessing = false
    this.lastProcessedCandle = new Map() // Track last processed candle per symbol:timeframe
    this.processingQueue = new Map() // Queue to prevent duplicate processing

    // ✅ FIXED: Initialize tradingEngineRef as null - will be set by setTradingEngineRef
    this.tradingEngineRef = null

    // Initialize strategy manager without initial settings
    this.strategyManager = new StrategyManager()

    // Initialize all strategies with better defaults
    this.initializeStrategies()

    console.log("📊 SignalProcessor initialized with strategy defaults")
  }

  initializeStrategies() {
    // Start with some strategies enabled for better UX
    const defaultStrategies = {
      liquidity: true,
      threeWave: true,
      predictive: true,
      volume: true,
      rsiSwing: true,
      advancedPattern: true,
      divergence: true,
    }

    // Directly update StrategyManager as source of truth
    this.strategyManager.updateEnabledStrategies(defaultStrategies)

    // Verify initialization
    const currentState = this.strategyManager.getEnabledStrategies()
    console.log("📊 Strategies initialized with defaults:", currentState)
  }

  // Clear all signals
  clearAllSignals() {
    this.signals.clear()
    console.log("🧹 Cleared all signals")
  }

  // Clear signals for specific symbol/timeframe
  clearSignalsFor(symbol, timeframe) {
    const key = `${symbol}:${timeframe}`
    this.signals.delete(key)
    console.log(`🧹 Cleared signals for ${key}`)
  }

  // FIXED: Enhanced strategy toggle that preserves other enabled strategies
  async toggleStrategy(strategyName, enabled, symbol, timeframe) {
    console.log(`🎯 ${enabled ? "Enabling" : "Disabling"} ${strategyName} strategy for ${symbol}:${timeframe}`)
    console.log(
      `🔍 SignalProcessor.toggleStrategy(): tradingEngineRef status: ${this.tradingEngineRef ? "CONNECTED" : "UNDEFINED"}`,
    )

    const key = `${symbol}:${timeframe}`

    // Get current state BEFORE making changes
    const previousState = this.strategyManager.getEnabledStrategies()

    try {
      // Create updated state
      const newState = {
        ...previousState,
        [strategyName]: enabled,
      }

      console.log(`📝 Updating strategy state: ${strategyName} = ${enabled}`)

      // Update StrategyManager FIRST as single source of truth
      this.strategyManager.updateEnabledStrategies(newState)

      // Verify the state was actually updated
      const currentState = this.strategyManager.getEnabledStrategies()
      if (currentState[strategyName] !== enabled) {
        throw new Error(`Failed to update strategy state: ${strategyName} is still ${currentState[strategyName]}`)
      }

      console.log(`✅ Strategy state confirmed: ${strategyName} = ${enabled}`)
      console.log(`📊 Current enabled strategies:`, currentState)

      // ✅ FIXED: Check if it's an active timeframe - handle case where tradingEngineRef is not set yet
      let isActiveTimeframe = true // Default to true if no reference available
      if (this.tradingEngineRef) {
        isActiveTimeframe = this.tradingEngineRef.isActiveTimeframe(timeframe)
        if (!isActiveTimeframe) {
          console.log(`⏭️ Strategy toggled for INACTIVE timeframe: ${timeframe} - state updated but no processing`)
          return currentState
        }
      } else {
        console.log(`⚠️ TradingEngine reference not available yet, assuming ${timeframe} is active`)
      }

      // Get historical candles for processing
      const candles = this.getHistoricalCandles(symbol, timeframe)
      if (!candles || candles.length < 30) {
        console.log(`❌ Not enough candles for strategy toggle processing: ${symbol}:${timeframe}`)
        // Still return success since state was updated
        return currentState
      }

      console.log(`🔄 Processing ${candles.length} candles for ${strategyName} strategy toggle (ACTIVE timeframe)`)

      // DON'T clear previous signals - just reprocess with new strategy settings
      console.log(`🔄 Reprocessing signals with updated strategy settings for ${key}`)

      // Process with ALL current enabled strategies
      const signals = await this.processCandles(symbol, timeframe, candles)

      if (signals) {
        // Emit appropriate strategy event
        const eventData = {
          strategy: strategyName,
          symbol,
          timeframe,
          signals,
          enabledStrategies: { ...currentState },
          timestamp: Date.now(),
        }

        if (enabled) {
          this.emit("strategyEnabled", eventData)
          console.log(`✅ ${strategyName} strategy enabled with ${signals.stats?.totalSignals || 0} signals`)
        } else {
          this.emit("strategyDisabled", eventData)
          console.log(`❌ ${strategyName} strategy disabled, ${signals.stats?.totalSignals || 0} signals remaining`)
        }

        // Always emit updated signals
        this.emit("signals", signals)
        this.emit("signalsUpdated", signals)
      }

      console.log(`✅ Strategy toggle completed successfully for ${strategyName}`)
      console.log(`📊 Final enabled strategies:`, currentState)

      // Return the actual state from StrategyManager
      return currentState
    } catch (error) {
      console.error(`❌ Error during strategy toggle for ${strategyName}:`, error)

      // Revert to previous state on error
      console.log(`🔄 Reverting strategy state due to error`)
      this.strategyManager.updateEnabledStrategies(previousState)

      console.log(`🔄 Reverted to previous state:`, previousState)

      throw error // Re-throw to let caller handle the error
    }
  }

  // Get historical candles (helper method)
  getHistoricalCandles(symbol, timeframe) {
    if (this.tradingEngineRef) {
      return this.tradingEngineRef.getHistoricalData(symbol, timeframe, 1000)
    }
    console.log(`⚠️ TradingEngine reference not available, cannot get historical candles for ${symbol}:${timeframe}`)
    return null
  }

  // ✅ FIXED: Add method to set trading engine reference with better logging
  setTradingEngineRef(tradingEngine) {
    this.tradingEngineRef = tradingEngine
    console.log("🔗 Connected SignalProcessor to TradingEngine")
    console.log(
      `🔍 SignalProcessor.setTradingEngineRef(): tradingEngineRef status: ${this.tradingEngineRef ? "CONNECTED" : "UNDEFINED"}`,
    )

    // Verify the connection immediately
    if (this.tradingEngineRef && typeof this.tradingEngineRef.isActiveTimeframe === "function") {
      console.log("✅ TradingEngine reference is valid and has required methods")
    } else {
      console.error("❌ TradingEngine reference is invalid or missing required methods")
    }
  }

  async processCandles(symbol, timeframe, candles) {
    if (!candles || candles.length < 30) {
      console.log(`❌ Not enough candles for ${symbol}:${timeframe} (${candles?.length || 0} candles)`)
      return
    }

    // Check if it's an active timeframe - handle case where tradingEngineRef is not set yet
    let isActiveTimeframe = true // Default to true if no reference available
    if (this.tradingEngineRef) {
      isActiveTimeframe = this.tradingEngineRef.isActiveTimeframe(timeframe)
      if (!isActiveTimeframe) {
        console.log(`⏭️ Skipping processing for INACTIVE timeframe: ${symbol}:${timeframe}`)
        return
      }
    } else {
      console.log(`⚠️ TradingEngine reference not available yet, processing ${symbol}:${timeframe} anyway`)
    }

    const key = `${symbol}:${timeframe}`
    console.log(`🔄 Processing signals for ACTIVE ${key} with ${candles.length} candles`)

    try {
      this.isProcessing = true

      // Calculate indicators
      const rsi = IndicatorEngine.calculateRSI(candles, this.settings.rsiPeriod)
      const atr = IndicatorEngine.calculateATR(candles, this.settings.atrPeriod)

      console.log(`📈 Calculated indicators: RSI(${rsi.length}), ATR(${atr.length})`)

      // Generate signals for ALL enabled strategies (not just the toggled one)
      const generatedSignals = await this.strategyManager.generateEnabledSignals(candles, rsi, atr)

      // Log what strategies are actually enabled and generating signals
      const enabledStrategies = this.strategyManager.getEnabledStrategies()
      console.log(`📊 Currently enabled strategies:`, enabledStrategies)
      console.log(`📊 Generated signals breakdown:`, {
        liquidity: generatedSignals.liquidity?.length || 0,
        threeWave: generatedSignals.threeWave?.length || 0,
        predictive: generatedSignals.predictive?.length || 0,
        rsiSwing: generatedSignals.rsiSwing?.length || 0,
        volume: generatedSignals.volume?.length || 0,
        advancedPattern: generatedSignals.advancedPattern?.length || 0,
        divergence: generatedSignals.divergence?.length || 0,
      })

      // Combine all signals with metadata
      const allSignals = {
        timestamp: Date.now(),
        symbol,
        timeframe,
        ...generatedSignals,
        stats: {
          totalSignals: Object.values(generatedSignals).reduce((sum, arr) => sum + arr.length, 0),
          candleCount: candles.length,
          rsiLength: rsi.length,
          atrLength: atr.length,
          enabledStrategies: { ...enabledStrategies },
        },
      }

      // Store signals - ALWAYS store the complete signal set
      this.signals.set(key, allSignals)

      // Update last processed candle
      if (candles.length > 0) {
        this.lastProcessedCandle.set(key, candles[candles.length - 1].time)
      }

      // Emit individual signal events for real-time processing
      this.emitIndividualSignals(symbol, timeframe, generatedSignals)

      // Emit bulk signals for backward compatibility
      this.emit("signals", allSignals)

      console.log(`✅ Processed ${allSignals.stats.totalSignals} total signals for ACTIVE ${key}`)

      return allSignals
    } catch (error) {
      console.error(`❌ Error processing signals for ${key}:`, error)
    } finally {
      this.isProcessing = false
    }
  }

  // Emit individual signals for immediate real-time broadcasting
  emitIndividualSignals(symbol, timeframe, generatedSignals) {
    const signalTypes = ["liquidity", "threeWave", "predictive", "volume", "rsiSwing", "advancedPattern", "divergence"]

    signalTypes.forEach((type) => {
      if (generatedSignals[type] && generatedSignals[type].length > 0) {
        generatedSignals[type].forEach((signal) => {
          // Emit each signal individually for immediate processing
          const newSignalData = {
            symbol,
            timeframe,
            signalType: type,
            signal: {
              ...signal,
              timestamp: Date.now(),
              id: `${symbol}_${timeframe}_${type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            },
          }

          console.log(`🚨 SignalProcessor: Emitting NEW SIGNAL - ${type} for ${symbol}:${timeframe}`)
          this.emit("newSignal", newSignalData)
        })
      }
    })
  }

  // Enhanced real-time candle processing
  async processNewCandle(symbol, timeframe, candles, newCandle) {
    if (!candles || candles.length < 30) {
      console.log(`❌ SignalProcessor: Not enough candles for real-time processing ${symbol}:${timeframe}`)
      return
    }

    // Check if it's an active timeframe - handle case where tradingEngineRef is not set yet
    let isActiveTimeframe = true // Default to true if no reference available
    if (this.tradingEngineRef) {
      isActiveTimeframe = this.tradingEngineRef.isActiveTimeframe(timeframe)
      if (!isActiveTimeframe) {
        console.log(`⏭️ Skipping real-time processing for INACTIVE timeframe: ${symbol}:${timeframe}`)
        return
      }
    } else {
      console.log(`⚠️ TradingEngine reference not available yet, processing real-time ${symbol}:${timeframe} anyway`)
    }

    const key = `${symbol}:${timeframe}`

    // Prevent duplicate processing
    const processingKey = `${key}_${newCandle.time}`
    if (this.processingQueue.has(processingKey)) {
      console.log(`⏭️ SignalProcessor: Already processing candle for ${key} at ${newCandle.time}`)
      return
    }

    this.processingQueue.set(processingKey, true)

    try {
      // Check if any strategies are enabled before processing
      const enabledStrategies = this.strategyManager.getEnabledStrategies()
      const hasEnabledStrategies = Object.values(enabledStrategies).some((enabled) => enabled)

      console.log(`🎯 SignalProcessor: Strategy check for ACTIVE ${key}:`, {
        hasEnabledStrategies,
        enabledStrategies: Object.entries(enabledStrategies)
          .filter(([_, enabled]) => enabled)
          .map(([name]) => name),
      })

      if (!hasEnabledStrategies) {
        console.log(
          `⏭️ SignalProcessor: No strategies enabled for ACTIVE ${key}, but continuing to process empty signals`,
        )

        // Still emit empty signals structure to maintain WebSocket communication
        const emptySignals = {
          timestamp: Date.now(),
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
            candleCount: candles.length,
            rsiLength: 0,
            atrLength: 0,
            enabledStrategies: { ...enabledStrategies },
          },
        }

        this.signals.set(key, emptySignals)
        this.emit("signalsUpdated", emptySignals)
        this.emit("signals", emptySignals)
        console.log(`📡 SignalProcessor: Emitted empty signals to maintain WebSocket communication`)
        return
      }

      console.log(
        `⚡ SignalProcessor: REAL-TIME processing for ACTIVE ${key} - Candle at ${new Date(newCandle.time * 1000).toLocaleTimeString()}`,
      )

      // Calculate indicators with new candle
      const rsi = IndicatorEngine.calculateRSI(candles, this.settings.rsiPeriod)
      const atr = IndicatorEngine.calculateATR(candles, this.settings.atrPeriod)

      console.log(`📈 SignalProcessor: Calculated indicators for real-time: RSI(${rsi.length}), ATR(${atr.length})`)

      // Generate signals for enabled strategies only
      const generatedSignals = await this.strategyManager.generateEnabledSignals(candles, rsi, atr)

      // Get previous signals for comparison
      const previousSignals = this.signals.get(key)

      // Always update stored signals with latest data
      const updatedSignals = {
        timestamp: Date.now(),
        symbol,
        timeframe,
        ...generatedSignals,
        stats: {
          totalSignals: Object.values(generatedSignals).reduce((sum, arr) => sum + arr.length, 0),
          candleCount: candles.length,
          rsiLength: rsi.length,
          atrLength: atr.length,
          enabledStrategies: { ...enabledStrategies },
        },
      }

      // ALWAYS store the updated signals
      this.signals.set(key, updatedSignals)

      // Update last processed candle
      this.lastProcessedCandle.set(key, newCandle.time)

      // Check for new signals by comparing with previous signals
      const newSignals = this.detectNewSignals(generatedSignals, previousSignals)

      // Emit new signals immediately if any are detected
      if (newSignals && Object.keys(newSignals).length > 0) {
        console.log(`🚨 SignalProcessor: NEW SIGNALS detected for ACTIVE ${key}:`)
        Object.entries(newSignals).forEach(([type, signals]) => {
          console.log(`   ${type}: ${signals.length} new signals`)
        })
        this.emitIndividualSignals(symbol, timeframe, newSignals)
      } else {
        console.log(`📊 SignalProcessor: No new signals detected for ACTIVE ${key}`)
      }

      // ALWAYS emit updated signals event for complete signal state
      console.log(`📡 SignalProcessor: Emitting signalsUpdated for ACTIVE ${key}`)
      this.emit("signalsUpdated", updatedSignals)
      this.emit("signals", updatedSignals)

      console.log(
        `✅ SignalProcessor: Real-time processing complete for ACTIVE ${key}: ${updatedSignals.stats.totalSignals} total signals`,
      )
    } catch (error) {
      console.error(`❌ SignalProcessor: Error in real-time signal processing for ${key}:`, error)
    } finally {
      // Clean up processing queue after a delay
      setTimeout(() => {
        this.processingQueue.delete(processingKey)
      }, 5000)
    }
  }

  // Detect new signals by comparing with previous signals
  detectNewSignals(currentSignals, previousSignals) {
    if (!previousSignals) {
      // If no previous signals, all current signals are "new"
      const hasAnySignals = Object.values(currentSignals).some((signals) => signals.length > 0)
      console.log(`🆕 SignalProcessor: No previous signals, treating all as new: ${hasAnySignals}`)
      return hasAnySignals ? currentSignals : null
    }

    const newSignals = {}
    const signalTypes = ["liquidity", "threeWave", "predictive", "volume", "rsiSwing", "advancedPattern", "divergence"]

    signalTypes.forEach((type) => {
      const current = currentSignals[type] || []
      const previous = previousSignals[type] || []

      // Check for new signals by comparing timestamps and signal content
      const newSignalsOfType = current.filter((currentSignal) => {
        // Check if this signal exists in previous signals
        const exists = previous.some((prevSignal) => {
          // Compare by time and key properties
          const sameTime =
            Math.abs(
              (currentSignal.time || currentSignal.candleTime || 0) - (prevSignal.time || prevSignal.candleTime || 0),
            ) < 60
          const sameType = currentSignal.type === prevSignal.type
          const sameDirection = currentSignal.direction === prevSignal.direction

          return sameTime && sameType && sameDirection
        })

        return !exists
      })

      if (newSignalsOfType.length > 0) {
        newSignals[type] = newSignalsOfType
        console.log(`🆕 SignalProcessor: Found ${newSignalsOfType.length} new ${type} signals`)
      }
    })

    return Object.keys(newSignals).length > 0 ? newSignals : null
  }

  // API methods
  async getCurrentSignals(symbol, timeframe) {
    const key = `${symbol}:${timeframe}`
    const signals = this.signals.get(key)

    if (!signals) {
      console.log(`⚠️ SignalProcessor: No signals found for ${key}`)

      // Return empty signals structure with current enabled strategies
      return {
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
          enabledStrategies: { ...this.strategyManager.getEnabledStrategies() },
        },
        timestamp: Date.now(),
      }
    }

    console.log(`📊 SignalProcessor: Retrieved signals for ${key}: ${signals.stats.totalSignals} total`)
    return signals
  }

  async getStatistics() {
    let totalSignals = 0
    let lastUpdate = null
    const symbolStats = {}

    this.signals.forEach((signalData, key) => {
      totalSignals += signalData.stats.totalSignals
      symbolStats[key] = signalData.stats
      if (!lastUpdate || signalData.timestamp > lastUpdate) {
        lastUpdate = signalData.timestamp
      }
    })

    return {
      totalSignals,
      activeSymbols: this.signals.size,
      lastUpdate: lastUpdate ? new Date(lastUpdate).toISOString() : null,
      isProcessing: this.isProcessing,
      symbolStats,
      enabledStrategies: this.strategyManager.getEnabledStrategies(),
      activeTimeframes: this.tradingEngineRef?.getActiveTimeframes() || [],
    }
  }

  updateSettings(newSettings) {
    console.log("🔧 SignalProcessor: Updating signal processor settings:", newSettings)

    // Update strategy manager settings FIRST
    if (newSettings.enabledStrategies) {
      this.strategyManager.updateEnabledStrategies(newSettings.enabledStrategies)
    }

    // Update main settings
    this.settings = { ...this.settings, ...newSettings }

    // Update individual strategy settings
    if (newSettings.strategySettings) {
      Object.entries(newSettings.strategySettings).forEach(([strategyName, settings]) => {
        this.strategyManager.updateStrategySettings(strategyName, settings)
      })
    }

    console.log("✅ SignalProcessor: Signal processor settings updated")
  }

  updateStrategyEnabled(strategyName, enabled) {
    const enabledStrategies = { ...this.strategyManager.getEnabledStrategies() }
    enabledStrategies[strategyName] = enabled
    this.strategyManager.updateEnabledStrategies(enabledStrategies)

    console.log(`🎯 SignalProcessor: ${strategyName} strategy ${enabled ? "enabled" : "disabled"}`)

    // Return the updated settings
    return this.strategyManager.getEnabledStrategies()
  }

  getSettings() {
    return {
      ...this.settings,
      ...this.strategyManager.getAllSettings(),
    }
  }

  isActive() {
    return this.signals.size > 0
  }

  // Enhanced force reprocessing
  async forceReprocessing(symbol, timeframe, candles) {
    console.log(`🔄 SignalProcessor: Force reprocessing signals for ${symbol}:${timeframe}`)

    // Clear existing signals for this symbol/timeframe
    this.clearSignalsFor(symbol, timeframe)

    // Process with current candles
    const signals = await this.processCandles(symbol, timeframe, candles)

    if (signals) {
      console.log(`✅ SignalProcessor: Force reprocessing complete: ${signals.stats.totalSignals} signals generated`)
    } else {
      console.log(`⚠️ SignalProcessor: Force reprocessing returned no signals`)
    }

    return signals
  }
}

export default SignalProcessor
