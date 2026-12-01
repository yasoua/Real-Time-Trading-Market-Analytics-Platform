"use client"

import { type ISeriesApi, type IChartApi, LineStyle, type Time } from "lightweight-charts"
import type { AdvancedPatternSignal, FairValueGap, PriceActionLow } from "./advancedPatternDetection.ts"

export class AdvancedPatternDrawer {
    private chart: IChartApi | null = null
    private patternSeries: ISeriesApi<"Line">[] = []
    private fvgSeries: ISeriesApi<"Line">[] = []
    private markers: any[] = []

    constructor(chart: IChartApi) {
        this.chart = chart
    }

    setChart(chart: IChartApi) {
        this.chart = chart
    }

    // Draw triple low pattern with connecting lines
    drawTripleLowPattern(signal: AdvancedPatternSignal): void {
        if (!this.chart || signal.lows.length < 3) return

        try {
            const { lows, type, rsiPattern } = signal
            const [low1, low2, low3] = lows

            // Color based on pattern type
            const lineColor = type === "triple_low_bullish" ? "#00FF88" : "#FF4444"
            const rsiColor = type === "triple_low_bullish" ? "#88FF00" : "#FF8800"

            // Draw price action line connecting the three lows
            const priceLineSeries = this.chart.addLineSeries({
                color: lineColor,
                lineWidth: 3,
                lineStyle: LineStyle.Solid,
                crosshairMarkerVisible: false,
                priceLineVisible: false,
                lastValueVisible: false,
                title: `${type === "triple_low_bullish" ? "Bullish" : "Bearish"} Triple Low`
            })

            const priceLineData = [
                { time: low1.time as Time, value: low1.price },
                { time: low2.time as Time, value: low2.price },
                { time: low3.time as Time, value: low3.price }
            ]

            priceLineSeries.setData(priceLineData)
            this.patternSeries.push(priceLineSeries)

            // Draw RSI divergence line (scaled to price for visualization)
            const rsiLineSeries = this.chart.addLineSeries({
                color: rsiColor,
                lineWidth: 2,
                lineStyle: LineStyle.Dashed,
                crosshairMarkerVisible: false,
                priceLineVisible: false,
                lastValueVisible: false,
                title: "RSI Divergence"
            })

            // Scale RSI values to price range for visualization
            const priceRange = Math.max(...lows.map(l => l.price)) - Math.min(...lows.map(l => l.price))
            const rsiScale = priceRange / 50 // Scale RSI (0-100) to price range
            const basePrice = Math.min(...lows.map(l => l.price))

            const rsiLineData = [
                { time: low1.time as Time, value: basePrice + (low1.rsi * rsiScale) },
                { time: low2.time as Time, value: basePrice + (low2.rsi * rsiScale) },
                { time: low3.time as Time, value: basePrice + (low3.rsi * rsiScale) }
            ]

            rsiLineSeries.setData(rsiLineData)
            this.patternSeries.push(rsiLineSeries)

            // Add pattern markers
            const patternMarkers = lows.map((low, index) => ({
                time: low.time as Time,
                position: "belowBar" as const,
                color: lineColor,
                shape: index === 2 ? "diamond" : "circle" as const,
                text: `L${index + 1}: ${low.price.toFixed(2)} (RSI: ${low.rsi.toFixed(1)})`,
                size: 1
            }))

            // Add confirmation marker
            const confirmationMarker = {
                time: low3.time as Time,
                position: type === "triple_low_bullish" ? "belowBar" : "aboveBar" as const,
                color: type === "triple_low_bullish" ? "#00FF88" : "#FF4444",
                shape: "arrowUp" as const,
                text: `${type === "triple_low_bullish" ? "🔺 BULLISH" : "🔻 BEARISH"} PATTERN (${(signal.confidence * 100).toFixed(0)}%)`,
                size: 2
            }

            this.markers.push(...patternMarkers, confirmationMarker)

            //console.log(`✅ Drew ${type} pattern with ${lows.length} lows`)

        } catch (error) {
            console.error("❌ Error drawing triple low pattern:", error)
        }
    }

