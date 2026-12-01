"use client"

import type { CandleData } from "../types/chart.types.ts"

export interface RSISwingPoint {
    index: number
    time: number
    price: number
    rsi: number
    type: "high" | "low"
    isConfirmed: boolean
}

export interface EqualSwingSignal {
    id: string
    time: number
    type: "equal_highs" | "equal_lows"
    swing1: RSISwingPoint
    swing2: RSISwingPoint
    tolerance: number
    strength: number
    rsiDivergence: number
    priceLevel: number
    isValid: boolean
}

// Enhanced RSI calculation
function calculateRSI(candles: CandleData[], period = 14): number[] {
    if (candles.length < period + 1) return []

    const gains: number[] = []
    const losses: number[] = []

    // Calculate price changes
    for (let i = 1; i < candles.length; i++) {
        const change = candles[i].close - candles[i - 1].close
        gains.push(change > 0 ? change : 0)
        losses.push(change < 0 ? Math.abs(change) : 0)
    }

    const rsiValues: number[] = []

    // Calculate initial average gain and loss
    let avgGain = gains.slice(0, period).reduce((sum, gain) => sum + gain, 0) / period
    let avgLoss = losses.slice(0, period).reduce((sum, loss) => sum + loss, 0) / period

    // Calculate first RSI value
    const rs1 = avgGain / (avgLoss || 0.0001)
    rsiValues.push(100 - 100 / (1 + rs1))

    // Calculate subsequent RSI values using smoothed averages
    for (let i = period; i < gains.length; i++) {
        avgGain = (avgGain * (period - 1) + gains[i]) / period
        avgLoss = (avgLoss * (period - 1) + losses[i]) / period

        const rs = avgGain / (avgLoss || 0.0001)
        rsiValues.push(100 - 100 / (1 + rs))
    }

    return rsiValues
}

// Detect RSI swing highs and lows
function detectRSISwings(candles: CandleData[], rsiValues: number[], lookback = 5): RSISwingPoint[] {
    const swings: RSISwingPoint[] = []

    if (candles.length < lookback * 2 + 1 || rsiValues.length < lookback * 2 + 1) {
        return swings
    }

    // Detect swing highs
    for (let i = lookback; i < candles.length - lookback; i++) {
        const rsiIndex = i - 14 // Adjust for RSI calculation offset
        if (rsiIndex < 0 || rsiIndex >= rsiValues.length) continue

        const currentPrice = candles[i].high
        const currentRSI = rsiValues[rsiIndex]

        // Check if this is a swing high
        let isSwingHigh = true
        for (let j = i - lookback; j <= i + lookback; j++) {
            if (j !== i && candles[j].high >= currentPrice) {
                isSwingHigh = false
                break
            }
        }

        if (isSwingHigh && currentRSI > 50) {
            // Only consider significant highs
            swings.push({
                index: i,
                time: Number(candles[i].time),
                price: currentPrice,
                rsi: currentRSI,
                type: "high",
                isConfirmed: true,
            })
        }
    }

    // Detect swing lows
    for (let i = lookback; i < candles.length - lookback; i++) {
        const rsiIndex = i - 14 // Adjust for RSI calculation offset
        if (rsiIndex < 0 || rsiIndex >= rsiValues.length) continue

        const currentPrice = candles[i].low
        const currentRSI = rsiValues[rsiIndex]

        // Check if this is a swing low
        let isSwingLow = true
        for (let j = i - lookback; j <= i + lookback; j++) {
            if (j !== i && candles[j].low <= currentPrice) {
                isSwingLow = false
                break
            }
        }

        if (isSwingLow && currentRSI < 50) {
            // Only consider significant lows
            swings.push({
                index: i,
                time: Number(candles[i].time),
                price: currentPrice,
                rsi: currentRSI,
                type: "low",
                isConfirmed: true,
            })
        }
    }

    return swings.sort((a, b) => a.index - b.index)
}

