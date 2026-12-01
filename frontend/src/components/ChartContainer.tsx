"use client"

import type React from "react"
import { useRef, useEffect, useState, useCallback } from "react"
import type { Time } from "lightweight-charts"
import type { ChartContainerProps, CandleData, TimeFrame, ChartType, DrawingTool } from "../types/chart.types.ts"
import { useWebSocket } from "../hooks/useWebSocket.ts"
import { useChart } from "../hooks/useChart.ts"
import { useDrawingTools } from "../hooks/useDrawingTools.ts"
import { useAudioAlerts } from "../hooks/useAudioAlerts.ts"

import ChartControls from "./ChartControls.tsx"
import DrawingTools from "./DrawingTools.tsx"
import PriceStats from "./PriceStats.tsx"
import ConnectionStatus from "./ConnectionStatus.tsx"
import AudioAlerts from "./AudioAlerts.tsx"
import SignalControls from "./SignalControls.tsx"

const ChartContainer: React.FC<ChartContainerProps> = ({ className = "" }) => {
  // UI state
  const [timeFrame, setTimeFrame] = useState<TimeFrame>("1m")
  const [chartType, setChartType] = useState<ChartType>("candles")
  const [isDarkTheme, setIsDarkTheme] = useState(true)
  const [selectedTool, setSelectedTool] = useState<DrawingTool>(null)
  const [isDrawingVisible, setIsDrawingVisible] = useState(true)
  const [showVolume, setShowVolume] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(true)
  const [showEMA, setShowEMA] = useState(false)
  const [showIndicator, setShowIndicator] = useState(true)
  const [isChartLoading, setIsChartLoading] = useState(false)

  // Signal control state - matches backend strategy names
  const [signalSettings, setSignalSettings] = useState({
    showLiquidity: true,
    showThreeWave: true,
    showPredictive: true,
    showRsiSwing: true,
    showVolume: true,
    showAdvancedPattern: true,
    showDivergence: true,
  })

  // Signal display state - now comes from backend
  const [signals, setSignals] = useState<any>({
    liquidity: [],
    threeWave: [],
    predictive: [],
    rsiSwing: [],
    volume: [],
    advancedPattern: [],
    divergence: [],
    stats: {
      totalSignals: 0,
      enabledStrategies: {},
    },
    timestamp: Date.now(),
  })
  const [signalMarkers, setSignalMarkers] = useState<any[]>([])

  // Custom hooks
  const {
    mainChartRef,
    indicatorChartRef,
    chartInstanceRef,
    indicatorInstanceRef,
    candleSeriesRef,
    volumeSeriesRef,
    rsiSeriesRef,
    candleDataRef,
    indicatorDataRef,
    isLoading,
    error,
    fetchHistoricalData,
    calculateRSI,
    chartContainerRef,
    toggleFullscreen,
    isFullscreen,
  } = useChart({
    isDarkTheme,
    timeFrame,
    chartType,
    showVolume,
    showEMA,
  })

  // Audio alerts hook
  const {
    isEnabled: alertsEnabled,
    setIsEnabled: setAlertsEnabled,
    volume: alertVolume,
    setVolume: setAlertVolume,
    lastAlertTime,
    alertType,
    checkForAlerts,
  } = useAudioAlerts()

  // Add a reference to the WebSocket for direct access
  const wsRef = useRef<WebSocket | null>(null)

  // Update the useWebSocket hook usage to expose the WebSocket reference
  const {
    isConnected,
    lastMessage,
    error: wsError,
    wsInstance,
  } = useWebSocket(`ws://${window.location.hostname}:8080`, timeFrame)

  // Store the WebSocket reference
  useEffect(() => {
    if (wsInstance) {
      wsRef.current = wsInstance
    }
  }, [wsInstance])

  // Use the drawing tools hook
  const {
    activeDrawing,
    isDrawing,
    drawings,
    getLogicalCoordinates,
    handleChartMouseDown,
    handleChartMouseMove,
    handleChartMouseUp,
    clearDrawings,
  } = useDrawingTools({
    chartInstanceRef,
    candleSeriesRef,
    candleDataRef,
    selectedTool,
    isDarkTheme,
  })

  // Set up chart mouse event listeners
  useEffect(() => {
    if (!chartInstanceRef.current) return

    const chart = chartInstanceRef.current

    chart.subscribeClick(handleChartMouseDown)
    chart.subscribeCrosshairMove(handleChartMouseMove)
    document.addEventListener("mouseup", handleChartMouseUp)

    return () => {
      chart.unsubscribeClick(handleChartMouseDown)
      chart.unsubscribeCrosshairMove(handleChartMouseMove)
      document.removeEventListener("mouseup", handleChartMouseUp)
    }
  }, [handleChartMouseDown, handleChartMouseMove, handleChartMouseUp])

  // Enhanced WebSocket message handling
  useEffect(() => {
    if (!lastMessage || !candleSeriesRef.current) return

    const updateChartData = () => {
      try {
        console.log("📨 Received WebSocket message:", lastMessage.type)

        // Handle different message types from backend
        if (lastMessage.type === "initial_data") {
          console.log("📊 Received initial data")
        } else if (lastMessage.type === "signals" || lastMessage.type === "signalsUpdated") {
          // Handle signal updates from backend
          const signalData = lastMessage.data
          console.log("📊 Received signals from backend:", {
            type: lastMessage.type,
            symbol: signalData.symbol,
            timeframe: signalData.timeframe,
            totalSignals: signalData.stats?.totalSignals || 0,
            enabledStrategies: signalData.stats?.enabledStrategies,
            breakdown: {
              liquidity: signalData.liquidity?.length || 0,
              threeWave: signalData.threeWave?.length || 0,
              predictive: signalData.predictive?.length || 0,
              rsiSwing: signalData.rsiSwing?.length || 0,
              volume: signalData.volume?.length || 0,
              advancedPattern: signalData.advancedPattern?.length || 0,
              divergence: signalData.divergence?.length || 0,
            },
          })

          // Update signals state with the complete data from backend
          setSignals({
            liquidity: signalData.liquidity || [],
            threeWave: signalData.threeWave || [],
            predictive: signalData.predictive || [],
            rsiSwing: signalData.rsiSwing || [],
            volume: signalData.volume || [],
            advancedPattern: signalData.advancedPattern || [],
            divergence: signalData.divergence || [],
            stats: signalData.stats || { totalSignals: 0, enabledStrategies: {} },
            timestamp: signalData.timestamp || Date.now(),
            symbol: signalData.symbol,
            timeframe: signalData.timeframe,
          })

          // Update signal settings from backend enabled strategies
          if (signalData.stats?.enabledStrategies) {
            const backendStrategies = signalData.stats.enabledStrategies
            console.log("📝 Updating signal settings from backend strategies:", backendStrategies)

            setSignalSettings({
              showLiquidity: backendStrategies.liquidity || false,
              showThreeWave: backendStrategies.threeWave || false,
              showPredictive: backendStrategies.predictive || false,
              showRsiSwing: backendStrategies.rsiSwing || false,
              showVolume: backendStrategies.volume || false,
              showAdvancedPattern: backendStrategies.advancedPattern || false,
              showDivergence: backendStrategies.divergence || false,
            })
          }

          // Create markers for visualization
          const markers = createMarkersFromBackendSignals(signalData, signalSettings)
          setSignalMarkers(markers)
          console.log(`📍 Created ${markers.length} markers for chart`)

          // Check for alerts using backend signals
          if (alertsEnabled) {
            checkForAlertsFromBackendSignals(signalData)
          }
        } else if (lastMessage.type === "newSignal") {
          // Handle individual new signals for immediate alerts
          console.log("🚨 New individual signal received:", lastMessage.data)

          // Add the new signal to our existing signals
          if (lastMessage.data && lastMessage.data.signalType && lastMessage.data.signal) {
            const signalType = lastMessage.data.signalType
            const newSignal = lastMessage.data.signal

            setSignals((prevSignals) => {
              // Create a copy of the previous signals array for this type
              const updatedSignalArray = [...(prevSignals[signalType] || [])]

              // Add the new signal if it doesn't already exist
              const signalExists = updatedSignalArray.some(
                (s) => s.time === newSignal.time && s.type === newSignal.type && s.direction === newSignal.direction,
              )

              if (!signalExists) {
                updatedSignalArray.push(newSignal)
              }

              // Update the stats
              const updatedStats = {
                ...(prevSignals.stats || {}),
                totalSignals: (prevSignals.stats?.totalSignals || 0) + (signalExists ? 0 : 1),
              }

              // Return the updated signals object
              return {
                ...prevSignals,
                [signalType]: updatedSignalArray,
                stats: updatedStats,
                timestamp: Date.now(),
              }
            })
          }

          // Trigger alert for new signal
          if (alertsEnabled && lastMessage.data) {
            const signalData = lastMessage.data

            // Play alert sound for new signal
            if (candleDataRef.current.length > 0) {
              const latestCandle = candleDataRef.current[candleDataRef.current.length - 1]
              checkForAlerts([signalData.signal], latestCandle)
            }
          }
        } else if (lastMessage.type === "strategy_toggled" || lastMessage.type === "strategy_toggle_confirmation") {
          // Handle strategy toggle events
          const { strategy, enabled, enabledStrategies } = lastMessage.data
          console.log(`🎯 Strategy ${strategy} ${enabled ? "enabled" : "disabled"}`)

          // Use backend's enabledStrategies as source of truth if provided
          if (enabledStrategies) {
            console.log(`📝 Updating frontend settings from backend state:`, enabledStrategies)
            setSignalSettings({
              showLiquidity: enabledStrategies.liquidity || false,
              showThreeWave: enabledStrategies.threeWave || false,
              showPredictive: enabledStrategies.predictive || false,
              showRsiSwing: enabledStrategies.rsiSwing || false,
              showVolume: enabledStrategies.volume || false,
              showAdvancedPattern: enabledStrategies.advancedPattern || false,
              showDivergence: enabledStrategies.divergence || false,
            })
          } else {
            // Fallback to individual strategy update
            setSignalSettings((prevSettings) => {
              const updatedSettings = { ...prevSettings }

              // Map backend strategy name to frontend setting name
              if (strategy === "liquidity") updatedSettings.showLiquidity = enabled
              else if (strategy === "threeWave") updatedSettings.showThreeWave = enabled
              else if (strategy === "predictive") updatedSettings.showPredictive = enabled
              else if (strategy === "rsiSwing") updatedSettings.showRsiSwing = enabled
              else if (strategy === "volume") updatedSettings.showVolume = enabled
              else if (strategy === "advancedPattern") updatedSettings.showAdvancedPattern = enabled
              else if (strategy === "divergence") updatedSettings.showDivergence = enabled

              console.log(`📝 Updated frontend settings for ${strategy}:`, updatedSettings)
              return updatedSettings
            })
          }

          // If we have new signals data, update the signals state
          if (lastMessage.data.signals) {
            const newSignals = lastMessage.data.signals
            setSignals({
              ...newSignals,
              timestamp: Date.now(),
            })
          }
        } else if (lastMessage.type === "strategy_disabled") {
          // Handle strategy disabled events
          const { strategy, signals: newSignals } = lastMessage.data
          console.log(`❌ Strategy ${strategy} disabled`)

          // Update the frontend strategy settings
          setSignalSettings((prevSettings) => {
            const updatedSettings = { ...prevSettings }

            // Map backend strategy name to frontend setting name
            if (strategy === "liquidity") updatedSettings.showLiquidity = false
            else if (strategy === "threeWave") updatedSettings.showThreeWave = false
            else if (strategy === "predictive") updatedSettings.showPredictive = false
            else if (strategy === "rsiSwing") updatedSettings.showRsiSwing = false
            else if (strategy === "volume") updatedSettings.showVolume = false
            else if (strategy === "advancedPattern") updatedSettings.showAdvancedPattern = false
            else if (strategy === "divergence") updatedSettings.showDivergence = false

            return updatedSettings
          })

          if (newSignals) {
            setSignals({
              ...newSignals,
              timestamp: Date.now(),
            })
          }
        } else if (lastMessage.type === "candle_update") {
          // Handle real-time candle updates
          const { candle, candles } = lastMessage.data

          if (candle) {
            const newCandle: CandleData = {
              time: candle.time as Time,
              open: candle.open,
              high: candle.high,
              low: candle.low,
              close: candle.close,
              volume: candle.volume,
            }

            // Update chart
            candleSeriesRef.current?.update(newCandle)

            if (volumeSeriesRef.current) {
              volumeSeriesRef.current.update({
                time: newCandle.time,
                value: newCandle.volume,
                color: newCandle.close > newCandle.open ? "#10B981" : "#EF4444",
              })
            }

            // Update candle data
            if (candles) {
              candleDataRef.current = candles

              if (rsiSeriesRef.current) {
                const rsiData = calculateRSI(candles)
                if (rsiData.length > 0) {
                  rsiSeriesRef.current.update(rsiData[rsiData.length - 1])
                }
              }
            }

            console.log(`📈 Updated chart with real-time candle: ${newCandle.close}`)
          }
        }
      } catch (error) {
        console.error("Error processing WebSocket message:", error)
      }
    }
    updateChartData()
  }, [lastMessage, calculateRSI, alertsEnabled, checkForAlerts, signalSettings, timeFrame])

  // Handle timeframe changes - enhanced for better signal management
  useEffect(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      console.log(`🔄 Timeframe changed to ${timeFrame}, refreshing chart...`)

      // Reset ALL chart data references
      candleDataRef.current = []
      indicatorDataRef.current = []

      // Clear existing markers
      if (candleSeriesRef.current) {
        candleSeriesRef.current.setMarkers([])
      }

      // Clear signals COMPLETELY and reset settings
      setSignals({
        liquidity: [],
        threeWave: [],
        predictive: [],
        rsiSwing: [],
        volume: [],
        advancedPattern: [],
        divergence: [],
        stats: { totalSignals: 0, enabledStrategies: {} },
        timestamp: Date.now(),
      })

      setSignalMarkers([])

      // Request timeframe switch
      wsRef.current.send(
        JSON.stringify({
          type: "switch_timeframe",
          timeframe: timeFrame,
        }),
      )

      // Fetch fresh signals and settings after switch
      setTimeout(() => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: "request_signals",
              timeframe: timeFrame,
            }),
          )
          console.log(`📊 Requested fresh signals for ${timeFrame}`)
        }
      }, 1000)
    }
  }, [timeFrame])

  // Add initial signal fetch when WebSocket connects
  useEffect(() => {
    if (isConnected && wsRef.current) {
      console.log("🔗 WebSocket connected, requesting initial signals...")
      setTimeout(() => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: "request_signals",
              timeframe: timeFrame,
            }),
          )
          console.log(`📊 Requested initial signals for ${timeFrame}`)
        }
      }, 500)
    }
  }, [isConnected, timeFrame])

  useEffect(() => {
    setIsChartLoading(true)
    const timer = setTimeout(() => {
      setIsChartLoading(false)
    }, 1500)

    return () => clearTimeout(timer)
  }, [timeFrame])

  // Enhanced signal settings persistence
  useEffect(() => {
    try {
      localStorage.setItem("signalSettings", JSON.stringify(signalSettings))
      console.log("📝 Saved signal settings to localStorage:", signalSettings)
    } catch (error) {
      console.error("Error saving signal settings to localStorage:", error)
    }
  }, [signalSettings])

  // Load saved signal settings on component mount
  useEffect(() => {
    try {
      const savedSettings = localStorage.getItem("signalSettings")
      if (savedSettings) {
        const parsedSettings = JSON.parse(savedSettings)
        console.log("📝 Loaded signal settings from localStorage:", parsedSettings)
        setSignalSettings(parsedSettings)
      }
    } catch (error) {
      console.error("Error loading signal settings from localStorage:", error)
    }
  }, [])

  // Create markers from backend signals - updated to handle all signal types
  const createMarkersFromBackendSignals = useCallback((signalData: any, settings: any) => {
    const markers: any[] = []

    // Only create markers for enabled signal types
    if (settings.showLiquidity && signalData.liquidity) {
      signalData.liquidity.forEach((signal: any) => {
        const isConfirmed = signal.type === "confirmed_breakout"
        markers.push({
          time: signal.candleTime || signal.time,
          position: signal.direction === "bullish" ? "belowBar" : "aboveBar",
          color: isConfirmed ? "#22C55E" : "#EF4444",
          shape: isConfirmed ? "arrowUp" : "arrowDown",
          text: `💧 ${signal.direction?.toUpperCase() || "LIQ"} ${signal.type?.replace("_", " ").toUpperCase() || ""}`,
          size: 1,
        })
      })
    }

    if (settings.showThreeWave && signalData.threeWave) {
      signalData.threeWave.forEach((signal: any) => {
        markers.push({
          time: signal.candleTime || signal.time,
          position: signal.type === "bullish_reversal" ? "belowBar" : "aboveBar",
          color: signal.type === "bullish_reversal" ? "#00BFFF" : "#FFA500",
          shape: "circle",
          text: `🌊 ${signal.type === "bullish_reversal" ? "BULL" : "BEAR"}`,
          size: 1,
        })
      })
    }

    if (settings.showPredictive && signalData.predictive) {
      signalData.predictive.forEach((signal: any) => {
        markers.push({
          time: signal.candleTime || signal.time,
          position: signal.type?.includes("bullish") ? "belowBar" : "aboveBar",
          color: signal.stage === "strong_setup" ? "#FFD700" : "#FFA500",
          shape: signal.stage === "strong_setup" ? "diamond" : "square",
          text: `🔮 ${signal.type?.includes("bullish") ? "BULL" : "BEAR"} ${(signal.confidence * 100).toFixed(0)}%`,
          size: 1,
        })
      })
    }

    if (settings.showRsiSwing && signalData.rsiSwing) {
      signalData.rsiSwing.forEach((signal: any) => {
        markers.push({
          time: signal.candleTime || signal.time,
          position: signal.type === "equal_highs" ? "aboveBar" : "belowBar",
          color: signal.type === "equal_highs" ? "#FF4444" : "#00CCC0",
          shape: "circle",
          text: `📊 ${signal.type === "equal_highs" ? "EQ HIGH" : "EQ LOW"}`,
          size: 1,
        })
      })
    }

    if (settings.showVolume && signalData.volume) {
      signalData.volume.forEach((signal: any) => {
        let markerColor = "#9333EA"
        let markerText = "📈 VOL"
        let markerShape = "square"

        switch (signal.type) {
          case "volume_spike":
            markerColor = "#9333EA"
            markerText = `📈 SPIKE ${signal.volumeRatio?.toFixed(1)}x`
            break
          case "breakout":
          case "breakdown":
            markerColor = signal.confirmed ? "#22C55E" : "#EF4444"
            markerText = `📈 ${signal.type.toUpperCase()}${signal.confirmed ? " ✓" : " ?"}`
            markerShape = signal.confirmed ? "arrowUp" : "square"
            break
          case "order_block":
            markerColor = signal.direction === "bullish" ? "#00FF88" : "#FF4444"
            markerText = `📦 OB ${signal.direction === "bullish" ? "▲" : "▼"}`
            markerShape = "diamond"
            break
          case "liquidity_spike":
            markerColor = "#FF6B35"
            markerText = `💧 LQ ${signal.volumeRatio?.toFixed(1)}x`
            break
          case "bos":
          case "choch":
            markerColor = "#00BFFF"
            markerText = `🏗️ ${signal.type.toUpperCase()}`
            break
          default:
            markerText = `📈 ${signal.type?.toUpperCase() || "VOL"}`
        }

        markers.push({
          time: signal.candleTime || signal.time,
          position: signal.direction === "bullish" ? "belowBar" : "aboveBar",
          color: markerColor,
          shape: markerShape,
          text: markerText,
          size: 1,
        })
      })
    }

    if (settings.showAdvancedPattern && signalData.advancedPattern) {
      signalData.advancedPattern.forEach((signal: any) => {
        let markerColor = "#8B5CF6"
        let markerText = "🔬 PATTERN"

        switch (signal.type) {
          case "triple_low_bullish":
            markerColor = "#00FF88"
            markerText = `🔺 3L BULL ${(signal.confidence * 100).toFixed(0)}%`
            break
          case "triple_low_bearish":
            markerColor = "#FF4444"
            markerText = `🔻 3L BEAR ${(signal.confidence * 100).toFixed(0)}%`
            break
          case "fvg_confirmation":
            markerColor = "#8B5CF6"
            markerText = `📊 FVG ${signal.trendDirection === "up" ? "▲" : "▼"}`
            break
          default:
            markerText = `🔬 ${signal.type?.toUpperCase() || "PATTERN"}`
        }

        markers.push({
          time: signal.candleTime || signal.time,
          position: signal.trendDirection === "up" ? "belowBar" : "aboveBar",
          color: markerColor,
          shape: "diamond",
          text: markerText,
          size: 1,
        })
      })
    }

    if (settings.showDivergence && signalData.divergence) {
      signalData.divergence.forEach((signal: any) => {
        markers.push({
          time: signal.candleTime || signal.time,
          position: signal.type === "bullish" ? "belowBar" : "aboveBar",
          color: signal.type === "bullish" ? "#10B981" : "#EF4444",
          shape: "circle",
          text: `📈 ${signal.type === "bullish" ? "BULL DIV" : "BEAR DIV"}`,
          size: 1,
        })
      })
    }

    console.log(`📍 Created ${markers.length} total markers from signals`)
    return markers
  }, [])

  // Update markers when signal settings change
  useEffect(() => {
    if (signals && Object.keys(signals).length > 0) {
      const markers = createMarkersFromBackendSignals(signals, signalSettings)
      setSignalMarkers(markers)
      console.log(`📍 Updated markers based on signal settings: ${markers.length} markers`)
    }
  }, [signals, signalSettings, createMarkersFromBackendSignals])

  // Check for alerts from backend signals
  const checkForAlertsFromBackendSignals = useCallback(
    (signalData: any) => {
      const allSignals = [
        ...(signalData.liquidity || []),
        ...(signalData.threeWave || []),
        ...(signalData.predictive || []),
        ...(signalData.rsiSwing || []),
        ...(signalData.volume || []),
        ...(signalData.advancedPattern || []),
        ...(signalData.divergence || []),
      ]

      if (allSignals.length > 0 && candleDataRef.current.length > 0) {
        const latestCandle = candleDataRef.current[candleDataRef.current.length - 1]
        checkForAlerts(allSignals, latestCandle)
      }
    },
    [checkForAlerts],
  )

  // Visualize signals on the chart
  useEffect(() => {
    if (!candleSeriesRef.current) return

    try {
      if (signalMarkers.length > 0) {
        const sortedMarkers = [...signalMarkers].sort((a, b) => a.time - b.time)
        candleSeriesRef.current.setMarkers(sortedMarkers)
        console.log("📍 Set", sortedMarkers.length, "markers on chart")
      } else {
        candleSeriesRef.current.setMarkers([])
        console.log("📍 Cleared all markers from chart")
      }
    } catch (error) {
      console.error("Error visualizing signals:", error)
      candleSeriesRef.current.setMarkers([])
    }
  }, [signalMarkers])

  // Calculate the remaining time for the current candle
  const calculateRemainingTime = useCallback(() => {
    if (!timeFrame) return "00:00"

    const now = Math.floor(Date.now() / 1000)
    const intervalSeconds = {
      "1m": 60,
      "5m": 300,
      "15m": 900,
      "30m": 1800,
      "1h": 3600,
      "4h": 14400,
      "1d": 86400,
    }[timeFrame]

    if (!intervalSeconds) return "00:00"

    const nextCandleTime = Math.ceil(now / intervalSeconds) * intervalSeconds
    const remainingSeconds = nextCandleTime - now

    const minutes = Math.floor(remainingSeconds / 60)
    const seconds = remainingSeconds % 60

    return `${minutes}:${String(seconds).padStart(2, "0")}`
  }, [timeFrame])

  // Update countdown timer every second
  useEffect(() => {
    const timer = setInterval(() => {
      calculateRemainingTime()
    }, 1000)

    return () => clearInterval(timer)
  }, [calculateRemainingTime])

  const livePriceRef = useRef<HTMLDivElement | null>(null)

  // Calculate signal statistics for the dropdown
  const signalStats = {
    liquidity: signals.liquidity?.length || 0,
    threeWave: signals.threeWave?.length || 0,
    predictive: signals.predictive?.length || 0,
    rsiSwing: signals.rsiSwing?.length || 0,
    volume: signals.volume?.length || 0,
    advancedPattern: signals.advancedPattern?.length || 0,
    divergence: signals.divergence?.length || 0,
  }

  // Signal Statistics Component
  const SignalStats = () => (
    <div className="mt-2 p-2 border-t border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between">
      <div className="flex flex-wrap items-center space-x-4">
        <div className="text-xs text-gray-700 dark:text-gray-300">
          <span className="font-bold">💧 Liquidity:</span> {signalStats.liquidity}
          {signalSettings.showLiquidity && (
            <span className="ml-2 px-1.5 py-0.5 rounded bg-green-100 dark:bg-green-800 text-green-800 dark:text-green-100">
              {signals.liquidity?.filter((s: any) => s.type === "confirmed_breakout").length || 0} confirmed
            </span>
          )}
        </div>
        <div className="text-xs text-gray-700 dark:text-gray-300">
          <span className="font-bold">🌊 3-Wave:</span> {signalStats.threeWave}
          {signalSettings.showThreeWave && (
            <>
              <span className="ml-2 px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-800 text-blue-800 dark:text-blue-100">
                {signals.threeWave?.filter((s: any) => s.type === "bullish_reversal").length || 0} bullish
              </span>
              <span className="ml-2 px-1.5 py-0.5 rounded bg-orange-100 dark:bg-orange-800 text-orange-800 dark:text-orange-100">
                {signals.threeWave?.filter((s: any) => s.type === "bearish_reversal").length || 0} bearish
              </span>
            </>
          )}
        </div>
        <div className="text-xs text-gray-700 dark:text-gray-300">
          <span className="font-bold">🔮 Predictive:</span> {signalStats.predictive}
          {signalSettings.showPredictive && (
            <>
              <span className="ml-2 px-1.5 py-0.5 rounded bg-yellow-100 dark:bg-yellow-800 text-yellow-800 dark:text-yellow-100">
                {signals.predictive?.filter((s: any) => s.stage === "strong_setup").length || 0} strong
              </span>
              <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-800 text-amber-800 dark:text-amber-100">
                {signals.predictive?.filter((s: any) => s.stage === "early_setup").length || 0} early
              </span>
            </>
          )}
        </div>
        <div className="text-xs text-gray-700 dark:text-gray-300">
          <span className="font-bold">📊 RSI:</span> {signalStats.rsiSwing}
          {signalSettings.showRsiSwing && (
            <>
              <span className="ml-2 px-1.5 py-0.5 rounded bg-teal-100 dark:bg-teal-800 text-teal-800 dark:text-teal-100">
                {signals.rsiSwing?.filter((s: any) => s.type === "equal_highs").length || 0} highs
              </span>
              <span className="ml-2 px-1.5 py-0.5 rounded bg-cyan-100 dark:bg-cyan-800 text-cyan-800 dark:text-cyan-100">
                {signals.rsiSwing?.filter((s: any) => s.type === "equal_lows").length || 0} lows
              </span>
            </>
          )}
        </div>
        <div className="text-xs text-gray-700 dark:text-gray-300">
          <span className="font-bold">📈 Volume:</span> {signalStats.volume}
          {signalSettings.showVolume && (
            <>
              <span className="ml-2 px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-800 text-purple-800 dark:text-purple-100">
                {signals.volume?.filter((s: any) => s.type === "order_block").length || 0} OB
              </span>
              <span className="ml-2 px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-800 text-indigo-800 dark:text-indigo-100">
                {signals.volume?.filter((s: any) => s.type === "volume_spike").length || 0} spikes
              </span>
            </>
          )}
        </div>
        <div className="text-xs text-gray-700 dark:text-gray-300">
          <span className="font-bold">🔬 Advanced:</span> {signalStats.advancedPattern}
          {signalSettings.showAdvancedPattern && (
            <>
              <span className="ml-2 px-1.5 py-0.5 rounded bg-violet-100 dark:bg-violet-800 text-violet-800 dark:text-violet-100">
                {signals.advancedPattern?.filter((s: any) => s.type?.includes("triple_low")).length || 0} 3L
              </span>
              <span className="ml-2 px-1.5 py-0.5 rounded bg-pink-100 dark:bg-pink-800 text-pink-800 dark:text-pink-100">
                {signals.advancedPattern?.filter((s: any) => s.type === "fvg_confirmation").length || 0} FVG
              </span>
            </>
          )}
        </div>
        <div className="text-xs text-gray-700 dark:text-gray-300">
          <span className="font-bold">📈 Divergence:</span> {signalStats.divergence}
          <span className="ml-4">⏱️ {calculateRemainingTime()}</span>
        </div>
      </div>
      <div className="text-xs text-gray-700 dark:text-gray-300">
        <span className="font-bold">🔔 Alerts:</span>
        <span
          className={`ml-2 px-1.5 py-0.5 rounded ${alertsEnabled
              ? "bg-green-100 dark:bg-green-800 text-green-800 dark:text-green-100"
              : "bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-100"
            }`}
        >
          {alertsEnabled ? "ON" : "OFF"}
        </span>
        {lastAlertTime && (
          <span className="ml-2 text-xs text-blue-600 dark:text-blue-400">
            Last: {new Date(lastAlertTime).toLocaleTimeString()}
            {alertType && (
              <span className="ml-1">
                (
                {alertType === "predictive_setup"
                  ? "🔮"
                  : alertType?.includes("3wave")
                    ? "🌊"
                    : alertType?.includes("bullish")
                      ? "📈"
                      : "📉"}
                )
              </span>
            )}
          </span>
        )}
      </div>
    </div>
  )

  return (
    <div
      ref={chartContainerRef}
      className={`bg-gray-100 dark:bg-gray-900 transition-colors duration-300 ${className} ${isFullscreen ? "fixed inset-0 z-50 p-0 m-0" : ""}`}
    >
      <div className={`max-w-7xl mx-auto ${isFullscreen ? "h-full" : ""}`}>
        <div className="mb-6 flex justify-between items-center">
          <div className="flex items-start">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">BTC/USD Live Chart</h1>
            <ConnectionStatus isConnected={isConnected} error={wsError || error} />
          </div>
          <div className="flex items-center space-x-2">
            <SignalControls
              signalSettings={signalSettings}
              onSignalSettingsChange={setSignalSettings}
              signalStats={signalStats}
              currentTimeFrame={timeFrame}
              wsRef={wsRef}
            />
            <AudioAlerts
              isEnabled={alertsEnabled}
              setIsEnabled={setAlertsEnabled}
              volume={alertVolume}
              setVolume={setAlertVolume}
              lastAlertTime={lastAlertTime}
              alertType={alertType}
            />
          </div>
        </div>

        {isLoading && (
          <div className="text-center py-4">
            <p className="text-blue-600 dark:text-blue-400">Loading chart data...</p>
          </div>
        )}

        <div
          className={`bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden transition-colors duration-300 ${isFullscreen ? "h-[calc(100%-80px)]" : ""}`}
          style={{ position: "relative" }}
        >
          {(isChartLoading || isLoading) && (
            <div className="absolute inset-0 bg-black bg-opacity-50 z-10 flex items-center justify-center">
              <div className="flex flex-col items-center space-y-4">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
                <p className="text-white font-medium">Loading {timeFrame} chart data...</p>
              </div>
            </div>
          )}
          <div className="flex h-full">
            <div className="relative">
              <div
                className={`transition-all duration-300 w-16 border-r border-gray-200 dark:border-gray-700 ${isFullscreen ? "h-full" : ""}`}
              >
                <DrawingTools
                  selectedTool={selectedTool}
                  setSelectedTool={setSelectedTool}
                  isDrawingVisible={isDrawingVisible}
                  setIsDrawingVisible={setIsDrawingVisible}
                  clearDrawings={clearDrawings}
                  isCollapsed={isCollapsed}
                  setIsCollapsed={setIsCollapsed}
                />
              </div>
            </div>
            <div className="flex-1 flex flex-col">
              <ChartControls
                timeFrame={timeFrame}
                setTimeFrame={setTimeFrame}
                chartType={chartType}
                setChartType={setChartType}
                isDarkTheme={isDarkTheme}
                setIsDarkTheme={setIsDarkTheme}
                showVolume={showVolume}
                setShowVolume={setShowVolume}
                showIndicator={showIndicator}
                setShowIndicator={setShowIndicator}
                isFullscreen={isFullscreen}
                toggleFullscreen={toggleFullscreen}
                showEMA={showEMA}
                setShowEMA={setShowEMA}
                isLoading={isChartLoading || isLoading}
              />

              <SignalStats />

              <div ref={mainChartRef} className={`w-full ${isFullscreen ? "flex-1" : "h-[400px]"} relative`} />

              {/* Indicator Chart */}
              <div
                ref={indicatorChartRef}
                className={`w-full ${isFullscreen ? "h-[150px]" : "h-[150px]"} mt-1 border-t border-gray-200 dark:border-gray-700`}
                style={{ display: showIndicator ? "block" : "none" }}
              />

              {candleDataRef.current.length > 0 && (
                <PriceStats
                  candleData={candleDataRef.current[candleDataRef.current.length - 1]}
                  ref={livePriceRef as React.Ref<HTMLDivElement>}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ChartContainer