    // Draw Fair Value Gaps as rectangles
    drawFairValueGaps(fvgs: FairValueGap[]): void {
        if (!this.chart || !fvgs.length) return

        try {
            fvgs.forEach((fvg, index) => {
                // Create FVG visualization using line series
                const fvgColor = fvg.direction === "bullish" ?
                    "rgba(0, 255, 136, 0.3)" : "rgba(255, 68, 68, 0.3)"

                const borderColor = fvg.direction === "bullish" ? "#00FF88" : "#FF4444"

                // Draw top line of FVG
                const topLineSeries = this.chart!.addLineSeries({
                    color: borderColor,
                    lineWidth: 2,
                    lineStyle: fvg.isFilled ? LineStyle.Dotted : LineStyle.Solid,
                    crosshairMarkerVisible: false,
                    priceLineVisible: false,
                    lastValueVisible: false,
                    title: `FVG ${fvg.direction} ${index + 1}`
                })

                const topLineData = [
                    { time: fvg.startTime as Time, value: fvg.gapHigh },
                    { time: fvg.endTime as Time, value: fvg.gapHigh }
                ]

                topLineSeries.setData(topLineData)
                this.fvgSeries.push(topLineSeries)

                // Draw bottom line of FVG
                const bottomLineSeries = this.chart!.addLineSeries({
                    color: borderColor,
                    lineWidth: 2,
                    lineStyle: fvg.isFilled ? LineStyle.Dotted : LineStyle.Solid,
                    crosshairMarkerVisible: false,
                    priceLineVisible: false,
                    lastValueVisible: false,
                    title: `FVG ${fvg.direction} ${index + 1} Bottom`
                })

                const bottomLineData = [
                    { time: fvg.startTime as Time, value: fvg.gapLow },
                    { time: fvg.endTime as Time, value: fvg.gapLow }
                ]

                bottomLineSeries.setData(bottomLineData)
                this.fvgSeries.push(bottomLineSeries)

                // Add FVG marker
                const fvgMarker = {
                    time: fvg.startTime as Time,
                    position: fvg.direction === "bullish" ? "belowBar" : "aboveBar" as const,
                    color: borderColor,
                    shape: "square" as const,
                    text: `FVG ${fvg.direction === "bullish" ? "📈" : "📉"} ${fvg.strength.toFixed(1)}%${fvg.isFilled ? " (Filled)" : ""}`,
                    size: 1
                }

                this.markers.push(fvgMarker)
            })

            //console.log(`✅ Drew ${fvgs.length} Fair Value Gaps`)

        } catch (error) {
            console.error("❌ Error drawing Fair Value Gaps:", error)
        }
    }

    // Draw complete advanced pattern signal
    drawAdvancedPattern(signal: AdvancedPatternSignal): void {
        if (!this.chart) return

        try {
            // Draw the main pattern
            if (signal.lows.length >= 3) {
                this.drawTripleLowPattern(signal)
            }

            // Draw associated Fair Value Gaps
            if (signal.fairValueGaps.length > 0) {
                this.drawFairValueGaps(signal.fairValueGaps)
            }

            // Add entry and target markers if available
            if (signal.entryPrice && signal.targetPrice) {
                const entryMarker = {
                    time: signal.time as Time,
                    position: signal.trendDirection === "up" ? "belowBar" : "aboveBar" as const,
                    color: "#FFD700",
                    shape: "diamond" as const,
                    text: `ENTRY: $${signal.entryPrice.toFixed(2)}`,
                    size: 1
                }

                const targetMarker = {
                    time: signal.time as Time,
                    position: signal.trendDirection === "up" ? "aboveBar" : "belowBar" as const,
                    color: "#00FFFF",
                    shape: "arrowUp" as const,
                    text: `TARGET: $${signal.targetPrice.toFixed(2)}`,
                    size: 1
                }

                this.markers.push(entryMarker, targetMarker)
            }

            //console.log(`✅ Drew complete advanced pattern: ${signal.type}`)

        } catch (error) {
            console.error("❌ Error drawing advanced pattern:", error)
        }
    }

    // Get all markers for chart display
    getMarkers(): any[] {
        return this.markers
    }

    // Clear all pattern drawings
    clearPatterns(): void {
        // Clear pattern series
        if (this.patternSeries) {
            this.patternSeries.forEach((series) => {
                try {
                    this.chart?.removeSeries(series)
                } catch (error) {
                    console.warn("Could not remove pattern series:", error)
                }
            })
            this.patternSeries = []
        }

        // Clear FVG series
        if (this.fvgSeries) {
            this.fvgSeries.forEach((series) => {
                try {
                    this.chart?.removeSeries(series)
                } catch (error) {
                    console.warn("Could not remove FVG series:", error)
                }
            })
            this.fvgSeries = []
        }

        // Clear markers
        this.markers = []

        //console.log("🧹 Cleared all advanced patterns")
    }

    // Get pattern count
    getPatternCount(): number {
        return this.patternSeries.length
    }

    // Get FVG count
    getFVGCount(): number {
        return this.fvgSeries.length
    }

    // Check if drawer is ready
    isReady(): boolean {
        return this.chart !== null
    }
}

export default AdvancedPatternDrawer
