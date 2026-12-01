"use client"

import type { CandleData } from "../types/chart.types.ts";

// Enhanced interfaces for predictive signals
export interface PredictiveThreeWaveSignal {
    time: number
    type: "bullish_setup" | "bearish_setup" | "bullish_reversal" | "bearish_reversal"
    stage: "early_setup" | "strong_setup" | "confirmed_pattern"
    pivots: number[]
    prices: number[]
    rsis: number[]
    strength: number
    confidence: number // 0-1 probability of completion
    targetPrice?: number
    stopLoss?: number
    timeToCompletion?: number // estimated candles until completion
    momentum: {
        rsiMomentum: number
        priceMomentum: number
        volumeConfirmation: boolean
    }
}

export interface TrendContext {
    direction: "up" | "down" | "sideways"
    strength: number
    duration: number
    recentSwings: Array<{
        index: number
        type: "high" | "low"
        price: number
        rsi: number
    }>
}

// Enhanced RSI calculation with momentum analysis
function calculateRSIWithMomentum(
    candles: CandleData[],
    period = 14,
): Array<{
    value: number
    momentum: number
    acceleration: number
}> {
    if (candles.length < period + 2) return []

    const gains: number[] = []
    const losses: number[] = []

    // Calculate initial gains and losses
    for (let i = 1; i < candles.length; i++) {
        const change = candles[i].close - candles[i - 1].close
        gains.push(change > 0 ? change : 0)
        losses.push(change < 0 ? Math.abs(change) : 0)
    }

    const rsiData: Array<{ value: number; momentum: number; acceleration: number }> = []

    for (let i = period - 1; i < gains.length; i++) {
        const avgGain = gains.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period
        const avgLoss = losses.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period

        const rs = avgGain / (avgLoss || 0.0001)
        const rsi = 100 - 100 / (1 + rs)

        // Calculate RSI momentum (rate of change)
        let momentum = 0
        let acceleration = 0

        if (rsiData.length > 0) {
            momentum = rsi - rsiData[rsiData.length - 1].value
        }

        if (rsiData.length > 1) {
            const prevMomentum = rsiData[rsiData.length - 1].momentum
            acceleration = momentum - prevMomentum
        }

        rsiData.push({ value: rsi, momentum, acceleration })
    }

    return rsiData
}

// Enhanced swing detection with quality scoring
function detectQualitySwings(
    candles: CandleData[],
    rsiData: Array<{ value: number; momentum: number; acceleration: number }>,
    lookback = 5,
): TrendContext {
    if (candles.length < lookback * 3) {
        return {
            direction: "sideways",
            strength: 0,
            duration: 0,
            recentSwings: [],
        }
    }

    const swings: Array<{
        index: number
        type: "high" | "low"
        price: number
        rsi: number
        quality: number
    }> = []

    // Detect swing highs
    for (let i = lookback; i < candles.length - lookback; i++) {
        const isSwingHigh =
            candles.slice(i - lookback, i).every((c) => c.high <= candles[i].high) &&
            candles.slice(i + 1, i + lookback + 1).every((c) => c.high <= candles[i].high)

        if (isSwingHigh && i < rsiData.length) {
            // Quality score based on volume, RSI extremes, and price action
            const volumeScore =
                candles[i].volume > candles.slice(Math.max(0, i - 10), i).reduce((sum, c) => sum + c.volume, 0) / 10 ? 0.3 : 0
            const rsiScore = rsiData[i].value > 70 ? 0.4 : rsiData[i].value > 60 ? 0.2 : 0
            const priceScore = (candles[i].high - candles[i].low) / candles[i].close > 0.02 ? 0.3 : 0.1

            swings.push({
                index: i,
                type: "high",
                price: candles[i].high,
                rsi: rsiData[i].value,
                quality: volumeScore + rsiScore + priceScore,
            })
        }
    }

    // Detect swing lows
    for (let i = lookback; i < candles.length - lookback; i++) {
        const isSwingLow =
            candles.slice(i - lookback, i).every((c) => c.low >= candles[i].low) &&
            candles.slice(i + 1, i + lookback + 1).every((c) => c.low >= candles[i].low)

        if (isSwingLow && i < rsiData.length) {
            const volumeScore =
                candles[i].volume > candles.slice(Math.max(0, i - 10), i).reduce((sum, c) => sum + c.volume, 0) / 10 ? 0.3 : 0
            const rsiScore = rsiData[i].value < 30 ? 0.4 : rsiData[i].value < 40 ? 0.2 : 0
            const priceScore = (candles[i].high - candles[i].low) / candles[i].close > 0.02 ? 0.3 : 0.1

            swings.push({
                index: i,
                type: "low",
                price: candles[i].low,
                rsi: rsiData[i].value,
                quality: volumeScore + rsiScore + priceScore,
            })
        }
    }

    // Sort by index and filter for quality
    const qualitySwings = swings
        .filter((s) => s.quality > 0.3)
        .sort((a, b) => a.index - b.index)
        .slice(-10) // Keep last 10 quality swings

    // Determine trend context
    let direction: "up" | "down" | "sideways" = "sideways"
    let strength = 0

    if (qualitySwings.length >= 4) {
        const recentHighs = qualitySwings.filter((s) => s.type === "high").slice(-2)
        const recentLows = qualitySwings.filter((s) => s.type === "low").slice(-2)

        if (recentHighs.length >= 2 && recentLows.length >= 2) {
            const higherHighs = recentHighs[1].price > recentHighs[0].price
            const higherLows = recentLows[1].price > recentLows[0].price
            const lowerHighs = recentHighs[1].price < recentHighs[0].price
            const lowerLows = recentLows[1].price < recentLows[0].price

            if (higherHighs && higherLows) {
                direction = "up"
                strength = Math.min(1, ((recentHighs[1].price - recentHighs[0].price) / recentHighs[0].price) * 100)
            } else if (lowerHighs && lowerLows) {
                direction = "down"
                strength = Math.min(1, ((recentLows[0].price - recentLows[1].price) / recentLows[1].price) * 100)
            }
        }
    }

    return {
        direction,
        strength,
        duration: qualitySwings.length > 0 ? candles.length - qualitySwings[0].index : 0,
        recentSwings: qualitySwings.map((s) => ({
            index: s.index,
            type: s.type,
            price: s.price,
            rsi: s.rsi,
        })),
    }
}

