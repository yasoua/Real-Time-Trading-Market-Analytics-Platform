class DivergenceStrategy {
    constructor(settings = {}) {
        this.settings = {
            lookback: settings.lookback || 5,
            minBars: settings.minBars || 10,
            minRSIDifference: settings.minRSIDifference || 3,
            ...settings,
        }
    }

    // Find swing highs in both price and RSI
    findSwingHighs(candles, rsiValues, lookback) {
        const swingHighs = []

        for (let i = lookback; i < candles.length - lookback; i++) {
            let isSwingHigh = true

            // Check if current high is higher than surrounding candles
            for (let j = 1; j <= lookback; j++) {
                if (candles[i].high <= candles[i - j].high || candles[i].high <= candles[i + j].high) {
                    isSwingHigh = false
                    break
                }
            }

            if (isSwingHigh) {
                swingHighs.push({
                    index: i,
                    price: candles[i].high,
                    rsi: rsiValues[i],
                })
            }
        }

        return swingHighs
    }

    // Find swing lows in both price and RSI
    findSwingLows(candles, rsiValues, lookback) {
        const swingLows = []

        for (let i = lookback; i < candles.length - lookback; i++) {
            let isSwingLow = true

            // Check if current low is lower than surrounding candles
            for (let j = 1; j <= lookback; j++) {
                if (candles[i].low >= candles[i - j].low || candles[i].low >= candles[i + j].low) {
                    isSwingLow = false
                    break
                }
            }

            if (isSwingLow) {
                swingLows.push({
                    index: i,
                    price: candles[i].low,
                    rsi: rsiValues[i],
                })
            }
        }

        return swingLows
    }

    // Calculate strength of divergence based on price and RSI movement
    calculateDivergenceStrength(currentPrice, previousPrice, currentRsi, previousRsi) {
        const priceChangePercent = Math.abs((currentPrice - previousPrice) / previousPrice)
        const rsiChangePercent = Math.abs((currentRsi - previousRsi) / 100) // RSI is 0-100

        // Weight the divergence strength
        return Math.min(1.0, (priceChangePercent * 2 + rsiChangePercent) / 3)
    }

    // Detect Price Action vs RSI Divergence
    detectPriceActionRSIDivergence(candles, rsiValues) {
        if (!candles.length || !rsiValues.length || candles.length !== rsiValues.length) {
            return []
        }

        const signals = []
        let currentWave = 1

        // Find swing highs and lows separately
        const swingHighs = this.findSwingHighs(candles, rsiValues, this.settings.lookback)
        const swingLows = this.findSwingLows(candles, rsiValues, this.settings.lookback)

        // Check for bullish divergence (at swing lows)
        for (let i = 1; i < swingLows.length; i++) {
            const prevLow = swingLows[i - 1]
            const currLow = swingLows[i]

            // Price making lower low, RSI making higher low = Bullish divergence
            if (currLow.price < prevLow.price && currLow.rsi > prevLow.rsi) {
                signals.push({
                    time: candles[currLow.index].time,
                    type: "bullish",
                    wave: currentWave++,
                    priceAction: "Lower Lows",
                    rsiAction: "Higher Lows",
                    strength: this.calculateDivergenceStrength(currLow.price, prevLow.price, currLow.rsi, prevLow.rsi),
                })
            }
        }

        // Check for bearish divergence (at swing highs)
        for (let i = 1; i < swingHighs.length; i++) {
            const prevHigh = swingHighs[i - 1]
            const currHigh = swingHighs[i]

            // Price making higher high, RSI making lower high = Bearish divergence
            if (currHigh.price > prevHigh.price && currHigh.rsi < prevHigh.rsi) {
                signals.push({
                    time: candles[currHigh.index].time,
                    type: "bearish",
                    wave: currentWave++,
                    priceAction: "Higher Highs",
                    rsiAction: "Lower Highs",
                    strength: this.calculateDivergenceStrength(prevHigh.price, currHigh.price, prevHigh.rsi, currHigh.rsi),
                })
            }
        }

        return signals
    }

    // Alternative simpler divergence detection
    detectSimpleDivergence(candles, rsiValues) {
        const signals = []

        if (candles.length < this.settings.minBars || rsiValues.length < this.settings.minBars) {
            return signals
        }

        // Look for divergence in recent data
        for (let i = this.settings.minBars; i < candles.length - 5; i++) {
            // Look back for previous swing point
            for (let j = i - this.settings.minBars; j < i - 5; j++) {
                // Bullish divergence check
                if (candles[i].low < candles[j].low && rsiValues[i] > rsiValues[j]) {
                    // Confirm it's actually a swing low
                    if (this.isLocalLow(candles, i, 3) && this.isLocalLow(candles, j, 3)) {
                        signals.push({
                            time: candles[i].time,
                            type: "bullish",
                            wave: signals.length + 1,
                            priceAction: "Lower Lows",
                            rsiAction: "Higher Lows",
                            strength: this.calculateDivergenceStrength(candles[i].low, candles[j].low, rsiValues[i], rsiValues[j]),
                        })
                        break // Only one signal per candle
                    }
                }

                // Bearish divergence check
                if (candles[i].high > candles[j].high && rsiValues[i] < rsiValues[j]) {
                    // Confirm it's actually a swing high
                    if (this.isLocalHigh(candles, i, 3) && this.isLocalHigh(candles, j, 3)) {
                        signals.push({
                            time: candles[i].time,
                            type: "bearish",
                            wave: signals.length + 1,
                            priceAction: "Higher Highs",
                            rsiAction: "Lower Highs",
                            strength: this.calculateDivergenceStrength(candles[j].high, candles[i].high, rsiValues[j], rsiValues[i]),
                        })
                        break // Only one signal per candle
                    }
                }
            }
        }

        return signals
    }

    isLocalLow(candles, index, range) {
        if (index < range || index >= candles.length - range) return false

        for (let i = 1; i <= range; i++) {
            if (candles[index].low >= candles[index - i].low || candles[index].low >= candles[index + i].low) {
                return false
            }
        }
        return true
    }

    isLocalHigh(candles, index, range) {
        if (index < range || index >= candles.length - range) return false

        for (let i = 1; i <= range; i++) {
            if (candles[index].high <= candles[index - i].high || candles[index].high <= candles[index + i].high) {
                return false
            }
        }
        return true
    }

    detectTripleWaveDivergence(candles, rsiValues) {
        const signals = []
        const swingLows = this.findSwingLows(candles, rsiValues, this.settings.lookback)
        const swingHighs = this.findSwingHighs(candles, rsiValues, this.settings.lookback)
        let waveCount = 1

        // Bullish triple-wave (downtrend) divergence
        if (swingLows.length >= 3) {
            for (let i = 2; i < swingLows.length; i++) {
                const w1 = swingLows[i - 2]
                const w2 = swingLows[i - 1]
                const w3 = swingLows[i]
                // Confirm three consecutive lower lows in price
                if (w1.price > w2.price && w2.price > w3.price) {
                    // Divergence: RSI does not follow, w3.rsi > w2.rsi
                    if (w3.rsi > w2.rsi) {
                        signals.push({
                            time: candles[w3.index].time,
                            type: "bullish",
                            wave: waveCount++,
                            priceAction: "Lower Lows (3-wave)",
                            rsiAction: "Higher Lows",
                            strength: this.calculateDivergenceStrength(w3.price, w2.price, w3.rsi, w2.rsi),
                        })
                    }
                }
            }
        }

        // Bearish triple-wave (uptrend) divergence
        if (swingHighs.length >= 3) {
            for (let i = 2; i < swingHighs.length; i++) {
                const w1 = swingHighs[i - 2]
                const w2 = swingHighs[i - 1]
                const w3 = swingHighs[i]
                // Confirm three consecutive higher highs in price
                if (w1.price < w2.price && w2.price < w3.price) {
                    // Divergence: RSI does not follow, w3.rsi < w2.rsi
                    if (w3.rsi < w2.rsi) {
                        signals.push({
                            time: candles[w3.index].time,
                            type: "bearish",
                            wave: waveCount++,
                            priceAction: "Higher Highs (3-wave)",
                            rsiAction: "Lower Highs",
                            strength: this.calculateDivergenceStrength(w2.price, w3.price, w2.rsi, w3.rsi),
                        })
                    }
                }
            }
        }

        return signals
    }

    generateSignals(candles, rsi) {
        if (!candles || candles.length < 30 || !rsi || rsi.length < 30) {
            return []
        }

        //console.log(`🔄 Processing divergence signals for ${candles.length} candles`)

        const signals = []

        try {
            // Generate different types of divergence signals
            const priceActionSignals = this.detectPriceActionRSIDivergence(candles, rsi)
            const simpleSignals = this.detectSimpleDivergence(candles, rsi)
            const tripleWaveSignals = this.detectTripleWaveDivergence(candles, rsi)

            signals.push(...priceActionSignals)
            signals.push(...simpleSignals)
            signals.push(...tripleWaveSignals)

            //console.log(`✅ Generated ${signals.length} divergence signals`)
        } catch (error) {
            console.error("❌ Error generating divergence signals:", error)
        }

        return signals
    }

    updateSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings }
        //console.log("📈 Divergence strategy settings updated:", this.settings)
    }
}

export default DivergenceStrategy
