class LiquidityStrategy {
    constructor(settings = {}) {
        this.settings = {
            swingLookback: settings.swingLookback || 3,
            liquidityLookahead: settings.liquidityLookahead || 5,
            minConfidence: settings.minConfidence || 0.4,
            rsiThresholds: settings.rsiThresholds || { bullish: 30, bearish: 70 },
            atrMultiplier: settings.atrMultiplier || 1.0,
            ...settings,
        }
    }

    detectSwingHighs(candles, range = 3) {
        if (candles.length < range * 2 + 1) {
            return []
        }

        const swingHighs = []

        for (let i = range; i < candles.length - range; i++) {
            let isSwingHigh = true

            // Check left side
            for (let j = 1; j <= range; j++) {
                if (candles[i].high <= candles[i - j].high) {
                    isSwingHigh = false
                    break
                }
            }

            // Check right side
            if (isSwingHigh) {
                for (let j = 1; j <= range; j++) {
                    if (candles[i].high <= candles[i + j].high) {
                        isSwingHigh = false
                        break
                    }
                }
            }

            if (isSwingHigh) {
                swingHighs.push({
                    index: i,
                    price: candles[i].high,
                    time: candles[i].time,
                    candle: candles[i],
                })
            }
        }

        return swingHighs
    }

    detectSwingLows(candles, range = 3) {
        if (candles.length < range * 2 + 1) {
            return []
        }

        const swingLows = []

        for (let i = range; i < candles.length - range; i++) {
            let isSwingLow = true

            // Check left side
            for (let j = 1; j <= range; j++) {
                if (candles[i].low >= candles[i - j].low) {
                    isSwingLow = false
                    break
                }
            }

            // Check right side
            if (isSwingLow) {
                for (let j = 1; j <= range; j++) {
                    if (candles[i].low >= candles[i + j].low) {
                        isSwingLow = false
                        break
                    }
                }
            }

            if (isSwingLow) {
                swingLows.push({
                    index: i,
                    price: candles[i].low,
                    time: candles[i].time,
                    candle: candles[i],
                })
            }
        }

        return swingLows
    }

    detectLiquidityZones(candles, swingHighs, swingLows, lookahead = 5) {
        const zones = []

        //console.log(`🔍 Analyzing ${swingHighs.length} swing highs and ${swingLows.length} swing lows`)

        // Check swing highs for bullish breakouts
        swingHighs.forEach((swing) => {
            const startIndex = swing.index + 1
            const endIndex = Math.min(swing.index + lookahead + 1, candles.length)

            for (let i = startIndex; i < endIndex; i++) {
                const currentCandle = candles[i]

                // Check for breakout above swing high
                if (currentCandle.high > swing.price) {
                    zones.push({
                        type: "bullish_breakout",
                        direction: "bullish",
                        swingLevel: swing.price,
                        swingTime: swing.time,
                        swingIndex: swing.index,
                        breakoutCandle: currentCandle,
                        breakoutIndex: i,
                        breakoutTime: currentCandle.time,
                        strength: this.calculateBreakoutStrength(candles, swing.index, i),
                    })
                    break // Only take the first breakout
                }
            }
        })

        // Check swing lows for bearish breakouts
        swingLows.forEach((swing) => {
            const startIndex = swing.index + 1
            const endIndex = Math.min(swing.index + lookahead + 1, candles.length)

            for (let i = startIndex; i < endIndex; i++) {
                const currentCandle = candles[i]

                // Check for breakdown below swing low
                if (currentCandle.low < swing.price) {
                    zones.push({
                        type: "bearish_breakout",
                        direction: "bearish",
                        swingLevel: swing.price,
                        swingTime: swing.time,
                        swingIndex: swing.index,
                        breakoutCandle: currentCandle,
                        breakoutIndex: i,
                        breakoutTime: currentCandle.time,
                        strength: this.calculateBreakoutStrength(candles, swing.index, i),
                    })
                    break // Only take the first breakout
                }
            }
        })

        //console.log(`💧 Found ${zones.length} liquidity zones`)
        return zones
    }

