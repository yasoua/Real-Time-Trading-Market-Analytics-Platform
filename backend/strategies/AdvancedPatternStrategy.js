class AdvancedPatternStrategy {
    constructor(settings = {}) {
        this.settings = {
            rsiPeriod: settings.rsiPeriod || 14,
            lookbackPeriod: settings.lookbackPeriod || 5,
            minImpulsePercent: settings.minImpulsePercent || 0.5,
            maxLowsDistance: settings.maxLowsDistance || 50,
            minConfidence: settings.minConfidence || 0.4,
            fvgMinGapPercent: settings.fvgMinGapPercent || 0.1,
            ...settings,
        }
    }

    // Enhanced RSI calculation with more precision
    calculateAdvancedRSI(candles, period = 14) {
        if (candles.length < period + 1) return []

        const gains = []
        const losses = []

        // Calculate price changes
        for (let i = 1; i < candles.length; i++) {
            const change = candles[i].close - candles[i - 1].close
            gains.push(change > 0 ? change : 0)
            losses.push(change < 0 ? Math.abs(change) : 0)
        }

        const rsiValues = []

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

    // Detect impulse candles (strong directional movement)
    detectImpulseCandles(candles, minImpulsePercent = 0.5) {
        const impulseIndices = []

        for (let i = 1; i < candles.length; i++) {
            const prevCandle = candles[i - 1]
            const currentCandle = candles[i]

            // Calculate body size and range
            const bodySize = Math.abs(currentCandle.close - currentCandle.open)
            const range = currentCandle.high - currentCandle.low
            const bodyPercent = range > 0 ? (bodySize / range) * 100 : 0

            // Calculate price movement percentage
            const priceMovement = prevCandle.close > 0 ? 
                (Math.abs(currentCandle.close - prevCandle.close) / prevCandle.close) * 100 : 0

            // Check for impulse conditions
            const isImpulse =
                bodyPercent > 70 && // Strong body relative to range
                priceMovement > minImpulsePercent && // Significant price movement
                currentCandle.volume > 0 // Has volume

            if (isImpulse) {
                impulseIndices.push(i)
            }
        }

        return impulseIndices
    }

    // Detect swing lows with enhanced precision
    detectSwingLows(candles, rsiValues, lookback = 5) {
        const swingLows = []
        const impulseCandles = this.detectImpulseCandles(candles)

        for (let i = lookback; i < candles.length - lookback; i++) {
            const currentLow = candles[i].low
            const rsiIndex = Math.max(0, i - 14) // Adjust for RSI calculation offset
            const currentRSI = rsiIndex < rsiValues.length ? rsiValues[rsiIndex] : 50

            // Check if this is a swing low
            let isSwingLow = true
            for (let j = i - lookback; j <= i + lookback; j++) {
                if (j !== i && j >= 0 && j < candles.length && candles[j].low <= currentLow) {
                    isSwingLow = false
                    break
                }
            }

            if (isSwingLow && currentRSI < 40) { // Only consider oversold lows
                // Calculate impulse strength after the low
                let impulseStrength = 0
                for (let j = i + 1; j <= Math.min(i + 10, candles.length - 1); j++) {
                    if (impulseCandles.includes(j)) {
                        const impulseMove = currentLow > 0 ? 
                            ((candles[j].close - currentLow) / currentLow) * 100 : 0
                        impulseStrength = Math.max(impulseStrength, impulseMove)
                    }
                }

                swingLows.push({
                    index: i,
                    time: candles[i].time,
                    price: currentLow,
                    rsi: currentRSI,
                    volume: candles[i].volume,
                    impulseStrength,
                    isConfirmed: impulseStrength > 0.3 // Confirmed if followed by impulse
                })
            }
        }

        return swingLows.sort((a, b) => a.index - b.index)
    }

    // Detect Fair Value Gaps (FVG)
    detectFairValueGaps(candles) {
        const fvgs = []

        for (let i = 2; i < candles.length; i++) {
            const candle1 = candles[i - 2] // First candle
            const candle2 = candles[i - 1] // Middle candle (gap candle)
            const candle3 = candles[i]     // Third candle

            // Bullish FVG: Gap between candle1.high and candle3.low
            if (candle1.high < candle3.low && candle2.close > candle2.open) {
                const gapSize = candle3.low - candle1.high
                const avgPrice = (candle1.high + candle3.low) / 2
                const gapPercent = avgPrice > 0 ? (gapSize / avgPrice) * 100 : 0

                if (gapPercent > this.settings.fvgMinGapPercent) {
                    fvgs.push({
                        startIndex: i - 2,
                        endIndex: i,
                        startTime: candle1.time,
                        endTime: candle3.time,
                        gapHigh: candle3.low,
                        gapLow: candle1.high,
                        direction: "bullish",
                        strength: gapPercent,
                        isFilled: false,
                        volume: candle2.volume
                    })
                }
            }

            // Bearish FVG: Gap between candle3.high and candle1.low
            if (candle3.high < candle1.low && candle2.close < candle2.open) {
                const gapSize = candle1.low - candle3.high
                const avgPrice = (candle1.low + candle3.high) / 2
                const gapPercent = avgPrice > 0 ? (gapSize / avgPrice) * 100 : 0

                if (gapPercent > this.settings.fvgMinGapPercent) {
                    fvgs.push({
                        startIndex: i - 2,
                        endIndex: i,
                        startTime: candle1.time,
                        endTime: candle3.time,
                        gapHigh: candle1.low,
                        gapLow: candle3.high,
                        direction: "bearish",
                        strength: gapPercent,
                        isFilled: false,
                        volume: candle2.volume
                    })
                }
            }
        }

        return fvgs
    }

    // Check if FVG is filled
    updateFVGStatus(fvgs, candles) {
        return fvgs.map(fvg => {
            if (fvg.isFilled) return fvg

            // Check if gap has been filled by subsequent price action
            for (let i = fvg.endIndex + 1; i < candles.length; i++) {
                const candle = candles[i]

                if (fvg.direction === "bullish") {
                    // Bullish FVG is filled when price returns to fill the gap
                    if (candle.low <= fvg.gapLow) {
                        return { ...fvg, isFilled: true }
                    }
                } else {
                    // Bearish FVG is filled when price returns to fill the gap
                    if (candle.high >= fvg.gapHigh) {
                        return { ...fvg, isFilled: true }
                    }
                }
            }

            return fvg
        })
    }

    // Calculate pattern confidence based on multiple factors
    calculatePatternConfidence(low1, low2, low3, fvgs, direction) {
        let confidence = 0.5 // Base confidence

        // RSI divergence strength
        const rsiDivergence = direction === "bullish" ? low3.rsi - low2.rsi : low2.rsi - low3.rsi
        confidence += Math.min(0.2, Math.abs(rsiDivergence) / 20)

        // Impulse strength after lows
        const avgImpulse = (low1.impulseStrength + low2.impulseStrength + low3.impulseStrength) / 3
        confidence += Math.min(0.15, avgImpulse / 2)

        // Volume confirmation
        const volumeIncrease = low3.volume > (low1.volume + low2.volume) / 2
        if (volumeIncrease) confidence += 0.1

        // Fair Value Gap confirmation
        if (fvgs.length > 0) {
            const avgFVGStrength = fvgs.reduce((sum, fvg) => sum + fvg.strength, 0) / fvgs.length
            confidence += Math.min(0.15, avgFVGStrength / 0.5)
        }

        // Pattern timing (closer lows = higher confidence)
        const timeSpan = low3.index - low1.index
        if (timeSpan < 30) confidence += 0.1
        else if (timeSpan > 50) confidence -= 0.1

        return Math.max(0.3, Math.min(0.95, confidence))
    }

    generateSignals(candles, rsi, atr) {
        if (!candles || candles.length < 100) {
            //console.log("❌ Not enough candles for advanced pattern analysis")
            return []
        }

        //console.log(`🔬 Processing advanced pattern signals for ${candles.length} candles`)

        const signals = []

        try {
            // Calculate RSI with enhanced precision
            const rsiValues = this.calculateAdvancedRSI(candles, this.settings.rsiPeriod)

            // Detect swing lows
            const swingLows = this.detectSwingLows(candles, rsiValues, this.settings.lookbackPeriod)

            // Detect Fair Value Gaps
            let fairValueGaps = this.detectFairValueGaps(candles)
            fairValueGaps = this.updateFVGStatus(fairValueGaps, candles)

            // Detect impulse candles
            const impulseCandles = this.detectImpulseCandles(candles, this.settings.minImpulsePercent)

            //console.log(`📊 Found ${swingLows.length} swing lows, ${fairValueGaps.length} FVGs`)

            // Look for triple low patterns
            for (let i = 2; i < swingLows.length; i++) {
                const low1 = swingLows[i - 2]
                const low2 = swingLows[i - 1]
                const low3 = swingLows[i]

                // Check if lows are within reasonable distance
                if (low3.index - low1.index > this.settings.maxLowsDistance) continue

                // Ensure all lows are confirmed with impulses
                if (!low1.isConfirmed || !low2.isConfirmed) continue

                // SCENARIO 1: Bearish Pattern (Third low breaks previous lows, RSI also breaks lower)
                if (low3.price < low2.price && low2.price < low1.price && // Descending price lows
                    low3.rsi < low2.rsi && low2.rsi < low1.rsi) { // Descending RSI lows

                    //console.log("🔻 BEARISH TRIPLE LOW PATTERN DETECTED")

                    // Find relevant FVGs near the pattern
                    const relevantFVGs = fairValueGaps.filter(fvg =>
                        fvg.startIndex >= low1.index - 10 &&
                        fvg.endIndex <= low3.index + 10 &&
                        fvg.direction === "bearish"
                    )

                    const signal = {
                        type: "triple_low_bearish",
                        time: low3.time,
                        stage: "third_low_confirmation",
                        lows: [low1, low2, low3],
                        rsiPattern: {
                            firstLow: low1.rsi,
                            secondLow: low2.rsi,
                            thirdLow: low3.rsi,
                            divergenceType: "bearish"
                        },
                        fairValueGaps: relevantFVGs,
                        entryPrice: low3.price + (low3.price * 0.002),
                        stopLoss: low3.price + (low3.price * 0.008),
                        targetPrice: low3.price - (low3.price * 0.015),
                        confidence: this.calculatePatternConfidence(low1, low2, low3, relevantFVGs, "bearish"),
                        trendDirection: "down",
                        impulseCandles: impulseCandles.filter(idx => idx >= low1.index && idx <= low3.index + 10)
                    }

                    signals.push(signal)
                }

                // SCENARIO 2: Bullish Pattern (Third low doesn't break second low, RSI shows divergence)
                else if (low3.price > low2.price && // Third low higher than second
                    low2.price <= low1.price && // Second low equal or lower than first
                    low3.rsi > low2.rsi) { // RSI showing bullish divergence

                    //console.log("🔺 BULLISH TRIPLE LOW PATTERN DETECTED")

                    // Find relevant FVGs near the pattern
                    const relevantFVGs = fairValueGaps.filter(fvg =>
                        fvg.startIndex >= low1.index - 10 &&
                        fvg.endIndex <= low3.index + 10 &&
                        fvg.direction === "bullish"
                    )

                    const signal = {
                        type: "triple_low_bullish",
                        time: low3.time,
                        stage: "third_low_confirmation",
                        lows: [low1, low2, low3],
                        rsiPattern: {
                            firstLow: low1.rsi,
                            secondLow: low2.rsi,
                            thirdLow: low3.rsi,
                            divergenceType: "bullish"
                        },
                        fairValueGaps: relevantFVGs,
                        entryPrice: low3.price - (low3.price * 0.002),
                        stopLoss: low3.price - (low3.price * 0.008),
                        targetPrice: low3.price + (low3.price * 0.015),
                        confidence: this.calculatePatternConfidence(low1, low2, low3, relevantFVGs, "bullish"),
                        trendDirection: "up",
                        impulseCandles: impulseCandles.filter(idx => idx >= low1.index && idx <= low3.index + 10)
                    }

                    signals.push(signal)
                }
            }

            // Detect standalone FVG signals
            const recentFVGs = fairValueGaps.filter(fvg =>
                fvg.endIndex >= candles.length - 20 && // Recent FVGs
                !fvg.isFilled && // Not yet filled
                fvg.strength > 0.2 // Significant gap
            )

            recentFVGs.forEach(fvg => {
                const signal = {
                    type: "fvg_confirmation",
                    time: fvg.endTime,
                    stage: "trend_entry",
                    lows: [],
                    rsiPattern: {
                        firstLow: 0,
                        secondLow: 0,
                        divergenceType: "none"
                    },
                    fairValueGaps: [fvg],
                    entryPrice: fvg.direction === "bullish" ? fvg.gapLow : fvg.gapHigh,
                    stopLoss: fvg.direction === "bullish" ?
                        fvg.gapLow - (fvg.gapLow * 0.005) :
                        fvg.gapHigh + (fvg.gapHigh * 0.005),
                    targetPrice: fvg.direction === "bullish" ?
                        fvg.gapHigh + (fvg.gapHigh * 0.01) :
                        fvg.gapLow - (fvg.gapLow * 0.01),
                    confidence: Math.min(0.8, fvg.strength / 0.5),
                    trendDirection: fvg.direction === "bullish" ? "up" : "down",
                    impulseCandles: []
                }

                signals.push(signal)
            })

            //console.log(`✅ Generated ${signals.length} advanced pattern signals`)
        } catch (error) {
            console.error("❌ Error generating advanced pattern signals:", error)
        }

        return signals
    }

    updateSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings }
        //console.log("🔬 Advanced pattern strategy settings updated:", this.settings)
    }
}

export default AdvancedPatternStrategy
