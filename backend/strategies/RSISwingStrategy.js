class RSISwingStrategy {
    constructor(settings = {}) {
        this.settings = {
            swingLookback: settings.swingLookback || 5,
            priceTolerancePercent: settings.priceTolerancePercent || 0.5,
            minRSIDifference: settings.minRSIDifference || 5,
            rsiPeriod: settings.rsiPeriod || 14,
            tolerance: settings.tolerance || 0.002,
            minTimeSeparation: settings.minTimeSeparation || 10,
            ...settings,
        }
    }

    // Enhanced RSI calculation
    calculateRSI(candles, period = 14) {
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

    // Detect RSI swing highs and lows
    detectRSISwings(candles, rsiValues, lookback = 5) {
        const swings = []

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
                    time: candles[i].time,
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
                    time: candles[i].time,
                    price: currentPrice,
                    rsi: currentRSI,
                    type: "low",
                    isConfirmed: true,
                })
            }
        }

        return swings.sort((a, b) => a.index - b.index)
    }

    // Detect equal swing highs and lows with better deduplication
    detectEqualSwings(swings, tolerance = 0.002) {
        const signals = []
        const processedPairs = new Set() // Track processed swing pairs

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

                    const signal = {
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

                    const signal = {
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

    detectRSISwings(rsi, lookback) {
        const swings = []

        for (let i = lookback; i < rsi.length - lookback; i++) {
            let isHigh = true
            let isLow = true

            for (let j = 1; j <= lookback; j++) {
                if (rsi[i] <= rsi[i - j] || rsi[i] <= rsi[i + j]) {
                    isHigh = false
                }
                if (rsi[i] >= rsi[i - j] || rsi[i] >= rsi[i + j]) {
                    isLow = false
                }
            }

            if (isHigh) {
                swings.push({ index: i, type: "high", rsi: rsi[i] })
            } else if (isLow) {
                swings.push({ index: i, type: "low", rsi: rsi[i] })
            }
        }

        return swings
    }

    generateSignals(candles, rsi) {
        if (!candles || candles.length < 50) {
            //console.log("❌ Not enough candles for RSI swing analysis")
            return []
        }

        //console.log(`📊 Processing RSI swing signals for ${candles.length} candles`)

        const signals = []

        try {
            // Calculate RSI if not provided
            let rsiValues = rsi
            if (!rsiValues || rsiValues.length === 0) {
                rsiValues = this.calculateRSI(candles, this.settings.rsiPeriod)
            }

            if (rsiValues.length === 0) {
                //console.log("❌ No RSI data available")
                return []
            }

            // Detect swing points
            const swings = this.detectRSISwings(candles, rsiValues, this.settings.swingLookback)

            //console.log(`📊 Found ${swings.length} RSI swing points`)

            // Detect equal swings with improved deduplication
            const equalSwingSignals = this.detectEqualSwings(swings, this.settings.tolerance)

            // Filter signals by minimum time separation and remove duplicates
            const filteredSignals = equalSwingSignals.filter((signal, index, array) => {
                const timeSeparation = Math.abs(signal.swing2.index - signal.swing1.index)

                // Check minimum time separation
                if (timeSeparation < this.settings.minTimeSeparation) return false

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

            signals.push(...filteredSignals)

            // Original RSI swing detection for compatibility
            const rsiSwings = this.detectRSISwings(rsiValues, this.settings.swingLookback)

            // Look for equal swing levels
            for (let i = 1; i < rsiSwings.length; i++) {
                const current = rsiSwings[i]
                const previous = rsiSwings[i - 1]

                if (current.type === previous.type && current.index < candles.length && previous.index < candles.length) {
                    const currentPrice = current.type === "high" ? candles[current.index].high : candles[current.index].low
                    const previousPrice = previous.type === "high" ? candles[previous.index].high : candles[previous.index].low

                    const priceDiff = Math.abs(currentPrice - previousPrice) / previousPrice
                    const rsiDiff = Math.abs(current.rsi - previous.rsi)

                    if (priceDiff < this.settings.priceTolerancePercent / 100 && rsiDiff > this.settings.minRSIDifference) {
                        signals.push({
                            type: current.type === "high" ? "equal_highs" : "equal_lows",
                            time: candles[current.index].time,
                            priceLevel: currentPrice,
                            rsiDivergence: current.rsi - previous.rsi,
                            swing1: { ...previous, price: previousPrice },
                            swing2: { ...current, price: currentPrice },
                        })
                    }
                }
            }

            //console.log(`✅ Generated ${signals.length} RSI swing signals`)
        } catch (error) {
            console.error("❌ Error generating RSI swing signals:", error)
        }

        return signals
    }

    updateSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings }
        //console.log("📊 RSI swing strategy settings updated:", this.settings)
    }
}

export default RSISwingStrategy
