class ThreeWaveStrategy {
    constructor(settings = {}) {
        this.settings = {
            swingLookback: settings.swingLookback || 5,
            minDivergenceStrength: settings.minDivergenceStrength || 0.1,
            ...settings,
        }
    }

    detectSwingHighs(candles, range = 5) {
        const swings = []
        for (let i = range; i < candles.length - range; i++) {
            let isHigh = true
            for (let j = 1; j <= range; j++) {
                if (candles[i].high <= candles[i - j].high || candles[i].high <= candles[i + j].high) {
                    isHigh = false
                    break
                }
            }
            if (isHigh) {
                swings.push({ index: i, type: "high", price: candles[i].high, time: candles[i].time })
            }
        }
        return swings
    }

    detectSwingLows(candles, range = 5) {
        const swings = []
        for (let i = range; i < candles.length - range; i++) {
            let isLow = true
            for (let j = 1; j <= range; j++) {
                if (candles[i].low >= candles[i - j].low || candles[i].low >= candles[i + j].low) {
                    isLow = false
                    break
                }
            }
            if (isLow) {
                swings.push({ index: i, type: "low", price: candles[i].low, time: candles[i].time })
            }
        }
        return swings
    }

    generateSignals(candles, rsi) {
        if (!candles || candles.length < 30 || !rsi || rsi.length < 30) {
            return []
        }

        const signals = []
        const highs = this.detectSwingHighs(candles, this.settings.swingLookback)
        const lows = this.detectSwingLows(candles, this.settings.swingLookback)

        // Combine and sort all swings
        const allSwings = [...highs, ...lows].sort((a, b) => a.index - b.index)

        // Look for three-wave patterns
        for (let i = 2; i < allSwings.length; i++) {
            const [s1, s2, s3] = [allSwings[i - 2], allSwings[i - 1], allSwings[i]]

            // Check for alternating pattern (high-low-high or low-high-low)
            if (s1.type !== s2.type && s2.type !== s3.type && s1.type === s3.type) {
                // Get RSI values (adjust for RSI array offset)
                const rsi1 = rsi[Math.max(0, s1.index - 14)] || 50
                const rsi2 = rsi[Math.max(0, s2.index - 14)] || 50
                const rsi3 = rsi[Math.max(0, s3.index - 14)] || 50

                let divergenceFound = false
                let signalType = ""

                // Bullish divergence: lower lows in price, higher lows in RSI
                if (s1.type === "low" && s3.price <= s1.price && rsi3 > rsi1) {
                    divergenceFound = true
                    signalType = "bullish_reversal"
                }
                // Bearish divergence: higher highs in price, lower highs in RSI
                else if (s1.type === "high" && s3.price >= s1.price && rsi3 < rsi1) {
                    divergenceFound = true
                    signalType = "bearish_reversal"
                }

                if (divergenceFound) {
                    const strength = this.calculateDivergenceStrength(s1, s3, rsi1, rsi3)
                    if (strength >= this.settings.minDivergenceStrength) {
                        signals.push({
                            type: signalType,
                            time: s3.time,
                            pivots: [s1.index, s2.index, s3.index],
                            prices: [s1.price, s2.price, s3.price],
                            rsis: [rsi1, rsi2, rsi3],
                            strength,
                        })
                    }
                }
            }
        }

        return signals
    }

    calculateDivergenceStrength(swing1, swing3, rsi1, rsi3) {
        const priceChange = Math.abs(swing3.price - swing1.price) / swing1.price
        const rsiChange = Math.abs(rsi3 - rsi1) / 100
        return Math.min(1, (priceChange + rsiChange) / 2)
    }

    updateSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings }
    }
}

export default ThreeWaveStrategy
