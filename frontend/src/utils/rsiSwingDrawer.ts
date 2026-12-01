"use client"

import type { ISeriesApi, IChartApi, Time } from "lightweight-charts"
import type { EqualSwingSignal } from "./rsiSwingDetection.ts"

export class RSISwingDrawer {
  private chart: IChartApi | null = null
  private swingLineSeries: ISeriesApi<"Line">[] = []
  private levelLineSeries: ISeriesApi<"Line">[] = []
  private markers: any[] = []
  private persistentSignals: Map<string, EqualSwingSignal> = new Map()

  constructor(chart: IChartApi) {
    this.chart = chart
  }

  setChart(chart: IChartApi) {
    this.chart = chart
  }

  // Add new signals to persistent storage with deduplication
  addSignals(signals: EqualSwingSignal[]): void {
    let newSignalsCount = 0

    signals.forEach((signal) => {
      // Check if signal already exists or if we have a similar signal
      const existingSignal = this.findSimilarSignal(signal)

      if (!existingSignal) {
        this.persistentSignals.set(signal.id, signal)
        newSignalsCount++
      }
    })

    console.log(`📊 Added ${newSignalsCount} new RSI swing signals. Total: ${this.persistentSignals.size}`)
  }

  // Find similar signal to avoid duplicates
  private findSimilarSignal(newSignal: EqualSwingSignal): EqualSwingSignal | null {
    for (const existingSignal of this.persistentSignals.values()) {
      // Check if signals use the same swing points (in any order)
      const sameSwings =
        (existingSignal.swing1.time === newSignal.swing1.time &&
          existingSignal.swing2.time === newSignal.swing2.time) ||
        (existingSignal.swing1.time === newSignal.swing2.time && existingSignal.swing2.time === newSignal.swing1.time)

      if (sameSwings && existingSignal.type === newSignal.type) {
        return existingSignal
      }
    }
    return null
  }

  // Draw all persistent signals
  drawAllSignals(): void {
    if (!this.chart) return

    // Clear existing drawings
    this.clearDrawings()

    const signals = Array.from(this.persistentSignals.values())

    signals.forEach((signal) => {
      this.drawEqualSwingSignal(signal)
    })

    console.log(`✅ Drew ${signals.length} RSI equal swing signals`)
  }

  // Draw a single equal swing signal
  private drawEqualSwingSignal(signal: EqualSwingSignal): void {
    if (!this.chart) return

    try {
      const { swing1, swing2, type } = signal

      // Simple color scheme
      const markerColor = type === "equal_highs" ? "#FF4444" : "#00CCC0"
      const isEqualHighs = type === "equal_highs"

      // Create markers for swing points - just simple dots without text
      const swing1Marker = {
        time: swing1.time as Time,
        position: isEqualHighs ? "aboveBar" : ("belowBar" as const),
        color: markerColor,
        shape: "circle" as const,
        text: "", // No text
        size: 0.2,
      }

      const swing2Marker = {
        time: swing2.time as Time,
        position: isEqualHighs ? "aboveBar" : ("belowBar" as const),
        color: markerColor,
        shape: "circle" as const,
        text: "", // No text
        size: 0.2,
      }

      this.markers.push(swing1Marker, swing2Marker)
    } catch (error) {
      console.error("❌ Error drawing RSI equal swing signal:", error)
    }
  }

  // Get all markers for chart display
  getMarkers(): any[] {
    return this.markers
  }

  // Clear all drawings but keep persistent signals
  private clearDrawings(): void {
    // Clear swing line series
    this.swingLineSeries.forEach((series) => {
      try {
        this.chart?.removeSeries(series)
      } catch (error) {
        console.warn("Could not remove swing line series:", error)
      }
    })
    this.swingLineSeries = []

    // Clear level line series
    this.levelLineSeries.forEach((series) => {
      try {
        this.chart?.removeSeries(series)
      } catch (error) {
        console.warn("Could not remove level line series:", error)
      }
    })
    this.levelLineSeries = []

    // Clear markers
    this.markers = []
  }

  // Clear everything including persistent signals
  clearAll(): void {
    this.clearDrawings()
    this.persistentSignals.clear()
    console.log("🧹 Cleared all RSI swing signals and drawings")
  }

  // Get count of persistent signals
  getSignalCount(): number {
    return this.persistentSignals.size
  }

  // Get all persistent signals
  getAllSignals(): EqualSwingSignal[] {
    return Array.from(this.persistentSignals.values())
  }

  // Remove specific signal
  removeSignal(signalId: string): void {
    this.persistentSignals.delete(signalId)
    this.drawAllSignals() // Redraw without the removed signal
  }

  // Check if drawer is ready
  isReady(): boolean {
    return this.chart !== null
  }

  // Redraw all signals (useful when chart scale changes)
  redraw(): void {
    this.drawAllSignals()
  }
}

export default RSISwingDrawer
