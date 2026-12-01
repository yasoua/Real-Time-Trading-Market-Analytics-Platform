class PredictiveStrategy {
  constructor(settings = {}) {
    this.settings = {
      minConfidence: settings.minConfidence || 0.4,
      rsiOverbought: settings.rsiOverbought || 65,
      rsiOversold: settings.rsiOversold || 35,
      rsiPeriod: settings.rsiPeriod || 14,
      lookbackPeriod: settings.lookbackPeriod || 5,
      ...settings,
    }
  }

  // Enhanced RSI calculation with momentum analysis
  calculateRSIWithMomentum(candles, period = 14) {
    if (candles.length < period + 2) return []

    const gains = []
    const losses = []

    // Calculate initial gains and losses
    for (let i = 1; i < candles.length; i++) {
      const change = candles[i].close - candles[i - 1].close
      gains.push(change > 0 ? change : 0)
      losses.push(change < 0 ? Math.abs(change) : 0)
    }

    const rsiData = []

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
  detectQualitySwings(candles, rsiData, lookback = 5) {
    if (candles.length < lookback * 3) {
      return {
        direction: "sideways",
        strength: 0,
        duration: 0,
        recentSwings: [],
      }
    }

    const swings = []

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
    let direction = "sideways"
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
  detectTwoWaveSetup(candles, rsiData, trendContext) {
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

    // PREDICTIVE LOGIC: Detect potential third wave completion
    let setupType = null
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
      candles.length >= 5
        ? (currentCandle.close - candles[currentIndex - 4].close) / candles[currentIndex - 4].close
        : 0

    // Estimate time to completion (based on historical pattern duration)
    const avgSwingDuration =
      trendContext.recentSwings.length >= 2
        ? trendContext.recentSwings[trendContext.recentSwings.length - 1].index -
        trendContext.recentSwings[trendContext.recentSwings.length - 2].index
        : 10

    const timeToCompletion = Math.max(3, Math.min(20, avgSwingDuration))

    return {
      time: currentCandle.time,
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

  generateSignals(candles, rsi) {
    if (!candles || candles.length < 50) {
      //console.log("❌ Not enough candles for predictive analysis")
      return []
    }

    //console.log(`🔮 Processing predictive signals for ${candles.length} candles`)

    const signals = []

    try {
      // Calculate enhanced RSI with momentum
      const rsiData = this.calculateRSIWithMomentum(candles, this.settings.rsiPeriod)

      if (rsiData.length === 0) {
        //console.log("❌ No RSI data available")
        return []
      }

      // Analyze trend context and quality swings
      const trendContext = this.detectQualitySwings(candles, rsiData, this.settings.lookbackPeriod)

      // Look for two-wave setups (PREDICTIVE)
      const twoWaveSetup = this.detectTwoWaveSetup(candles, rsiData, trendContext)
      if (twoWaveSetup && twoWaveSetup.confidence >= this.settings.minConfidence) {
        signals.push(twoWaveSetup)
        //console.log(`🔮 Found two-wave setup: ${twoWaveSetup.type} (confidence: ${twoWaveSetup.confidence.toFixed(2)})`)
      }

      // Original predictive logic
      const currentIndex = candles.length - 1
      const currentCandle = candles[currentIndex]
      const currentRSI = rsi[rsi.length - 1]

      // Bullish setup detection
      if (currentRSI < this.settings.rsiOversold && currentCandle.close < candles[currentIndex - 5].close) {
        const confidence = this.calculatePredictiveConfidence(candles, rsi, "bullish")
        if (confidence > this.settings.minConfidence) {
          signals.push({
            type: "bullish_setup",
            stage: confidence > 0.7 ? "strong_setup" : "early_setup",
            time: currentCandle.time,
            confidence,
            targetPrice: currentCandle.close * 1.02,
            stopLoss: currentCandle.close * 0.98,
          })
        }
      }

      // Bearish setup detection
      if (currentRSI > this.settings.rsiOverbought && currentCandle.close > candles[currentIndex - 5].close) {
        const confidence = this.calculatePredictiveConfidence(candles, rsi, "bearish")
        if (confidence > this.settings.minConfidence) {
          signals.push({
            type: "bearish_setup",
            stage: confidence > 0.7 ? "strong_setup" : "early_setup",
            time: currentCandle.time,
            confidence,
            targetPrice: currentCandle.close * 0.98,
            stopLoss: currentCandle.close * 1.02,
          })
        }
      }

      //console.log(`✅ Generated ${signals.length} predictive signals`)
    } catch (error) {
      console.error("❌ Error generating predictive signals:", error)
    }

    return signals
  }

  calculatePredictiveConfidence(candles, rsi, direction) {
    const currentIndex = candles.length - 1
    const currentRSI = rsi[rsi.length - 1]

    let confidence = 0.4

    if (direction === "bullish") {
      if (currentRSI < 30) confidence += 0.3
      else if (currentRSI < 40) confidence += 0.2
    } else {
      if (currentRSI > 70) confidence += 0.3
      else if (currentRSI > 60) confidence += 0.2
    }

    // Volume confirmation
    const avgVolume = candles.slice(-10).reduce((sum, c) => sum + c.volume, 0) / 10
    if (candles[currentIndex].volume > avgVolume) confidence += 0.1

    return Math.min(0.95, confidence)
  }

  updateSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings }
    //console.log("🔮 Predictive strategy settings updated:", this.settings)
  }
}

export default PredictiveStrategy
