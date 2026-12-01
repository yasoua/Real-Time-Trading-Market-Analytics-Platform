import EventEmitter from "events"

class WebSocketService extends EventEmitter {
  constructor(wss, tradingEngine, signalProcessor) {
    super()
    this.wss = wss
    this.tradingEngine = tradingEngine
    this.signalProcessor = signalProcessor
    this.clients = new Map()
    this.clientCounter = 0

    this.setupWebSocketServer()
    this.setupTradingEngineListeners()
    this.setupSignalListeners()
  }

  setupWebSocketServer() {
    this.wss.on("connection", (ws, req) => {
      const clientId = ++this.clientCounter
      const urlParams = new URLSearchParams(req.url.split("?")[1])
      const interval = urlParams.get("interval") || "1m"

      this.clients.set(clientId, {
        ws,
        subscriptions: new Set([interval]),
        lastPing: Date.now(),
        timeframe: interval,
      })

      console.log(`📡 WebSocketService: Client ${clientId} connected with interval ${interval}`)

      // Register client timeframe with trading engine
      this.tradingEngine.registerClientTimeframe(clientId, interval)

      this.sendInitialData(clientId, interval)

      ws.on("message", (message) => {
        try {
          const data = JSON.parse(message)
          this.handleClientMessage(clientId, data)
        } catch (error) {
          console.error(`❌ WebSocketService: Error parsing message from client ${clientId}:`, error)
        }
      })

      ws.on("close", () => {
        console.log(`📡 WebSocketService: Client ${clientId} disconnected`)
        this.tradingEngine.unregisterClient(clientId)
        this.clients.delete(clientId)
      })

      ws.on("error", (error) => {
        console.error(`❌ WebSocketService: WebSocket error for client ${clientId}:`, error)
        this.tradingEngine.unregisterClient(clientId)
        this.clients.delete(clientId)
      })

      const pingInterval = setInterval(() => {
        if (ws.readyState === ws.OPEN) {
          ws.ping()
        } else {
          clearInterval(pingInterval)
        }
      }, 30000)
    })
  }

  setupSignalListeners() {
    // CRITICAL: Listen for new individual signals - CRITICAL for real-time signals
    this.signalProcessor.on("newSignal", (signalData) => {
      console.log(
        `📡 WebSocketService: Received NEW SIGNAL from SignalProcessor: ${signalData.signalType} for ${signalData.symbol}:${signalData.timeframe}`,
      )
      const message = {
        type: "newSignal",
        data: signalData,
      }
      console.log(`📡 WebSocketService: Broadcasting NEW SIGNAL to subscribers of ${signalData.timeframe}`)
      this.broadcastToSubscribers(signalData.timeframe, message)
    })

    // Listen for strategy enabled events
    this.signalProcessor.on("strategyEnabled", ({ strategy, symbol, timeframe, signals }) => {
      console.log(`📡 WebSocketService: Received strategy enabled event: ${strategy} for ${timeframe}`)
      const message = {
        type: "strategy_toggled",
        data: {
          strategy,
          enabled: true,
          symbol,
          timeframe,
          signals,
          timestamp: Date.now(),
        },
      }
      this.broadcastToSubscribers(timeframe, message)

      // Also broadcast the signals immediately
      if (signals) {
        const signalMessage = {
          type: "signals",
          data: signals,
        }
        this.broadcastToSubscribers(timeframe, signalMessage)
      }
    })

    // Listen for strategy disabled events
    this.signalProcessor.on("strategyDisabled", ({ strategy, symbol, timeframe, signals }) => {
      console.log(`📡 WebSocketService: Received strategy disabled event: ${strategy} for ${timeframe}`)
      const message = {
        type: "strategy_disabled",
        data: {
          strategy,
          enabled: false,
          symbol,
          timeframe,
          signals,
          timestamp: Date.now(),
        },
      }
      this.broadcastToSubscribers(timeframe, message)
    })

    // Listen for general signal updates
    this.signalProcessor.on("signals", (signalData) => {
      console.log(
        `📡 WebSocketService: Received signals event from SignalProcessor for ${signalData.symbol}:${signalData.timeframe} - ${signalData.stats?.totalSignals || 0} signals`,
      )
      this.broadcastSignals(signalData)
    })

    this.signalProcessor.on("signalsUpdated", (signalData) => {
      console.log(
        `📡 WebSocketService: Received signalsUpdated event from SignalProcessor for ${signalData.symbol}:${signalData.timeframe} - ${signalData.stats?.totalSignals || 0} signals`,
      )
      this.broadcastSignals(signalData)
    })
  }

