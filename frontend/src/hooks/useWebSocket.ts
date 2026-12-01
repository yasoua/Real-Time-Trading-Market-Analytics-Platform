"use client"

import { useEffect, useRef, useState, useCallback } from "react"

interface WebSocketMessage {
  type: string
  data?: any
  chart?: {
    type: string
    data: any[]
  }
  preserveStrategyState?: boolean // Add flag to preserve current strategy state
}

export function useWebSocket(url: string, timeFrame: string) {
  const [isConnected, setIsConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const messageQueueRef = useRef<WebSocketMessage[]>([])
  const processingRef = useRef(false)

  // Get WebSocket URL from environment or use production URL
  const getWebSocketURL = () => {
    if (process.env.NODE_ENV === "production") {
      return "wss://vgeajlnsex.cfolks.pl:8080"
    }
    return process.env.REACT_APP_WS_URL || "ws://localhost:8080"
  }

  const WS_URL = getWebSocketURL()

  const processMessageQueue = useCallback(() => {
    if (processingRef.current || messageQueueRef.current.length === 0) return

    processingRef.current = true
    const message = messageQueueRef.current.pop()
    if (message) {
      setLastMessage(message)
    }
    messageQueueRef.current = []
    processingRef.current = false
  }, [])

  const connect = useCallback(() => {
    try {
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }

      const wsUrl = `${WS_URL}?interval=${timeFrame}`
      console.log(`🔗 Frontend: Connecting to WebSocket at ${wsUrl}`)

      const socket = new WebSocket(wsUrl)

      socket.onopen = () => {
        console.log(`✅ Frontend: WebSocket connected with timeFrame: ${timeFrame}`)
        setIsConnected(true)
        setError(null)

        // Subscribe to the timeframe
        socket.send(
          JSON.stringify({
            type: "subscribe",
            timeframe: timeFrame,
          }),
        )
        console.log(`📡 Frontend: Subscribed to timeframe: ${timeFrame}`)

        // Request signals immediately after connection
        socket.send(
          JSON.stringify({
            type: "request_signals",
            timeframe: timeFrame,
          }),
        )
        console.log(`📡 Frontend: Requested initial signals for: ${timeFrame}`)
      }

      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as WebSocketMessage
          console.log(`📨 Frontend: Received WebSocket message: ${message.type}`)

          // Handle different message types
          switch (message.type) {
            case "timeframe_changed":
              console.log(`🔄 Frontend: Timeframe changed to: ${message.data?.newTimeframe}`)
              // Force chart refresh when timeframe changes
              if (message.data?.candles) {
                setLastMessage({
                  type: "initial_data",
                  data: message.data,
                })
              }
              break
            case "strategy_toggled":
              console.log(
                `🎯 Frontend: Strategy ${message.data?.strategy} ${message.data?.enabled ? "enabled" : "disabled"}`,
              )
              // Force signal refresh when strategy is toggled
              if (message.data?.signals) {
                setLastMessage({
                  type: "signals",
                  data: message.data.signals,
                })
              }
              // Request fresh signals after strategy toggle
              setTimeout(() => {
                if (socket.readyState === WebSocket.OPEN) {
                  socket.send(
                    JSON.stringify({
                      type: "request_signals",
                      timeframe: timeFrame,
                    }),
                  )
                  console.log(`📡 Frontend: Requested signals after strategy toggle`)
                }
              }, 100)
              break
            case "strategy_disabled":
              console.log(`❌ Frontend: Strategy ${message.data?.strategy} disabled and signals removed`)
              // Update signals when strategy is disabled
              if (message.data?.signals) {
                setLastMessage({
                  type: "signals",
                  data: message.data.signals,
                })
              }
              break
            case "newSignal":
              console.log(
                `🚨 Frontend: Received NEW SIGNAL: ${message.data?.signalType} for ${message.data?.symbol}:${message.data?.timeframe}`,
              )
              // Handle new individual signals immediately
              setLastMessage(message)
              break
            case "signals":
              console.log(
                `📊 Frontend: Received signals update: ${message.data?.stats?.totalSignals || 0} total signals`,
              )
              // Don't let signal updates override strategy toggle state
              setLastMessage({
                ...message,
                preserveStrategyState: true,
              })
              break
            case "signalsUpdated":
              console.log(
                `📊 Frontend: Received signals updated: ${message.data?.stats?.totalSignals || 0} total signals`,
              )
              // Don't let signal updates override strategy toggle state
              setLastMessage({
                ...message,
                preserveStrategyState: true,
              })
              break
            case "candle_update":
              console.log(`📈 Frontend: Received candle update: ${message.data?.isNewCandle ? "NEW" : "UPDATE"} candle`)
              setLastMessage(message)
              break
            case "initial_data":
              console.log(`📊 Frontend: Received initial data: ${message.data?.candles?.length || 0} candles`)
              // Don't override strategy settings on initial data load
              setLastMessage({
                ...message,
                preserveStrategyState: true, // Add flag to preserve current strategy state
              })
              break
            case "timeframe_switched":
              console.log(`🔄 Frontend: Timeframe switched to: ${message.data?.timeframe}`)
              setLastMessage(message)
              break
            case "strategy_toggle_confirmation":
              console.log(
                `✅ Frontend: Strategy toggle confirmed: ${message.data?.strategy} = ${message.data?.enabled}`,
              )
              setLastMessage(message)
              break
            case "strategy_toggle_success":
              console.log(
                `✅ Frontend: Strategy toggle confirmed: ${message.data?.strategy} = ${message.data?.enabled}`,
              )
              setLastMessage(message)
              // Immediately request fresh signals after successful toggle
              if (socket.readyState === WebSocket.OPEN) {
                socket.send(
                  JSON.stringify({
                    type: "request_signals",
                    timeframe: timeFrame,
                  }),
                )
                console.log(`📡 Frontend: Requested signals after strategy toggle success`)
              }
              break
            case "strategy_toggle_error":
              console.error(`❌ Frontend: Strategy toggle error:`, message.data)
              setError(message.data?.message || "Strategy toggle failed")
              setLastMessage(message)
              break
            case "error":
              console.error(`❌ Frontend: WebSocket error:`, message.data)
              setError(message.data?.message || "Unknown WebSocket error")
              break
            default:
              console.log(`📨 Frontend: Unknown message type: ${message.type}`)
              break
          }

          // Queue the message for processing
          messageQueueRef.current.push(message)
          requestAnimationFrame(processMessageQueue)
        } catch (err) {
          console.error("❌ Frontend: Failed to parse WebSocket message:", err)
        }
      }

      socket.onclose = () => {
        console.log(`❌ Frontend: WebSocket disconnected for timeFrame: ${timeFrame}`)
        setIsConnected(false)

        setTimeout(() => {
          if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
            console.log(`🔄 Frontend: Attempting to reconnect...`)
            connect()
          }
        }, 3000)
      }

      socket.onerror = (err) => {
        console.error("❌ Frontend: WebSocket error:", err)
        setError("Failed to connect to WebSocket server")
        socket.close()
      }

      wsRef.current = socket
    } catch (err) {
      console.error("❌ Frontend: Error initializing WebSocket:", err)
      setError("Failed to initialize WebSocket connection")
    }
  }, [WS_URL, timeFrame, processMessageQueue])

  useEffect(() => {
    connect()

    return () => {
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
    }
  }, [connect])

  const reconnect = useCallback(() => {
    console.log(`🔄 Frontend: Manual reconnect requested`)
    connect()
  }, [connect])

  const switchTimeframe = useCallback((newTimeframe: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "switch_timeframe",
          timeframe: newTimeframe,
        }),
      )
      console.log(`📡 Frontend: Sent timeframe switch request: ${newTimeframe}`)
    } else {
      console.error(`❌ Frontend: Cannot switch timeframe - WebSocket not connected`)
    }
  }, [])

  const toggleStrategy = useCallback((strategy: string, enabled: boolean, timeframe: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "toggle_strategy",
          strategy,
          enabled,
          timeframe,
        }),
      )
      console.log(`📡 Frontend: Sent strategy toggle: ${strategy} = ${enabled}`)
    } else {
      console.error(`❌ Frontend: Cannot toggle strategy - WebSocket not connected`)
    }
  }, [])

  const forceRefreshSignals = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "request_signals",
          timeframe: timeFrame,
        }),
      )
      console.log(`🔄 Frontend: Force refreshing signals for ${timeFrame}`)
    } else {
      console.error(`❌ Frontend: Cannot refresh signals - WebSocket not connected`)
    }
  }, [timeFrame])

  const requestBackendStrategyState = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "request_strategy_state",
          timeframe: timeFrame,
        }),
      )
      console.log(`📡 Frontend: Requested backend strategy state for ${timeFrame}`)
    }
  }, [timeFrame])

  return {
    isConnected,
    error,
    lastMessage,
    reconnect,
    wsInstance: wsRef.current,
    switchTimeframe,
    toggleStrategy,
    forceRefreshSignals,
    requestBackendStrategyState,
  }
}
