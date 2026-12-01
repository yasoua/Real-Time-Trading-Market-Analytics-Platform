import { type ISeriesApi, type IChartApi, type CandlestickData, LineStyle, type Time } from "lightweight-charts"

export class WaveDrawer {
  private chart: IChartApi | null = null
  private candles: CandlestickData[] = []
  private waveSeries: ISeriesApi<"Line">[] = []
  private predictiveSeries: ISeriesApi<"Line">[] = []
  private predictiveMarkers: any[] = []

  constructor(chart: IChartApi) {
    this.chart = chart
  }

  setChart(chart: IChartApi) {
    this.chart = chart
  }

  setCandles(candles: CandlestickData[]) {
    this.candles = candles
  }

  drawWave(pattern: any): void {
    if (!this.chart || !this.candles.length) return

    try {
      const { pivots, prices, type } = pattern

      if (!pivots || pivots.length < 2) return

      // Get coordinates for the pattern points
      const coords: Array<{ time: number; price: number }> = []

      for (let i = 0; i < Math.min(pivots.length, prices.length); i++) {
        const candleIndex = pivots[i]
        if (candleIndex >= 0 && candleIndex < this.candles.length) {
          const candleTime = this.candles[candleIndex].time
          coords.push({
            time: typeof candleTime === "number" ? candleTime : Number(candleTime),
            price: prices[i],
          })
        }
      }

      if (coords.length < 2) return

      // Create wave pattern line series
      const lineSeries = this.chart.addLineSeries({
        color: type.includes("bullish") ? "green" : "red",
        lineWidth: 2,
        lineStyle: type.includes("harmonic") ? LineStyle.Dashed : LineStyle.Solid,
        crosshairMarkerVisible: false,
        priceLineVisible: false,
        lastValueVisible: false,
      })

      // Set the line data
      const lineData = coords.map((coord) => ({
        time: coord.time as Time,
        value: coord.price,
      }))

      lineSeries.setData(lineData)

      // Store the series for cleanup
      this.waveSeries = this.waveSeries || []
      this.waveSeries.push(lineSeries)

      //console.log`✅ Drew ${type} wave pattern`)
    } catch (error) {
      console.error("❌ Error drawing wave pattern:", error)
    }
  }

  drawThreeWaveSignal(signal: any): void {
    if (!this.chart || !this.candles.length) return

    try {
      const { pivots, prices, type } = signal

      if (!pivots || pivots.length < 3) return

      // Get coordinates for the three wave pattern points
      const coords: Array<{ time: number; price: number }> = []

      for (let i = 0; i < Math.min(pivots.length, prices.length); i++) {
        const candleIndex = pivots[i]
        if (candleIndex >= 0 && candleIndex < this.candles.length) {
          const candleTime = this.candles[candleIndex].time
          coords.push({
            time: typeof candleTime === "number" ? candleTime : Number(candleTime),
            price: prices[i],
          })
        }
      }

      if (coords.length < 3) return

      // Create three-wave pattern line series
      const lineColor = type === "bullish_reversal" ? "#00BFFF" : "#FFA500"

      const lineSeries = this.chart.addLineSeries({
        color: lineColor,
        lineWidth: 3,
        lineStyle: LineStyle.Solid,
        crosshairMarkerVisible: false,
        priceLineVisible: false,
        lastValueVisible: false,
      })

      // Set the line data connecting all three points
      const lineData = coords.map((coord) => ({
        time: coord.time as Time,
        value: coord.price,
      }))

      lineSeries.setData(lineData)

      // Store the series for cleanup
      this.waveSeries = this.waveSeries || []
      this.waveSeries.push(lineSeries)

      //console.log`✅ Drew three-wave ${type} signal`)
    } catch (error) {
      console.error("❌ Error drawing three-wave signal:", error)
    }
  }

