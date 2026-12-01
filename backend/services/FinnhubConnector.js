import WebSocket from "ws"
import EventEmitter from "events"

class FinnhubConnector extends EventEmitter {
  constructor() {
    super()
    this.ws = null
    this.isConnected = false
    this.reconnectAttempts = 0
    this.maxReconnectAttempts = 5
    this.reconnectDelay = 5000
    this.apiKey = process.env.FINNHUB_API_KEY || "d099gupr01qnv9chgi20d099gupr01qnv9chgi2g"
    this.subscribedSymbols = new Set()
  }

  async connect() {
    if (this.isConnected) return

    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(`wss://ws.finnhub.io?token=${this.apiKey}`)

        this.ws.on("open", () => {
          //console.log("Finnhub WebSocket connected")
          this.isConnected = true
          this.reconnectAttempts = 0
          this.emit("connected")

          // Resubscribe to symbols
          this.subscribedSymbols.forEach((symbol) => {
            this.subscribe(symbol)
          })

          resolve()
        })

        this.ws.on("message", (data) => {
          try {
            const message = JSON.parse(data)
            this.handleMessage(message)
          } catch (error) {
            console.error("Error parsing Finnhub message:", error)
          }
        })

        this.ws.on("close", () => {
          //console.log("Finnhub WebSocket disconnected")
          this.isConnected = false
          this.emit("disconnected")
          this.scheduleReconnect()
        })

        this.ws.on("error", (error) => {
          console.error("Finnhub WebSocket error:", error)
          this.emit("error", error)
          reject(error)
        })
      } catch (error) {
        console.error("Failed to create Finnhub WebSocket:", error)
        reject(error)
      }
    })
  }

  async disconnect() {
    if (!this.ws) return

    this.isConnected = false
    this.ws.close()
    this.ws = null
  }

  subscribe(symbol) {
    if (!this.isConnected || !this.ws) {
      this.subscribedSymbols.add(symbol)
      return
    }

    try {
      this.ws.send(
        JSON.stringify({
          type: "subscribe",
          symbol: symbol,
        }),
      )

      this.subscribedSymbols.add(symbol)
      //console.log(`Subscribed to ${symbol}`)
    } catch (error) {
      console.error(`Failed to subscribe to ${symbol}:`, error)
    }
  }

  unsubscribe(symbol) {
    if (!this.isConnected || !this.ws) return

    try {
      this.ws.send(
        JSON.stringify({
          type: "unsubscribe",
          symbol: symbol,
        }),
      )

      this.subscribedSymbols.delete(symbol)
      //console.log(`Unsubscribed from ${symbol}`)
    } catch (error) {
      console.error(`Failed to unsubscribe from ${symbol}:`, error)
    }
  }

  handleMessage(message) {
    if (message.type === "trade" && message.data) {
      // Filter for BTC trades
      const btcTrades = message.data.filter((trade) => trade.s === "BINANCE:BTCUSDT" && trade.t && trade.p)

      if (btcTrades.length > 0) {
        this.emit("trade", btcTrades)
      }
    }
  }

  scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error("Max reconnection attempts reached")
      return
    }

    this.reconnectAttempts++
    //console.log(`Scheduling reconnect attempt ${this.reconnectAttempts} in ${this.reconnectDelay}ms`)

    setTimeout(() => {
      this.connect().catch((error) => {
        console.error("Reconnection failed:", error)
      })
    }, this.reconnectDelay)
  }

  getConnectionStatus() {
    return {
      isConnected: this.isConnected,
      subscribedSymbols: Array.from(this.subscribedSymbols),
      reconnectAttempts: this.reconnectAttempts,
    }
  }
}

export default FinnhubConnector