  setupTradingEngineListeners() {
    // CRITICAL: Listen for candle updates to trigger real-time signal processing
    this.tradingEngine.on("candleUpdate", (data) => {
      console.log(
        `📡 WebSocketService: Received candle update from TradingEngine for ${data.symbol}:${data.timeframe} - ${data.isNewCandle ? "NEW" : "UPDATE"} candle`,
      )
      this.broadcastCandleUpdate(data)
    })

    this.tradingEngine.on("status", (status) => {
      console.log(`📡 WebSocketService: Received status update from TradingEngine:`, status)
      this.broadcastStatus(status)
    })

    // Add these new event listeners
    this.tradingEngine.on("timeframeChanged", (data) => {
      console.log(`📡 WebSocketService: Received timeframe changed from TradingEngine: ${data.timeframe}`)
      this.broadcastTimeframeChange(data)
    })

    this.tradingEngine.on("dataRefreshed", (data) => {
      console.log(`📡 WebSocketService: Received data refreshed from TradingEngine: ${data.symbol}:${data.timeframe}`)
      this.broadcastDataRefresh(data)
    })

    // Enhanced signal processing events - CRITICAL for real-time signals
    this.tradingEngine.on("signalsUpdated", (signalData) => {
      console.log(
        `📡 WebSocketService: Received signalsUpdated from TradingEngine for ${signalData.symbol}:${signalData.timeframe}`,
      )
      this.broadcastSignals(signalData)
    })

    this.tradingEngine.on("newSignal", (signalData) => {
      console.log(`📡 WebSocketService: Received newSignal from TradingEngine: ${signalData.signalType}`)
      const message = {
        type: "newSignal",
        data: signalData,
      }
      this.broadcastToSubscribers(signalData.timeframe, message)
    })

    // Listen for strategy events from trading engine
    this.tradingEngine.on("strategyEnabled", (data) => {
      console.log(`📡 WebSocketService: Received strategy enabled from TradingEngine: ${data.strategy}`)
      const message = {
        type: "strategy_toggled",
        data: {
          ...data,
          enabled: true,
          timestamp: Date.now(),
        },
      }
      this.broadcastToSubscribers(data.timeframe, message)
    })

    this.tradingEngine.on("strategyDisabled", (data) => {
      console.log(`📡 WebSocketService: Received strategy disabled from TradingEngine: ${data.strategy}`)
      const message = {
        type: "strategy_disabled",
        data: {
          ...data,
          enabled: false,
          timestamp: Date.now(),
        },
      }
      this.broadcastToSubscribers(data.timeframe, message)
    })
  }

  async sendInitialData(clientId, timeframe) {
    const client = this.clients.get(clientId)
    if (!client || client.ws.readyState !== client.ws.OPEN) return

    try {
      const historicalData = this.tradingEngine.getHistoricalData("BINANCE:BTCUSDT", timeframe, 1000)

      if (historicalData.length > 0) {
        const message = {
          type: "initial_data",
          data: {
            candles: historicalData,
            timeframe,
            timestamp: Date.now(),
          },
        }

        client.ws.send(JSON.stringify(message))
        console.log(`📡 WebSocketService: Sent initial data to client ${clientId}: ${historicalData.length} candles`)
      }

      // Send current signals immediately after initial data
      setTimeout(async () => {
        const signals = await this.signalProcessor.getCurrentSignals("BINANCE:BTCUSDT", timeframe)
        if (signals) {
          const signalMessage = {
            type: "signals",
            data: signals,
          }
          client.ws.send(JSON.stringify(signalMessage))
          console.log(
            `📡 WebSocketService: Sent initial signals to client ${clientId}: ${signals.stats?.totalSignals || 0} signals`,
          )
        }
      }, 100)
    } catch (error) {
      console.error(`❌ WebSocketService: Error sending initial data to client ${clientId}:`, error)
    }
  }

