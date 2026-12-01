"use client"

import { useRef, useEffect, useState, useCallback } from "react"
import { createChart, type IChartApi, type ISeriesApi, type LineData, type Time, ColorType } from "lightweight-charts"
import type { CandleData, RSIData, TimeFrame, ChartType } from "../types/chart.types"
import axios from "axios"

interface UseChartProps {
  isDarkTheme: boolean
  timeFrame: TimeFrame
  chartType: ChartType
  showVolume: boolean
  showEMA: boolean
}

export function useChart({ isDarkTheme, timeFrame, chartType, showVolume, showEMA }: UseChartProps) {
  const mainChartRef = useRef<HTMLDivElement>(null)
  const indicatorChartRef = useRef<HTMLDivElement>(null)
  const chartInstanceRef = useRef<IChartApi | null>(null)
  const indicatorInstanceRef = useRef<IChartApi | null>(null)
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null)
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null)
  const rsiSeriesRef = useRef<ISeriesApi<"Line"> | null>(null)
  const emaSeriesRef = useRef<ISeriesApi<"Line"> | null>(null)

  const candleDataRef = useRef<CandleData[]>([])
  const indicatorDataRef = useRef<RSIData[]>([])

  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const chartContainerRef = useRef<HTMLDivElement>(null)

  // API base URL
  const API_BASE_URL = process.env.REACT_APP_API_URL || `http://${window.location.hostname}:5000`

  // Calculate RSI
  const calculateRSI = useCallback((candles: CandleData[], period = 14): LineData[] => {
    if (candles.length < period) return []

    const rsi: LineData[] = []
    let gains = 0
    let losses = 0

    // Calculate initial average gains and losses
    for (let i = 1; i < period; i++) {
      const change = candles[i].close - candles[i - 1].close
      if (change > 0) gains += change
      else losses -= change
    }

    gains /= period
    losses /= period

    if (losses === 0) {
      rsi.push({ time: candles[period - 1].time, value: 100 })
    } else {
      rsi.push({ time: candles[period - 1].time, value: 100 - 100 / (1 + gains / losses) })
    }

    // Calculate RSI for remaining candles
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
        rsi.push({ time: candles[i].time, value: 100 })
      } else {
        rsi.push({ time: candles[i].time, value: 100 - 100 / (1 + gains / losses) })
      }
    }

    return rsi
  }, [])

  // Calculate EMA
  const calculateEMA = useCallback((candles: CandleData[], period = 20): LineData[] => {
    if (candles.length < period) return []

    const ema: LineData[] = []
    const multiplier = 2 / (period + 1)

    // Calculate initial SMA
    let sum = 0
    for (let i = 0; i < period; i++) {
      sum += candles[i].close
    }
    const initialEMA = sum / period
    ema.push({ time: candles[period - 1].time, value: initialEMA })

    // Calculate EMA for remaining candles
    for (let i = period; i < candles.length; i++) {
      const currentEMA = (candles[i].close - ema[ema.length - 1].value) * multiplier + ema[ema.length - 1].value
      ema.push({ time: candles[i].time, value: currentEMA })
    }

    return ema
  }, [])

  // Fetch historical data
  const fetchHistoricalData = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)

      console.log(`📊 Fetching historical data for ${timeFrame}...`)

      const response = await axios.get(`${API_BASE_URL}/api/historical`, {
        params: {
          symbol: "BINANCE:BTCUSDT",
          timeframe: timeFrame,
          limit: 1000,
        },
        timeout: 10000,
      })

      if (response.data.success && response.data.data) {
        const candles = response.data.data.map((candle: any) => ({
          time: candle.time as Time,
          open: candle.open,
          high: candle.high,
          low: candle.low,
          close: candle.close,
          volume: candle.volume,
        }))

        candleDataRef.current = candles
        console.log(`✅ Loaded ${candles.length} historical candles`)

        return candles
      } else {
        throw new Error("Invalid response format")
      }
    } catch (err) {
      console.error("❌ Error fetching historical data:", err)
      setError("Failed to fetch historical data")
      return []
    } finally {
      setIsLoading(false)
    }
  }, [timeFrame, API_BASE_URL])

  // Initialize charts
  useEffect(() => {
    if (!mainChartRef.current || !indicatorChartRef.current) return

    // Chart theme configuration
    const chartOptions = {
      layout: {
        background: { type: ColorType.Solid, color: isDarkTheme ? "#1f2937" : "#ffffff" },
        textColor: isDarkTheme ? "#e5e7eb" : "#374151",
      },
      grid: {
        vertLines: { color: isDarkTheme ? "#374151" : "#e5e7eb" },
        horzLines: { color: isDarkTheme ? "#374151" : "#e5e7eb" },
      },
      crosshair: {
        mode: 1,
      },
      rightPriceScale: {
        borderColor: isDarkTheme ? "#4b5563" : "#d1d5db",
      },
      timeScale: {
        borderColor: isDarkTheme ? "#4b5563" : "#d1d5db",
        timeVisible: true,
        secondsVisible: false,
      },
    }

    // Create main chart
    const mainChart = createChart(mainChartRef.current, {
      ...chartOptions,
      height: mainChartRef.current.clientHeight,
      width: mainChartRef.current.clientWidth,
    })

    // Create indicator chart
    const indicatorChart = createChart(indicatorChartRef.current, {
      ...chartOptions,
      height: indicatorChartRef.current.clientHeight,
      width: indicatorChartRef.current.clientWidth,
    })

    chartInstanceRef.current = mainChart
    indicatorInstanceRef.current = indicatorChart

    // Create candlestick series
    const candleSeries = mainChart.addCandlestickSeries({
      upColor: "#10b981",
      downColor: "#ef4444",
      borderVisible: false,
      wickUpColor: "#10b981",
      wickDownColor: "#ef4444",
    })

    candleSeriesRef.current = candleSeries

    // Create volume series if enabled
    if (showVolume) {
      const volumeSeries = mainChart.addHistogramSeries({
        color: "#26a69a",
        priceFormat: {
          type: "volume",
        },
        priceScaleId: "volume",
      })

      mainChart.priceScale("volume").applyOptions({
        scaleMargins: {
          top: 0.8,
          bottom: 0,
        },
      })

      volumeSeriesRef.current = volumeSeries
    }

    // Create EMA series if enabled
    if (showEMA) {
      const emaSeries = mainChart.addLineSeries({
        color: "#2563eb",
        lineWidth: 2,
      })
      emaSeriesRef.current = emaSeries
    }

    // Create RSI series
    const rsiSeries = indicatorChart.addLineSeries({
      color: "#8b5cf6",
      lineWidth: 2,
    })

    // Add RSI reference lines
    indicatorChart
      .addLineSeries({
        color: isDarkTheme ? "#4b5563" : "#d1d5db",
        lineWidth: 1,
        lineStyle: 2,
      })
      .setData([
        { time: 0 as Time, value: 70 },
        { time: 9999999999 as Time, value: 70 },
      ])

    indicatorChart
      .addLineSeries({
        color: isDarkTheme ? "#4b5563" : "#d1d5db",
        lineWidth: 1,
        lineStyle: 2,
      })
      .setData([
        { time: 0 as Time, value: 30 },
        { time: 9999999999 as Time, value: 30 },
      ])

    rsiSeriesRef.current = rsiSeries

    // Handle resize
    const handleResize = () => {
      if (mainChartRef.current && chartInstanceRef.current) {
        chartInstanceRef.current.applyOptions({
          width: mainChartRef.current.clientWidth,
          height: mainChartRef.current.clientHeight,
        })
      }
      if (indicatorChartRef.current && indicatorInstanceRef.current) {
        indicatorInstanceRef.current.applyOptions({
          width: indicatorChartRef.current.clientWidth,
          height: indicatorChartRef.current.clientHeight,
        })
      }
    }

    window.addEventListener("resize", handleResize)

    // Load initial data
    fetchHistoricalData().then((candles) => {
      if (candles.length > 0) {
        // Set candlestick data
        candleSeries.setData(
          candles.map((candle) => ({
            time: candle.time,
            open: candle.open,
            high: candle.high,
            low: candle.low,
            close: candle.close,
          })),
        )

        // Set volume data
        if (volumeSeriesRef.current) {
          volumeSeriesRef.current.setData(
            candles.map((candle) => ({
              time: candle.time,
              value: candle.volume,
              color: candle.close > candle.open ? "#10b981" : "#ef4444",
            })),
          )
        }

        // Set EMA data
        if (emaSeriesRef.current) {
          const emaData = calculateEMA(candles)
          emaSeriesRef.current.setData(emaData)
        }

        // Set RSI data
        const rsiData = calculateRSI(candles)
        if (rsiData.length > 0) {
          rsiSeries.setData(rsiData)
          indicatorDataRef.current = rsiData
        }
      }
    })

    return () => {
      window.removeEventListener("resize", handleResize)
      mainChart.remove()
      indicatorChart.remove()
    }
  }, [isDarkTheme, showVolume, showEMA, fetchHistoricalData, calculateRSI, calculateEMA])

  // Add this useEffect after the main chart initialization useEffect
  useEffect(() => {
    if (!candleSeriesRef.current || !chartInstanceRef.current) return

    const updateChart = async () => {
      setIsLoading(true)
      try {
        console.log(`🔄 Updating chart for timeframe: ${timeFrame}`)
        const candles = await fetchHistoricalData()

        if (candles.length > 0 && candleSeriesRef.current) {
          // Set candlestick data
          candleSeriesRef.current.setData(
            candles.map((candle) => ({
              time: candle.time,
              open: candle.open,
              high: candle.high,
              low: candle.low,
              close: candle.close,
            })),
          )

          // Update volume data if enabled
          if (volumeSeriesRef.current) {
            volumeSeriesRef.current.setData(
              candles.map((candle) => ({
                time: candle.time,
                value: candle.volume,
                color: candle.close > candle.open ? "#10b981" : "#ef4444",
              })),
            )
          }

          // Update EMA data if enabled
          if (emaSeriesRef.current) {
            const emaData = calculateEMA(candles)
            emaSeriesRef.current.setData(emaData)
          }

          // Update RSI data
          if (rsiSeriesRef.current) {
            const rsiData = calculateRSI(candles)
            if (rsiData.length > 0) {
              rsiSeriesRef.current.setData(rsiData)
              indicatorDataRef.current = rsiData
            }
          }

          console.log(`✅ Chart updated with ${candles.length} candles for ${timeFrame}`)
        }
      } catch (error) {
        console.error("❌ Error updating chart data:", error)
        setError("Failed to update chart data")
      } finally {
        setIsLoading(false)
      }
    }

    updateChart()
  }, [timeFrame, fetchHistoricalData, calculateRSI, calculateEMA]) // Add timeFrame dependency

  // Toggle fullscreen
  const toggleFullscreen = useCallback(() => {
    if (!chartContainerRef.current) return

    if (!document.fullscreenElement) {
      chartContainerRef.current
        .requestFullscreen()
        .then(() => {
          setIsFullscreen(true)
        })
        .catch((err) => {
          console.error("Error attempting to enable fullscreen:", err)
        })
    } else {
      document
        .exitFullscreen()
        .then(() => {
          setIsFullscreen(false)
        })
        .catch((err) => {
          console.error("Error attempting to exit fullscreen:", err)
        })
    }
  }, [])

  // Listen for fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange)
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange)
  }, [])

  return {
    mainChartRef,
    indicatorChartRef,
    chartInstanceRef,
    indicatorInstanceRef,
    candleSeriesRef,
    volumeSeriesRef,
    rsiSeriesRef,
    emaSeriesRef,
    candleDataRef,
    indicatorDataRef,
    isLoading,
    error,
    fetchHistoricalData,
    calculateRSI,
    calculateEMA,
    chartContainerRef,
    toggleFullscreen,
    isFullscreen,
  }
}
