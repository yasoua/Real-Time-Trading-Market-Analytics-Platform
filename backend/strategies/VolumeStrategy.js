class VolumeStrategy {
    constructor(settings = {}) {
        this.settings = {
            volumeMultiplier: settings.volumeMultiplier || 1.5,
            orderBlockVolumeMultiplier: settings.orderBlockVolumeMultiplier || 1.2,
            liquidityVolumeMultiplier: settings.liquidityVolumeMultiplier || 1.5,
            minVolumeSpike: settings.minVolumeSpike || 1.2,
            ...settings,
        }
    }

    // Enhanced breakout detection with volume confirmation
    detectBreakouts(candles) {
        const signals = []
        
        for (let i = 2; i < candles.length; i++) {
            const prev = candles[i - 1]
            const curr = candles[i]
            const avgVolume = candles.slice(Math.max(0, i - 10), i).reduce((a, c) => a + c.volume, 0) / Math.min(10, i)

            // Bullish breakout
            if (curr.close > prev.high) {
                const highVol = curr.volume > avgVolume * this.settings.minVolumeSpike
                signals.push({
                    type: "breakout",
                    direction: "bullish",
                    time: curr.time,
                    price: curr.close,
                    volume: curr.volume,
                    volumeRatio: curr.volume / avgVolume,
                    confirmed: highVol,
                    strength: highVol ? 0.8 : 0.4,
                    metadata: {
                        symbol: highVol ? "BOS" : "FAKE",
                        name: highVol ? "Breakout (Real)" : "Breakout (Fake)",
                        description: highVol ? "High volume breakout: likely real move." : "Low volume breakout: likely fakeout.",
                    }
                })
            }
            // Bearish breakdown
            else if (curr.close < prev.low) {
                const highVol = curr.volume > avgVolume * this.settings.minVolumeSpike
                signals.push({
                    type: "breakdown",
                    direction: "bearish",
                    time: curr.time,
                    price: curr.close,
                    volume: curr.volume,
                    volumeRatio: curr.volume / avgVolume,
                    confirmed: highVol,
                    strength: highVol ? 0.8 : 0.4,
                    metadata: {
                        symbol: highVol ? "BOS" : "FAKE",
                        name: highVol ? "Breakdown (Real)" : "Breakdown (Fake)",
                        description: highVol ? "High volume breakdown: likely real move." : "Low volume breakdown: likely fakeout.",
                    }
                })
            }
        }
        
        return signals
    }

    // Enhanced divergence detection
    detectDivergence(candles) {
        const signals = []
        
        for (let i = 2; i < candles.length; i++) {
            const prev = candles[i - 1]
            const curr = candles[i]
            
            // Bearish divergence: Price up, volume down
            if (curr.close > prev.close && curr.volume < prev.volume * 0.8) {
                signals.push({
                    type: "divergence",
                    direction: "bearish",
                    time: curr.time,
                    price: curr.close,
                    volume: curr.volume,
                    strength: Math.min(1, (prev.volume - curr.volume) / prev.volume),
                    metadata: {
                        symbol: "DVG",
                        name: "Bearish Divergence",
                        description: "Price rises but volume falls → bearish divergence.",
                        priceAction: "rising",
                        volumeAction: "falling"
                    }
                })
            }
            // Bullish divergence: Price down, volume down
            else if (curr.close < prev.close && curr.volume < prev.volume * 0.8) {
                signals.push({
                    type: "divergence",
                    direction: "bullish",
                    time: curr.time,
                    price: curr.close,
                    volume: curr.volume,
                    strength: Math.min(1, (prev.volume - curr.volume) / prev.volume),
                    metadata: {
                        symbol: "DVG",
                        name: "Bullish Divergence",
                        description: "Price falls but volume falls → bullish divergence.",
                        priceAction: "falling",
                        volumeAction: "falling"
                    }
                })
            }
        }
        
        return signals
    }

    // Enhanced volume profile detection
    detectVolumeProfile(candles) {
        if (candles.length < 20) return []

        const priceBuckets = {}
        const priceRange = Math.max(...candles.map(c => c.high)) - Math.min(...candles.map(c => c.low))
        const bucketSize = priceRange / 20
        const minPrice = Math.min(...candles.map(c => c.low))

        // Build volume profile
        for (const candle of candles) {
            const bucket = Math.floor((candle.close - minPrice) / bucketSize)
            priceBuckets[bucket] = (priceBuckets[bucket] || 0) + candle.volume
        }

        // Find top 3 volume zones
        const sorted = Object.entries(priceBuckets)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)

        return sorted.map(([bucket, volume]) => {
            const price = minPrice + Number(bucket) * bucketSize
            return {
                type: "volume_profile",
                direction: "neutral",
                time: candles[candles.length - 1].time,
                price,
                volume,
                strength: volume / Math.max(...Object.values(priceBuckets)),
                metadata: {
                    symbol: "VOL",
                    name: "High Volume Zone",
                    description: `High historical volume at price ~${price.toFixed(2)}`,
                    bucketSize,
                    priceRange: { min: price - bucketSize/2, max: price + bucketSize/2 }
                }
            }
        })
    }

    // Enhanced liquidity spike detection
    detectLiquiditySpikes(candles) {
        const signals = []
        
        for (let i = 5; i < candles.length; i++) {
            const curr = candles[i]
            const recentCandles = candles.slice(i - 5, i + 1)
            const avgVolume = candles.slice(Math.max(0, i - 10), i).reduce((a, c) => a + c.volume, 0) / Math.min(10, i)
            
            const isHigh = curr.high >= Math.max(...recentCandles.map(c => c.high))
            const isLow = curr.low <= Math.min(...recentCandles.map(c => c.low))
            const isVolumeSpike = curr.volume > avgVolume * this.settings.liquidityVolumeMultiplier

            if ((isHigh || isLow) && isVolumeSpike) {
                signals.push({
                    type: "liquidity_spike",
                    direction: isHigh ? "bullish" : "bearish",
                    time: curr.time,
                    price: isHigh ? curr.high : curr.low,
                    volume: curr.volume,
                    volumeRatio: curr.volume / avgVolume,
                    strength: Math.min(1, curr.volume / (avgVolume * 2)),
                    metadata: {
                        symbol: "LQ",
                        name: "Liquidity Grab",
                        description: "Volume spike at high/low: possible liquidity event.",
                        extremeType: isHigh ? "high" : "low"
                    }
                })
            }
        }
        
        return signals
    }

    // Enhanced SMC detection
    detectSMC(candles) {
        const signals = []
        
        for (let i = 2; i < candles.length; i++) {
            const prev = candles[i - 1]
            const curr = candles[i]
            const avgVolume = candles.slice(Math.max(0, i - 10), i).reduce((a, c) => a + c.volume, 0) / Math.min(10, i)

            // Break of Structure (BOS)
            if (curr.high > prev.high && curr.volume > avgVolume * 1.2) {
                signals.push({
                    type: "bos",
                    direction: "bullish",
                    time: curr.time,
                    price: curr.high,
                    volume: curr.volume,
                    strength: Math.min(1, curr.volume / (avgVolume * 2)),
                    metadata: {
                        symbol: "BOS",
                        name: "Break of Structure",
                        description: "BOS confirmed by high volume.",
                        structureType: "resistance_break"
                    }
                })
            }
            // Change of Character (ChoCH)
            else if (curr.low < prev.low && curr.volume > avgVolume * 1.2) {
                signals.push({
                    type: "choch",
                    direction: "bearish",
                    time: curr.time,
                    price: curr.low,
                    volume: curr.volume,
                    strength: Math.min(1, curr.volume / (avgVolume * 2)),
                    metadata: {
                        symbol: "ChoCH",
                        name: "Change of Character",
                        description: "ChoCH confirmed by high volume.",
                        structureType: "support_break"
                    }
                })
            }
        }
        
        return signals
    }

    // Enhanced order block detection
    detectOrderBlocks(candles) {
        const signals = []

        if (candles.length < 5) return signals

        // First detect liquidity sweeps
        const liquiditySweeps = this.detectLiquiditySpikes(candles)

        for (const sweep of liquiditySweeps) {
            const sweepTime = sweep.time
            const sweepIndex = candles.findIndex(c => c.time === sweepTime)

            if (sweepIndex < 2) continue

            // Find the swing candle that initiated the move
            for (let lookback = 1; lookback <= 3; lookback++) {
                if (sweepIndex - lookback < 0) continue

                const potentialOrderBlock = candles[sweepIndex - lookback]
                const nextCandle = candles[sweepIndex - lookback + 1]
                const avgVolume = candles.slice(Math.max(0, sweepIndex - 10), sweepIndex).reduce((a, c) => a + c.volume, 0) / Math.min(10, sweepIndex)

                // Bullish Order Block
                const isBullishOB = (
                    nextCandle.close > potentialOrderBlock.close &&
                    nextCandle.close > nextCandle.open &&
                    potentialOrderBlock.high < sweep.price &&
                    potentialOrderBlock.volume > avgVolume * this.settings.orderBlockVolumeMultiplier
                )

                // Bearish Order Block
                const isBearishOB = (
                    nextCandle.close < potentialOrderBlock.close &&
                    nextCandle.close < nextCandle.open &&
                    potentialOrderBlock.low > sweep.price &&
                    potentialOrderBlock.volume > avgVolume * this.settings.orderBlockVolumeMultiplier
                )

                if (isBullishOB) {
                    signals.push({
                        type: "order_block",
                        direction: "bullish",
                        time: potentialOrderBlock.time,
                        price: potentialOrderBlock.low,
                        volume: potentialOrderBlock.volume,
                        strength: Math.min(1, potentialOrderBlock.volume / (avgVolume * 2)),
                        metadata: {
                            symbol: "OB▲",
                            name: "Bullish Order Block",
                            description: "Institutional buying zone after liquidity sweep",
                            orderBlockType: "bullish",
                            high: potentialOrderBlock.high,
                            low: potentialOrderBlock.low,
                            width: 5,
                            relatedSweep: sweep
                        }
                    })
                    break
                } else if (isBearishOB) {
                    signals.push({
                        type: "order_block",
                        direction: "bearish",
                        time: potentialOrderBlock.time,
                        price: potentialOrderBlock.high,
                        volume: potentialOrderBlock.volume,
                        strength: Math.min(1, potentialOrderBlock.volume / (avgVolume * 2)),
                        metadata: {
                            symbol: "OB▼",
                            name: "Bearish Order Block",
                            description: "Institutional selling zone after liquidity sweep",
                            orderBlockType: "bearish",
                            high: potentialOrderBlock.high,
                            low: potentialOrderBlock.low,
                            width: 5,
                            relatedSweep: sweep
                        }
                    })
                    break
                }
            }
        }

        return signals
    }

    generateSignals(candles) {
        if (!candles || candles.length < 20) {
            //console.log("❌ Not enough candles for volume analysis")
            return []
        }

        //console.log(`📈 Processing volume signals for ${candles.length} candles`)

        const signals = []

        try {
            // Generate all volume-based signals
            const breakouts = this.detectBreakouts(candles)
            const divergences = this.detectDivergence(candles)
            const volumeProfile = this.detectVolumeProfile(candles)
            const liquiditySpikes = this.detectLiquiditySpikes(candles)
            const smcSignals = this.detectSMC(candles)
            const orderBlocks = this.detectOrderBlocks(candles)

            signals.push(...breakouts)
            signals.push(...divergences)
            signals.push(...volumeProfile)
            signals.push(...liquiditySpikes)
            signals.push(...smcSignals)
            signals.push(...orderBlocks)

            // Add volume spike detection for recent candles
            const avgVolume = candles.slice(-20).reduce((sum, c) => sum + c.volume, 0) / 20
            for (let i = candles.length - 10; i < candles.length; i++) {
                if (candles[i].volume > avgVolume * this.settings.volumeMultiplier) {
                    signals.push({
                        type: "volume_spike",
                        direction: "neutral",
                        time: candles[i].time,
                        price: candles[i].close,
                        volume: candles[i].volume,
                        volumeRatio: candles[i].volume / avgVolume,
                        strength: Math.min(1, candles[i].volume / (avgVolume * 2)),
                        metadata: {
                            symbol: "VOL",
                            name: "Volume Spike",
                            description: `Volume spike: ${(candles[i].volume / avgVolume).toFixed(1)}x average`
                        }
                    })
                }
            }

            //console.log(`✅ Generated ${signals.length} volume signals`)
        } catch (error) {
            console.error("❌ Error generating volume signals:", error)
        }

        return signals
    }

    updateSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings }
        //console.log("📈 Volume strategy settings updated:", this.settings)
    }
}

export default VolumeStrategy