// PREDICTIVE: Two-wave pattern detection with completion probability
function detectTwoWaveSetup(
    candles: CandleData[],
    rsiData: Array<{ value: number; momentum: number; acceleration: number }>,
    trendContext: TrendContext,
): PredictiveThreeWaveSignal | null {
    // console.log(
    //     `[detectTwoWaveSetup] Analyzing trend: ${trendContext.direction}, swings: ${trendContext.recentSwings.length}`,
    // )

    if (trendContext.recentSwings.length < 2) {
        return null
    }

    const currentIndex = candles.length - 1
    const currentCandle = candles[currentIndex]
    const currentRSI = rsiData[rsiData.length - 1]

    // Look for alternating pattern in recent swings
    const recentSwings = trendContext.recentSwings.slice(-3)

    if (recentSwings.length < 2) return null

    // Check for alternating high-low or low-high pattern
    const isAlternating =
        recentSwings.length >= 2 &&
        recentSwings[recentSwings.length - 1].type !== recentSwings[recentSwings.length - 2].type

    if (!isAlternating) return null

    const [pivot1, pivot2] = recentSwings.slice(-2)

    // console.log(
    //     `[detectTwoWaveSetup] Found alternating pattern: ${pivot1.type}@${pivot1.price.toFixed(2)} -> ${pivot2.type}@${pivot2.price.toFixed(2)}`,
    // )

    // PREDICTIVE LOGIC: Detect potential third wave completion
    let setupType: "bullish_setup" | "bearish_setup" | null = null
    let confidence = 0
    let targetPrice = 0
    let stopLoss = 0

    // BEARISH SETUP: Looking for potential bearish divergence
    if (trendContext.direction === "up" && pivot1.type === "high" && pivot2.type === "low") {
        // We have High -> Low, looking for potential higher high with lower RSI

        // Check if current price is approaching or exceeding the first high
        const priceNearHigh = currentCandle.close >= pivot1.price * 0.95 // Within 5% of previous high
        const rsiWeakening = currentRSI.value < pivot1.rsi - 5 // RSI at least 5 points lower
        const rsiMomentumNegative = currentRSI.momentum < -1 // RSI losing momentum

        if (priceNearHigh) {
            confidence += 0.3

            if (rsiWeakening) {
                confidence += 0.4
                setupType = "bearish_setup"
            }

            if (rsiMomentumNegative) confidence += 0.2
            if (currentRSI.value > 65) confidence += 0.1 // Overbought condition

            targetPrice = pivot2.price // Target the previous low
            stopLoss = pivot1.price * 1.02 // Stop above previous high
        }
    }

    // BULLISH SETUP: Looking for potential bullish divergence
    else if (trendContext.direction === "down" && pivot1.type === "low" && pivot2.type === "high") {
        // We have Low -> High, looking for potential lower low with higher RSI

        const priceNearLow = currentCandle.close <= pivot1.price * 1.05 // Within 5% of previous low
        const rsiStrengthening = currentRSI.value > pivot1.rsi + 5 // RSI at least 5 points higher
        const rsiMomentumPositive = currentRSI.momentum > 1 // RSI gaining momentum

        if (priceNearLow) {
            confidence += 0.3

            if (rsiStrengthening) {
                confidence += 0.4
                setupType = "bullish_setup"
            }

            if (rsiMomentumPositive) confidence += 0.2
            if (currentRSI.value < 35) confidence += 0.1 // Oversold condition

            targetPrice = pivot2.price // Target the previous high
            stopLoss = pivot1.price * 0.98 // Stop below previous low
        }
    }

    if (!setupType || confidence < 0.4) {
        return null
    }

    // Calculate additional metrics
    const volumeConfirmation = currentCandle.volume > candles.slice(-10).reduce((sum, c) => sum + c.volume, 0) / 10

    const priceMomentum =
        candles.length >= 5 ? (currentCandle.close - candles[currentIndex - 4].close) / candles[currentIndex - 4].close : 0

    // Estimate time to completion (based on historical pattern duration)
    const avgSwingDuration =
        trendContext.recentSwings.length >= 2
            ? trendContext.recentSwings[trendContext.recentSwings.length - 1].index -
            trendContext.recentSwings[trendContext.recentSwings.length - 2].index
            : 10

    const timeToCompletion = Math.max(3, Math.min(20, avgSwingDuration))

    //console.log(`[detectTwoWaveSetup] Generated ${setupType} setup with confidence: ${confidence.toFixed(2)}`)

    return {
        time: Number(currentCandle.time),
        type: setupType,
        stage: confidence > 0.7 ? "strong_setup" : "early_setup",
        pivots: [pivot1.index, pivot2.index, currentIndex],
        prices: [pivot1.price, pivot2.price, currentCandle.close],
        rsis: [pivot1.rsi, pivot2.rsi, currentRSI.value],
        strength: confidence,
        confidence,
        targetPrice,
        stopLoss,
        timeToCompletion,
        momentum: {
            rsiMomentum: currentRSI.momentum,
            priceMomentum,
            volumeConfirmation,
        },
    }
}