  async handleClientMessage(clientId, message) {
    const client = this.clients.get(clientId)
    if (!client) return

    console.log(`📡 WebSocketService: Received message from client ${clientId}:`, message.type)

    switch (message.type) {
      case "subscribe":
        if (message.timeframe) {
          client.subscriptions.add(message.timeframe)
          client.timeframe = message.timeframe
          this.tradingEngine.registerClientTimeframe(clientId, message.timeframe)
          console.log(`📡 WebSocketService: Client ${clientId} subscribed to ${message.timeframe}`)
          this.sendSignalsForTimeframe(clientId, message.timeframe)
        }
        break

      case "unsubscribe":
        if (message.timeframe) {
          client.subscriptions.delete(message.timeframe)
          console.log(`📡 WebSocketService: Client ${clientId} unsubscribed from ${message.timeframe}`)
        }
        break

      case "switch_timeframe":
        if (message.timeframe) {
          console.log(`📡 WebSocketService: Client ${clientId} switching timeframe to ${message.timeframe}`)
          await this.handleTimeframeSwitch(clientId, message.timeframe)
        }
        break

      case "toggle_strategy":
        if (message.strategy && typeof message.enabled === "boolean") {
          console.log(
            `📡 WebSocketService: Client ${clientId} toggling strategy: ${message.strategy} = ${message.enabled} for ${message.timeframe || client.timeframe}`,
          )
          await this.handleStrategyToggle(clientId, message)
        }
        break

      case "ping":
        client.lastPing = Date.now()
        if (client.ws.readyState === client.ws.OPEN) {
          client.ws.send(JSON.stringify({ type: "pong", timestamp: Date.now() }))
        }
        break

      case "request_signals":
        console.log(
          `📡 WebSocketService: Client ${clientId} requesting signals for ${message.timeframe || client.timeframe}`,
        )
        await this.sendCurrentSignals(clientId, message.timeframe || client.timeframe)
        break

      case "request_historical_data":
        console.log(
          `📡 WebSocketService: Client ${clientId} requesting historical data for ${message.timeframe || client.timeframe}`,
        )
        this.sendHistoricalData(clientId, message.timeframe || client.timeframe, message.forceRefresh || false)
        break

      case "request_strategy_state":
        console.log(`📡 WebSocketService: Client ${clientId} requesting strategy state`)
        await this.sendCurrentStrategyState(clientId, message.timeframe || client.timeframe)
        break

      default:
        console.log(`📡 WebSocketService: Unknown message type from client ${clientId}: ${message.type}`)
        break
    }
  }