  drawPredictiveSignal(signal: any): void {
    if (!this.chart || !this.candles.length) return

    try {
      const { pivots, prices, type, stage, confidence } = signal

      if (!pivots || pivots.length < 2) return

      // Get coordinates for the pattern points
      const coords: Array<{ time: number; price: number }> = []

      for (let i = 0; i < Math.min(pivots.length, prices.length); i++) {
        const candleIndex = pivots[i]
        if (candleIndex >= 0 && candleIndex < this.candles.length) {
          const candleTime = this.candles[candleIndex].time
          coords.push({
            time: typeof candleTime === "number" ? candleTime : Number(candleTime),
            price: prices[i],
          })
        }
      }

      if (coords.length < 2) return

      // Create predictive pattern line series
      const lineColor =
        stage === "strong_setup"
          ? type.includes("bullish")
            ? "#FFD700"
            : "#FF8C00" // Gold/DarkOrange for strong
          : type.includes("bullish")
            ? "#FFA500"
            : "#FF6347" // Orange/Tomato for early

      const lineSeries = this.chart.addLineSeries({
        color: lineColor,
        lineWidth: 2,
        lineStyle: stage === "early_setup" ? LineStyle.Dashed : LineStyle.Solid,
        crosshairMarkerVisible: false,
        priceLineVisible: false,
        lastValueVisible: false,
      })

      // Set the line data
      const lineData = coords.map((coord) => ({
        time: coord.time as Time,
        value: coord.price,
      }))

      lineSeries.setData(lineData)

      // Add confidence label
      if (coords.length > 0) {
        const lastCoord = coords[coords.length - 1]
        const isBullish = type.includes("bullish")
        const marker = {
          time: lastCoord.time as Time,
          position: isBullish ? "belowBar" : "aboveBar",
          color: lineColor,
          shape: stage === "strong_setup" ? "diamond" : "square",
          text: `${isBullish ? "📈 BULL" : "📉 BEAR"} ${(confidence * 100).toFixed(0)}%`,
          size: 1,
        }

        // Store the marker for later use
        this.predictiveMarkers = this.predictiveMarkers || []
        this.predictiveMarkers.push(marker)
      }

      // Store the series for cleanup
      this.predictiveSeries = this.predictiveSeries || []
      this.predictiveSeries.push(lineSeries)

      //console.log`✅ Drew predictive ${type} signal with ${(confidence * 100).toFixed(0)}% confidence`)
    } catch (error) {
      console.error("❌ Error drawing predictive signal:", error)
    }
  }

  clearPredictiveSignals(): void {
    if (this.predictiveSeries) {
      this.predictiveSeries.forEach((series) => {
        try {
          this.chart?.removeSeries(series)
        } catch (error) {
          console.warn("Could not remove predictive series:", error)
        }
      })
      this.predictiveSeries = []
    }

    this.predictiveMarkers = []
  }

  clearWaves(): void {
    // Clear existing wave series
    if (this.waveSeries) {
      this.waveSeries.forEach((series) => {
        try {
          this.chart?.removeSeries(series)
        } catch (error) {
          console.warn("Could not remove wave series:", error)
        }
      })
      this.waveSeries = []
    }

    // Clear predictive signals
    this.clearPredictiveSignals()

    //console.log"🧹 Cleared all wave patterns and predictive signals")
  }

  redrawWaves(): void {
    // This method can be called when the chart scale changes
    // For now, we'll just log that a redraw was requested
    // In a more advanced implementation, we might store the original data
    // and redraw all patterns with updated coordinates
    //console.log"🔄 Redraw waves requested")

    // If we had stored pattern data, we could redraw them here
    // For now, the existing series should automatically adjust to scale changes
  }

  // Helper method to get current wave count
  getWaveCount(): number {
    return this.waveSeries.length
  }

  // Helper method to get predictive signal count
  getPredictiveSignalCount(): number {
    return this.predictiveSeries.length
  }

  // Method to remove a specific series by index
  removeWaveByIndex(index: number): void {
    if (index >= 0 && index < this.waveSeries.length) {
      try {
        this.chart?.removeSeries(this.waveSeries[index])
        this.waveSeries.splice(index, 1)
        //console.log`✅ Removed wave at index ${index}`)
      } catch (error) {
        console.error(`❌ Error removing wave at index ${index}:`, error)
      }
    }
  }

  // Method to check if chart is available
  isChartReady(): boolean {
    return this.chart !== null
  }
}

export default WaveDrawer