// Enhanced three-wave detection for confirmation
function detectThreeWaveCompletion(
    candles: CandleData[],
    rsiData: Array<{ value: number; momentum: number; acceleration: number }>,
    trendContext: TrendContext,
): PredictiveThreeWaveSignal | null {
    if (trendContext.recentSwings.length < 3) return null

    const recentSwings = trendContext.recentSwings.slice(-3)
    const [p1, p2, p3] = recentSwings

    // Ensure alternating pattern
    if (p1.type === p2.type || p2.type === p3.type) return null

    let divergenceType: "bullish_reversal" | "bearish_reversal" | null = null
    let strength = 0

    // Bearish divergence: High -> Low -> Higher High with Lower RSI High
    if (p1.type === "high" && p2.type === "low" && p3.type === "high") {
        const priceHigherHigh = p3.price >= p1.price
        const rsiLowerHigh = p3.rsi <= p1.rsi - 3 // At least 3 point RSI divergence

        if (priceHigherHigh && rsiLowerHigh) {
            divergenceType = "bearish_reversal"
            strength = Math.min(1, (p1.rsi - p3.rsi) / 20 + (p3.price - p1.price) / p1.price)
        }
    }

    // Bullish divergence: Low -> High -> Lower Low with Higher RSI Low
    else if (p1.type === "low" && p2.type === "high" && p3.type === "low") {
        const priceLowerLow = p3.price <= p1.price
        const rsiHigherLow = p3.rsi >= p1.rsi + 3 // At least 3 point RSI divergence

        if (priceLowerLow && rsiHigherLow) {
            divergenceType = "bullish_reversal"
            strength = Math.min(1, (p3.rsi - p1.rsi) / 20 + (p1.price - p3.price) / p1.price)
        }
    }

    if (!divergenceType || strength < 0.3) return null

    const currentCandle = candles[candles.length - 1]
    const currentRSI = rsiData[rsiData.length - 1]

    return {
        time: Number(currentCandle.time),
        type: divergenceType,
        stage: "confirmed_pattern",
        pivots: [p1.index, p2.index, p3.index],
        prices: [p1.price, p2.price, p3.price],
        rsis: [p1.rsi, p2.rsi, p3.rsi],
        strength,
        confidence: Math.min(0.95, strength + 0.2),
        targetPrice: divergenceType === "bullish_reversal" ? p2.price : p2.price,
        stopLoss: divergenceType === "bullish_reversal" ? p3.price * 0.98 : p3.price * 1.02,
        timeToCompletion: 0,
        momentum: {
            rsiMomentum: currentRSI.momentum,
            priceMomentum: (currentCandle.close - candles[candles.length - 5].close) / candles[candles.length - 5].close,
            volumeConfirmation: currentCandle.volume > candles.slice(-10).reduce((sum, c) => sum + c.volume, 0) / 10,
        },
    }
}