  // FIXED: Enhanced strategy toggle handler - removed the problematic early return
  async handleStrategyToggle(clientId, message) {
    const { strategy, enabled, timeframe } = message
    const client = this.clients.get(clientId)

    if (!client || client.ws.readyState !== client.ws.OPEN) return

    // Use client's current timeframe if not specified
    const targetTimeframe = timeframe || client.timeframe || "1m"

    console.log(`📡 WebSocketService: Handling strategy toggle: ${strategy} = ${enabled} for ${targetTimeframe}`)

    try {
      // Toggle strategy in signal processor - ALWAYS allow this to proceed
      console.log(`📡 WebSocketService: Calling signalProcessor.toggleStrategy for ${strategy}`)
      const updatedStrategies = await this.signalProcessor.toggleStrategy(
        strategy,
        enabled,
        "BINANCE:BTCUSDT",
        targetTimeframe,
      )

      console.log(`✅ WebSocketService: Strategy toggle successful, updated strategies:`, updatedStrategies)

      // Send immediate confirmation to the requesting client
      const confirmationMessage = {
        type: "strategy_toggle_success",
        data: {
          strategy,
          enabled,
          timeframe: targetTimeframe,
          enabledStrategies: updatedStrategies,
          success: true,
          timestamp: Date.now(),
        },
      }

      if (client.ws.readyState === client.ws.OPEN) {
        client.ws.send(JSON.stringify(confirmationMessage))
        console.log(`📡 WebSocketService: Sent strategy toggle SUCCESS confirmation to client ${clientId}`)
      }

      // Force reprocess and get updated signals - ALWAYS do this
      console.log(`📡 WebSocketService: Force reprocessing for strategy toggle: ${strategy}`)
      await this.tradingEngine.forceSignalReprocessing("BINANCE:BTCUSDT", targetTimeframe)

      // Send updated signals to all clients subscribed to this timeframe
      setTimeout(async () => {
        try {
          const signals = await this.signalProcessor.getCurrentSignals("BINANCE:BTCUSDT", targetTimeframe)
          if (signals) {
            console.log(
              `📡 WebSocketService: Broadcasting updated signals after strategy toggle: ${signals.stats?.totalSignals || 0} signals`,
            )

            // Broadcast signals to all subscribers
            this.broadcastSignals(signals)

            // Also broadcast the strategy change event to all subscribers
            this.broadcastToSubscribers(targetTimeframe, {
              type: "strategy_toggled",
              data: {
                strategy,
                enabled,
                timeframe: targetTimeframe,
                enabledStrategies: updatedStrategies,
                signals,
                success: true,
                timestamp: Date.now(),
              },
            })
          }
        } catch (error) {
          console.error(`❌ WebSocketService: Error getting signals after strategy toggle:`, error)
        }
      }, 1000)
    } catch (error) {
      console.error(`❌ WebSocketService: Error handling strategy toggle:`, error)

      // Send error message to client
      const errorMessage = {
        type: "strategy_toggle_error",
        data: {
          message: "Failed to toggle strategy",
          strategy,
          enabled,
          timeframe: targetTimeframe,
          error: error.message,
          success: false,
          timestamp: Date.now(),
        },
      }

      if (client.ws.readyState === client.ws.OPEN) {
        client.ws.send(JSON.stringify(errorMessage))
        console.log(`📡 WebSocketService: Sent strategy toggle ERROR to client ${clientId}`)
      }
    }
  }

  // Enhanced timeframe switch handler
  async handleTimeframeSwitch(clientId, newTimeframe) {
    const client = this.clients.get(clientId)
    if (!client || client.ws.readyState !== client.ws.OPEN) return

    try {
      console.log(`📡 WebSocketService: Handling timeframe switch for client ${clientId}: ${newTimeframe}`)

      // Update client subscription and timeframe
      client.subscriptions.clear()
      client.subscriptions.add(newTimeframe)
      client.timeframe = newTimeframe

      // Register new timeframe with trading engine
      this.tradingEngine.registerClientTimeframe(clientId, newTimeframe)

      // Switch timeframe in trading engine (per-client)
      const historicalData = await this.tradingEngine.switchTimeframe(newTimeframe, clientId)

      // Send immediate response with new data
      const message = {
        type: "timeframe_switched",
        data: {
          candles: historicalData,
          timeframe: newTimeframe,
          timestamp: Date.now(),
        },
      }

      client.ws.send(JSON.stringify(message))
      console.log(`📡 WebSocketService: Sent timeframe switch response to client ${clientId}`)

      // Request fresh signals for the new timeframe
      setTimeout(async () => {
        try {
          const signals = await this.signalProcessor.getCurrentSignals("BINANCE:BTCUSDT", newTimeframe)
          if (signals) {
            const signalMessage = {
              type: "signals",
              data: signals,
            }
            client.ws.send(JSON.stringify(signalMessage))
            console.log(
              `📡 WebSocketService: Sent signals for new timeframe ${newTimeframe} to client ${clientId}: ${signals.stats?.totalSignals || 0} signals`,
            )
          }
        } catch (error) {
          console.error(`❌ WebSocketService: Error getting signals for new timeframe:`, error)
        }
      }, 200)
    } catch (error) {
      console.error(`❌ WebSocketService: Error switching timeframe for client ${clientId}:`, error)

      // Send error message
      const errorMessage = {
        type: "error",
        data: {
          message: "Failed to switch timeframe",
          timeframe: newTimeframe,
          error: error.message,
        },
      }

      client.ws.send(JSON.stringify(errorMessage))
    }
  }

