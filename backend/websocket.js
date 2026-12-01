import { WebSocketServer } from "ws"
import WebSocketService from "./services/WebSocketService.js"

/**
 * Initialize WebSocket server and attach to HTTP server
 * @param {import('http').Server} server - HTTP server instance
 * @param {Object} tradingEngine - TradingEngine instance
 * @param {Object} signalProcessor - SignalProcessor instance
 * @returns {WebSocketService} Initialized WebSocket service
 */
export function setupWebSocket(server, tradingEngine, signalProcessor) {
  const wss = new WebSocketServer({ server, path: "/ws" })
  const webSocketService = new WebSocketService(wss, tradingEngine, signalProcessor)

  wss.on("connection", (ws) => {
    console.log("🔌 New WebSocket client connected")
    webSocketService.handleConnection(ws)
  })

  wss.on("error", (error) => {
    console.error("❌ WebSocket server error:", error)
  })

  return webSocketService
}

export default setupWebSocket