// IMPROVED: Detect equal swing highs and lows with better deduplication
function detectEqualSwings(
    swings: RSISwingPoint[],
    tolerance = 0.002, // 0.2% tolerance for "equal" levels
): EqualSwingSignal[] {
    const signals: EqualSwingSignal[] = []
    const processedPairs = new Set<string>() // Track processed swing pairs

    // Group swings by type
    const highs = swings.filter((s) => s.type === "high")
    const lows = swings.filter((s) => s.type === "low")

    // Check for equal highs - only take the most recent pair for each price level
    for (let i = 0; i < highs.length - 1; i++) {
        for (let j = i + 1; j < highs.length; j++) {
            const swing1 = highs[i]
            const swing2 = highs[j]

            // Create unique pair identifier
            const pairId = `high_${Math.min(swing1.time, swing2.time)}_${Math.max(swing1.time, swing2.time)}`

            // Skip if we've already processed this pair
            if (processedPairs.has(pairId)) continue

            // Ensure minimum time separation (at least 5 candles apart)
            if (Math.abs(swing2.index - swing1.index) < 5) continue

            // Calculate price difference as percentage
            const priceDiff = Math.abs(swing1.price - swing2.price) / swing1.price

            if (priceDiff <= tolerance) {
                // Mark this pair as processed
                processedPairs.add(pairId)

                // Calculate RSI divergence
                const rsiDivergence = swing2.rsi - swing1.rsi

                // Calculate strength based on RSI levels and time separation
                const avgRSI = (swing1.rsi + swing2.rsi) / 2
                const timeSeparation = Math.abs(swing2.index - swing1.index)
                const strength = Math.min(1, (avgRSI / 100) * (timeSeparation / 50))

                const signal: EqualSwingSignal = {
                    id: `equal_highs_${swing1.time}_${swing2.time}`,
                    time: swing2.time,
                    type: "equal_highs",
                    swing1,
                    swing2,
                    tolerance: priceDiff,
                    strength,
                    rsiDivergence,
                    priceLevel: (swing1.price + swing2.price) / 2,
                    isValid: true,
                }

                signals.push(signal)

                // Only take the first valid equal high pair for this swing1
                break
            }
        }
    }

    // Check for equal lows - only take the most recent pair for each price level
    for (let i = 0; i < lows.length - 1; i++) {
        for (let j = i + 1; j < lows.length; j++) {
            const swing1 = lows[i]
            const swing2 = lows[j]

            // Create unique pair identifier
            const pairId = `low_${Math.min(swing1.time, swing2.time)}_${Math.max(swing1.time, swing2.time)}`

            // Skip if we've already processed this pair
            if (processedPairs.has(pairId)) continue

            // Ensure minimum time separation (at least 5 candles apart)
            if (Math.abs(swing2.index - swing1.index) < 5) continue

            // Calculate price difference as percentage
            const priceDiff = Math.abs(swing1.price - swing2.price) / swing1.price

            if (priceDiff <= tolerance) {
                // Mark this pair as processed
                processedPairs.add(pairId)

                // Calculate RSI divergence
                const rsiDivergence = swing2.rsi - swing1.rsi

                // Calculate strength based on RSI levels and time separation
                const avgRSI = (100 - swing1.rsi + 100 - swing2.rsi) / 2 // Invert for lows
                const timeSeparation = Math.abs(swing2.index - swing1.index)
                const strength = Math.min(1, (avgRSI / 100) * (timeSeparation / 50))

                const signal: EqualSwingSignal = {
                    id: `equal_lows_${swing1.time}_${swing2.time}`,
                    time: swing2.time,
                    type: "equal_lows",
                    swing1,
                    swing2,
                    tolerance: priceDiff,
                    strength,
                    rsiDivergence,
                    priceLevel: (swing1.price + swing2.price) / 2,
                    isValid: true,
                }

                signals.push(signal)

                // Only take the first valid equal low pair for this swing1
                break
            }
        }
    }

    return signals
}

// Main function to detect RSI equal swing signals
export function detectRSIEqualSwings(
    candles: CandleData[],
    config: {
        rsiPeriod?: number
        swingLookback?: number
        tolerance?: number
        minTimeSeparation?: number
    } = {},
): {
    swings: RSISwingPoint[]
    signals: EqualSwingSignal[]
} {
    const { rsiPeriod = 14, swingLookback = 5, tolerance = 0.002, minTimeSeparation = 10 } = config

    console.log(`[detectRSIEqualSwings] Processing ${candles.length} candles`)

    if (!candles || candles.length < 50) {
        console.log("[detectRSIEqualSwings] Insufficient data")
        return { swings: [], signals: [] }
    }

    try {
        // Calculate RSI
        const rsiValues = calculateRSI(candles, rsiPeriod)

        if (rsiValues.length === 0) {
            console.log("[detectRSIEqualSwings] No RSI data available")
            return { swings: [], signals: [] }
        }

        // Detect swing points
        const swings = detectRSISwings(candles, rsiValues, swingLookback)

        console.log(`[detectRSIEqualSwings] Found ${swings.length} swing points`)

        // Detect equal swings with improved deduplication
        const signals = detectEqualSwings(swings, tolerance)

        // Filter signals by minimum time separation and remove duplicates
        const filteredSignals = signals.filter((signal, index, array) => {
            const timeSeparation = Math.abs(signal.swing2.index - signal.swing1.index)

            // Check minimum time separation
            if (timeSeparation < minTimeSeparation) return false

            // Check for duplicate signals (same swing points)
            const isDuplicate = array.some((otherSignal, otherIndex) => {
                if (index >= otherIndex) return false // Only check previous signals

                return (
                    (otherSignal.swing1.time === signal.swing1.time && otherSignal.swing2.time === signal.swing2.time) ||
                    (otherSignal.swing1.time === signal.swing2.time && otherSignal.swing2.time === signal.swing1.time)
                )
            })

            return !isDuplicate
        })

        console.log(`[detectRSIEqualSwings] Generated ${filteredSignals.length} unique equal swing signals`)

        return {
            swings,
            signals: filteredSignals,
        }
    } catch (error) {
        console.error("[detectRSIEqualSwings] Error:", error)
        return { swings: [], signals: [] }
    }
}

// Update existing signals with new data (for live updates)
export function updateRSIEqualSwings(
    existingSignals: EqualSwingSignal[],
    newCandles: CandleData[],
): EqualSwingSignal[] {
    // For RSI equal swings, we don't need to update existing signals
    // as they represent historical patterns that don't change
    // Just return the existing signals
    return existingSignals.filter((signal) => signal.isValid)
}

// Utility function to get signal description
export function getSignalDescription(signal: EqualSwingSignal): string {
    const divergenceText = signal.rsiDivergence > 0 ? "Bullish RSI Divergence" : "Bearish RSI Divergence"
    const typeText = signal.type === "equal_highs" ? "Equal Highs" : "Equal Lows"

    return `${typeText} - ${divergenceText} (${(signal.tolerance * 100).toFixed(2)}% tolerance)`
}
