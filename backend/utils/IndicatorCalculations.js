// Centralized indicator calculations for all strategies

class IndicatorCalculations {
    // RSI Calculation
    static calculateRSI(candles, period = 14) {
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

    // ATR Calculation
    static calculateATR(candles, period = 14) {
        if (candles.length < period) return []

        const atr = []
        let trSum = 0

        // First TR is just the high-low range
        trSum = candles[0].high - candles[0].low

        for (let i = 1; i < period; i++) {
            const tr = Math.max(
                candles[i].high - candles[i].low,
                Math.abs(candles[i].high - candles[i - 1].close),
                Math.abs(candles[i].low - candles[i - 1].close),
            )
            trSum += tr
        }

        atr.push(trSum / period)

        for (let i = period; i < candles.length; i++) {
            const tr = Math.max(
                candles[i].high - candles[i].low,
                Math.abs(candles[i].high - candles[i - 1].close),
                Math.abs(candles[i].low - candles[i - 1].close),
            )
            const prevATR = atr[atr.length - 1]
            atr.push((prevATR * (period - 1) + tr) / period)
        }

        return atr
    }

    // MACD Calculation
    static calculateMACD(candles, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
        if (candles.length < slowPeriod) return { macd: [], signal: [], histogram: [] }

        // Calculate EMAs
        const fastEMA = this.calculateEMA(
            candles.map((c) => c.close),
            fastPeriod,
        )
        const slowEMA = this.calculateEMA(
            candles.map((c) => c.close),
            slowPeriod,
        )

        // Calculate MACD line
        const macdLine = []
        const startIndex = slowPeriod - 1

        for (let i = 0; i < fastEMA.length && i + startIndex < slowEMA.length; i++) {
            macdLine.push(fastEMA[i + (fastPeriod - 1)] - slowEMA[i + startIndex])
        }

        // Calculate Signal line (EMA of MACD)
        const signalLine = this.calculateEMA(macdLine, signalPeriod)

        // Calculate Histogram
        const histogram = []
        for (let i = 0; i < signalLine.length; i++) {
            histogram.push(macdLine[i + (signalPeriod - 1)] - signalLine[i])
        }

        return {
            macd: macdLine,
            signal: signalLine,
            histogram: histogram,
        }
    }

    // EMA Calculation
    static calculateEMA(prices, period) {
        if (prices.length < period) return []

        const ema = []
        const multiplier = 2 / (period + 1)

        // First EMA is SMA
        let sum = 0
        for (let i = 0; i < period; i++) {
            sum += prices[i]
        }
        ema.push(sum / period)

        // Calculate subsequent EMAs
        for (let i = period; i < prices.length; i++) {
            ema.push((prices[i] - ema[ema.length - 1]) * multiplier + ema[ema.length - 1])
        }

        return ema
    }

    // SMA Calculation
    static calculateSMA(prices, period) {
        if (prices.length < period) return []

        const sma = []
        for (let i = period - 1; i < prices.length; i++) {
            const sum = prices.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0)
            sma.push(sum / period)
        }

        return sma
    }

    // Bollinger Bands Calculation
    static calculateBollingerBands(candles, period = 20, stdDev = 2) {
        const closes = candles.map((c) => c.close)
        const sma = this.calculateSMA(closes, period)

        const upperBand = []
        const lowerBand = []

        for (let i = 0; i < sma.length; i++) {
            const dataIndex = i + period - 1
            const slice = closes.slice(dataIndex - period + 1, dataIndex + 1)

            // Calculate standard deviation
            const mean = sma[i]
            const variance = slice.reduce((sum, price) => sum + Math.pow(price - mean, 2), 0) / period
            const standardDeviation = Math.sqrt(variance)

            upperBand.push(mean + standardDeviation * stdDev)
            lowerBand.push(mean - standardDeviation * stdDev)
        }

        return {
            middle: sma,
            upper: upperBand,
            lower: lowerBand,
        }
    }

    // Stochastic Oscillator
    static calculateStochastic(candles, kPeriod = 14, dPeriod = 3) {
        if (candles.length < kPeriod) return { k: [], d: [] }

        const kValues = []

        for (let i = kPeriod - 1; i < candles.length; i++) {
            const slice = candles.slice(i - kPeriod + 1, i + 1)
            const highest = Math.max(...slice.map((c) => c.high))
            const lowest = Math.min(...slice.map((c) => c.low))
            const current = candles[i].close

            const k = ((current - lowest) / (highest - lowest)) * 100
            kValues.push(k)
        }

        const dValues = this.calculateSMA(kValues, dPeriod)

        return {
            k: kValues,
            d: dValues,
        }
    }

    // Volume Weighted Average Price (VWAP)
    static calculateVWAP(candles) {
        let cumulativeTPV = 0 // Typical Price * Volume
        let cumulativeVolume = 0
        const vwap = []

        for (const candle of candles) {
            const typicalPrice = (candle.high + candle.low + candle.close) / 3
            cumulativeTPV += typicalPrice * candle.volume
            cumulativeVolume += candle.volume

            vwap.push(cumulativeVolume > 0 ? cumulativeTPV / cumulativeVolume : typicalPrice)
        }

        return vwap
    }

    // Williams %R
    static calculateWilliamsR(candles, period = 14) {
        if (candles.length < period) return []

        const williamsR = []

        for (let i = period - 1; i < candles.length; i++) {
            const slice = candles.slice(i - period + 1, i + 1)
            const highest = Math.max(...slice.map((c) => c.high))
            const lowest = Math.min(...slice.map((c) => c.low))
            const current = candles[i].close

            const wr = ((highest - current) / (highest - lowest)) * -100
            williamsR.push(wr)
        }

        return williamsR
    }

    // Commodity Channel Index (CCI)
    static calculateCCI(candles, period = 20) {
        if (candles.length < period) return []

        const cci = []
        const typicalPrices = candles.map((c) => (c.high + c.low + c.close) / 3)

        for (let i = period - 1; i < candles.length; i++) {
            const slice = typicalPrices.slice(i - period + 1, i + 1)
            const sma = slice.reduce((a, b) => a + b, 0) / period
            const meanDeviation = slice.reduce((sum, tp) => sum + Math.abs(tp - sma), 0) / period

            const currentTP = typicalPrices[i]
            const cciValue = meanDeviation !== 0 ? (currentTP - sma) / (0.015 * meanDeviation) : 0
            cci.push(cciValue)
        }

        return cci
    }
}

export default IndicatorCalculations