// Main predictive signal generator
export function generatePredictiveSignals(
    candles: CandleData[],
    config: {
        rsiPeriod?: number
        lookbackPeriod?: number
        minConfidence?: number
    } = {},
): PredictiveThreeWaveSignal[] {
    const { rsiPeriod = 14, lookbackPeriod = 5, minConfidence = 0.4 } = config

    //console.log(`[generatePredictiveSignals] Processing ${candles.length} candles`)

    if (!candles || candles.length < 50) {
        //console.log("[generatePredictiveSignals] Insufficient data")
        return []
    }

    try {
        // Calculate enhanced RSI with momentum
        const rsiData = calculateRSIWithMomentum(candles, rsiPeriod)

        if (rsiData.length === 0) {
            //console.log("[generatePredictiveSignals] No RSI data available")
            return []
        }

        // Analyze trend context and quality swings
        const trendContext = detectQualitySwings(candles, rsiData, lookbackPeriod)

        // console.log(
        //   `[generatePredictiveSignals] Trend context: ${trendContext.direction}, strength: ${trendContext.strength.toFixed(2)}`,
        // )

        const signals: PredictiveThreeWaveSignal[] = []

        // 1. Look for two-wave setups (PREDICTIVE)
        const twoWaveSetup = detectTwoWaveSetup(candles, rsiData, trendContext)
        if (twoWaveSetup && twoWaveSetup.confidence >= minConfidence) {
            signals.push(twoWaveSetup)
            //   console.log(
            //     `[generatePredictiveSignals] Found two-wave setup: ${twoWaveSetup.type} (confidence: ${twoWaveSetup.confidence.toFixed(2)})`,
            //   )
        }

        // 2. Look for completed three-wave patterns (CONFIRMATION)
        const threeWaveCompletion = detectThreeWaveCompletion(candles, rsiData, trendContext)
        if (threeWaveCompletion && threeWaveCompletion.confidence >= minConfidence) {
            signals.push(threeWaveCompletion)
            //.log(`[generatePredictiveSignals] Found three-wave completion: ${threeWaveCompletion.type}`)
        }

        //console.log(`[generatePredictiveSignals] Generated ${signals.length} total signals`)
        return signals
    } catch (error) {
        //console.error("[generatePredictiveSignals] Error:", error)
        return []
    }
}

// Utility function to update existing signals with new data
export function updateSignalProgress(
    existingSignals: PredictiveThreeWaveSignal[],
    newCandles: CandleData[],
): PredictiveThreeWaveSignal[] {
    return existingSignals
        .map((signal) => {
            if (signal.stage === "confirmed_pattern") return signal

            // Update setup signals with current progress
            const latestCandle = newCandles[newCandles.length - 1]
            const timeSinceSignal = Number(latestCandle.time) - signal.time

            // Check if setup is progressing toward target
            let progressScore = 0
            if (signal.targetPrice) {
                const priceProgress =
                    signal.type === "bullish_setup"
                        ? (latestCandle.close - signal.prices[2]) / (signal.targetPrice - signal.prices[2])
                        : (signal.prices[2] - latestCandle.close) / (signal.prices[2] - signal.targetPrice)

                progressScore = Math.max(0, Math.min(1, priceProgress))
            }

            // Update confidence based on progress and time
            const timeDecay = signal.timeToCompletion
                ? Math.max(0.5, 1 - timeSinceSignal / 60 / (signal.timeToCompletion || 10))
                : 1
            const updatedConfidence = signal.confidence * timeDecay * (0.7 + 0.3 * progressScore)

            return {
                ...signal,
                confidence: updatedConfidence,
                strength: signal.strength * (0.8 + 0.2 * progressScore),
            }
        })
        .filter((signal) => signal.confidence > 0.2) // Remove signals that have decayed too much
}