  // Enhanced signal sending methods
  async sendSignalsForTimeframe(clientId, timeframe) {
    const client = this.clients.get(clientId)
    if (!client || client.ws.readyState !== client.ws.OPEN) return

    try {
      const signals = await this.signalProcessor.getCurrentSignals("BINANCE:BTCUSDT", timeframe)
      if (signals) {
        const signalMessage = {
          type: "signals",
          data: signals,
        }
        client.ws.send(JSON.stringify(signalMessage))
        console.log(
          `📡 WebSocketService: Sent signals to client ${clientId} for ${timeframe}: ${signals.stats?.totalSignals || 0} signals`,
        )
      } else {
        // Send empty signals structure
        const emptySignals = {
          symbol: "BINANCE:BTCUSDT",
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
            enabledStrategies: this.signalProcessor.strategyManager.getEnabledStrategies(),
          },
          timestamp: Date.now(),
        }

        const signalMessage = {
          type: "signals",
          data: emptySignals,
        }
        client.ws.send(JSON.stringify(signalMessage))
        console.log(`📡 WebSocketService: Sent empty signals to client ${clientId} for ${timeframe}`)
      }
    } catch (error) {
      console.error(`❌ WebSocketService: Error sending signals to client ${clientId}:`, error)
    }
  }

  async sendCurrentSignals(clientId, timeframe) {
    await this.sendSignalsForTimeframe(clientId, timeframe)
  }

  async sendCurrentStrategyState(clientId, timeframe) {
    const client = this.clients.get(clientId)
    if (!client || client.ws.readyState !== client.ws.OPEN) return

    try {
      const enabledStrategies = this.signalProcessor.strategyManager.getEnabledStrategies()

      const strategyStateMessage = {
        type: "strategy_state",
        data: {
          enabledStrategies,
          timeframe,
          timestamp: Date.now(),
        },
      }

      client.ws.send(JSON.stringify(strategyStateMessage))
      console.log(`📡 WebSocketService: Sent strategy state to client ${clientId}:`, enabledStrategies)
    } catch (error) {
      console.error(`❌ WebSocketService: Error sending strategy state to client ${clientId}:`, error)
    }
  }

  // Enhanced broadcasting methods
  broadcastSignals(signalData) {
    const message = {
      type: "signals",
      data: {
        ...signalData,
        enabledStrategies: this.signalProcessor.getSettings().enabledStrategies,
      },
    }

    console.log(
      `📡 WebSocketService: Broadcasting signals for ${signalData.timeframe}: ${signalData.stats?.totalSignals || 0} signals`,
    )
    console.log(`📊 WebSocketService: Signal breakdown:`, {
      liquidity: signalData.liquidity?.length || 0,
      threeWave: signalData.threeWave?.length || 0,
      predictive: signalData.predictive?.length || 0,
      rsiSwing: signalData.rsiSwing?.length || 0,
      volume: signalData.volume?.length || 0,
      advancedPattern: signalData.advancedPattern?.length || 0,
      divergence: signalData.divergence?.length || 0,
    })

    this.broadcastToSubscribers(signalData.timeframe, message)

    this.broadcastToAll({
      type: "signal_update",
      data: {
        symbol: signalData.symbol,
        timeframe: signalData.timeframe,
        totalSignals: signalData.stats?.totalSignals || 0,
        timestamp: signalData.timestamp,
      },
    })
  }

  broadcastCandleUpdate(data) {
    const message = {
      type: "candle_update",
      data: {
        symbol: data.symbol,
        timeframe: data.timeframe,
        candle: data.candle,
        candles: data.candles,
        isNewCandle: data.isNewCandle,
        timestamp: Date.now(),
      },
    }

    console.log(
      `📡 WebSocketService: Broadcasting candle update for ${data.symbol}:${data.timeframe} - ${data.isNewCandle ? "NEW" : "UPDATE"} candle`,
    )
    this.broadcastToSubscribers(data.timeframe, message)
  }

  broadcastStatus(status) {
    const message = {
      type: "status",
      data: status,
    }

    this.broadcastToAll(message)
  }

  broadcastToSubscribers(timeframe, message) {
    const messageStr = JSON.stringify(message)
    let sentCount = 0

    this.clients.forEach((client, clientId) => {
      if (client.subscriptions.has(timeframe) && client.ws.readyState === client.ws.OPEN) {
        try {
          client.ws.send(messageStr)
          sentCount++
        } catch (error) {
          console.error(`❌ WebSocketService: Error sending message to client ${clientId}:`, error)
          this.tradingEngine.unregisterClient(clientId)
          this.clients.delete(clientId)
        }
      }
    })

    if (sentCount > 0) {
      console.log(`📡 WebSocketService: Broadcasted ${message.type} to ${sentCount} clients for ${timeframe}`)
    } else {
      console.log(`⚠️ WebSocketService: No clients subscribed to ${timeframe} for ${message.type}`)
    }
  }

  broadcastToAll(message) {
    const messageStr = JSON.stringify(message)
    let sentCount = 0

    this.clients.forEach((client, clientId) => {
      if (client.ws.readyState === client.ws.OPEN) {
        try {
          client.ws.send(messageStr)
          sentCount++
        } catch (error) {
          console.error(`❌ WebSocketService: Error sending message to client ${clientId}:`, error)
          this.tradingEngine.unregisterClient(clientId)
          this.clients.delete(clientId)
        }
      }
    })

    if (sentCount > 0) {
      console.log(`📡 WebSocketService: Broadcasted ${message.type} to ${sentCount} clients`)
    }
  }

  // Additional helper methods
  sendHistoricalData(clientId, timeframe, forceRefresh = false) {
    const client = this.clients.get(clientId)
    if (!client || client.ws.readyState !== client.ws.OPEN) return

    try {
      const historicalData = this.tradingEngine.getHistoricalData("BINANCE:BTCUSDT", timeframe, 1000, forceRefresh)

      const message = {
        type: "historical_data",
        data: {
          candles: historicalData,
          timeframe,
          timestamp: Date.now(),
        },
      }

      client.ws.send(JSON.stringify(message))
      console.log(`📡 WebSocketService: Sent historical data to client ${clientId}: ${historicalData.length} candles`)
    } catch (error) {
      console.error(`❌ WebSocketService: Error sending historical data to client ${clientId}:`, error)
    }
  }

  getConnectionStats() {
    const stats = {
      totalClients: this.clients.size,
      clientsByTimeframe: {},
      activeConnections: 0,
      activeTimeframes: this.tradingEngine.getActiveTimeframes(),
    }

    this.clients.forEach((client) => {
      if (client.ws.readyState === client.ws.OPEN) {
        stats.activeConnections++

        client.subscriptions.forEach((timeframe) => {
          stats.clientsByTimeframe[timeframe] = (stats.clientsByTimeframe[timeframe] || 0) + 1
        })
      }
    })

    return stats
  }

  isConnected() {
    return this.clients.size > 0
  }

  close() {
    this.clients.forEach((client, clientId) => {
      if (client.ws.readyState === client.ws.OPEN) {
        client.ws.close()
      }
      this.tradingEngine.unregisterClient(clientId)
    })

    this.clients.clear()
    this.wss.close()
    console.log("📡 WebSocketService: Closed all connections")
  }

  broadcastTimeframeChange(data) {
    const message = {
      type: "timeframe_changed",
      data: {
        symbol: data.symbol,
        timeframe: data.timeframe,
        candles: data.candles,
        timestamp: data.timestamp,
      },
    }

    console.log(`📡 WebSocketService: Broadcasting timeframe change to ${data.timeframe}`)
    this.broadcastToSubscribers(data.timeframe, message)
  }

  broadcastDataRefresh(data) {
    const message = {
      type: "data_refreshed",
      data: {
        symbol: data.symbol,
        timeframe: data.timeframe,
        candles: data.candles,
        timestamp: data.timestamp,
      },
    }

    console.log(`📡 WebSocketService: Broadcasting data refresh for ${data.symbol}:${data.timeframe}`)
    this.broadcastToSubscribers(data.timeframe, message)
  }
}

export default WebSocketService