    calculateBreakoutStrength(candles, swingIndex, breakoutIndex) {
        if (breakoutIndex <= swingIndex || breakoutIndex >= candles.length) return 0

        const swingCandle = candles[swingIndex]
        const breakoutCandle = candles[breakoutIndex]

        // Calculate price movement percentage
        const priceMove = Math.abs(breakoutCandle.close - swingCandle.close) / swingCandle.close

        // Calculate volume confirmation
        const avgVolume =
            candles.slice(Math.max(0, breakoutIndex - 10), breakoutIndex).reduce((sum, c) => sum + c.volume, 0) /
            Math.min(10, breakoutIndex)

        const volumeRatio = breakoutCandle.volume / (avgVolume || 1)

        // Combine factors
        const strength = Math.min(1, (priceMove * 100 + volumeRatio) / 3)
        return strength
    }

    applyConfirmationFilters(zone, candles, rsi, atr) {
        if (!zone?.breakoutCandle || !zone?.swingLevel) return false

        const breakoutIndex = zone.breakoutIndex
        if (breakoutIndex >= rsi.length || breakoutIndex >= atr.length) return false

        const rsiValue = rsi[breakoutIndex]
        const atrValue = atr[breakoutIndex]
        const candle = zone.breakoutCandle

        // RSI confirmation
        const isRSIExtreme =
            (zone.direction === "bullish" && rsiValue < this.settings.rsiThresholds.bullish) ||
            (zone.direction === "bearish" && rsiValue > this.settings.rsiThresholds.bearish)

        // ATR-based move confirmation
        const isBigMove =
            (zone.direction === "bullish" && candle.high > zone.swingLevel + atrValue * this.settings.atrMultiplier) ||
            (zone.direction === "bearish" && candle.low < zone.swingLevel - atrValue * this.settings.atrMultiplier)

        return isRSIExtreme || isBigMove // Either condition can confirm
    }

    generateSignals(candles, rsi, atr) {
        if (!candles || candles.length < 30) {
            //console.log("❌ Not enough candles for liquidity analysis")
            return []
        }

        //console.log(`🔄 Processing liquidity signals for ${candles.length} candles`)

        const signals = []

        try {
            // Detect swing points
            const swingHighs = this.detectSwingHighs(candles, this.settings.swingLookback)
            const swingLows = this.detectSwingLows(candles, this.settings.swingLookback)

            //console.log(`📊 Found ${swingHighs.length} swing highs, ${swingLows.length} swing lows`)

            // Detect liquidity zones
            const liquidityZones = this.detectLiquidityZones(candles, swingHighs, swingLows, this.settings.liquidityLookahead)

            // Generate signals from zones
            liquidityZones.forEach((zone) => {
                const isConfirmed = this.applyConfirmationFilters(zone, candles, rsi, atr)

                const signal = {
                    type: isConfirmed ? "confirmed_breakout" : "liquidity_grab",
                    direction: zone.direction,
                    time: zone.breakoutTime,
                    price: zone.breakoutCandle.close,
                    level: zone.swingLevel,
                    strength: zone.strength,
                    confidence: this.calculateConfidence(zone, candles, rsi, atr),
                    swingIndex: zone.swingIndex,
                    breakoutIndex: zone.breakoutIndex,
                    metadata: {
                        swingTime: zone.swingTime,
                        breakoutType: zone.type,
                        volumeRatio: zone.breakoutCandle.volume / (candles.slice(-10).reduce((sum, c) => sum + c.volume, 0) / 10),
                    },
                }

                signals.push(signal)
                //console.log(`💧 Generated ${signal.type} signal: ${signal.direction} at ${signal.price}`)
            })

            //console.log(`✅ Generated ${signals.length} liquidity signals`)
        } catch (error) {
            console.error("❌ Error generating liquidity signals:", error)
        }

        return signals
    }

    calculateConfidence(zone, candles, rsi, atr) {
        let confidence = 0.5

        // Base confidence on breakout strength
        confidence += zone.strength * 0.3

        // Volume confirmation
        const avgVolume = candles.slice(-10).reduce((sum, c) => sum + c.volume, 0) / 10
        if (zone.breakoutCandle.volume > avgVolume * 1.2) {
            confidence += 0.2
        }

        // RSI confirmation
        if (zone.breakoutIndex < rsi.length) {
            const rsiValue = rsi[zone.breakoutIndex]
            if ((zone.direction === "bullish" && rsiValue < 40) || (zone.direction === "bearish" && rsiValue > 60)) {
                confidence += 0.2
            }
        }

        return Math.min(0.95, confidence)
    }

    updateSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings }
        //console.log("💧 Liquidity strategy settings updated:", this.settings)
    }
}

export default LiquidityStrategy
