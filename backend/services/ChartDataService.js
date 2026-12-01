import axios from "axios"

class ChartDataService {
  constructor() {
    this.cache = new Map()
    this.cacheTimeout = 60000 // 1 minute cache
  }

  async getHistoricalData(symbol, timeframe, limit = 500, forceRefresh = false) {
    const cacheKey = `${symbol}:${timeframe}:${limit}`
    const cached = this.cache.get(cacheKey)

    // Skip cache if force refresh is requested
    if (!forceRefresh && cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      console.log(`Returning cached data for ${cacheKey}`)
      return cached.data
    }

    try {
      console.log(`Fetching fresh data for ${cacheKey} (forceRefresh: ${forceRefresh})`)

      // Try to fetch from Binance API first
      const data = await this.fetchFromBinance(symbol, timeframe, limit)

      // Cache the result
      this.cache.set(cacheKey, {
        data,
        timestamp: Date.now(),
      })

      console.log(`Successfully fetched ${data.length} candles for ${cacheKey}`)
      return data
    } catch (error) {
      console.error(`Failed to fetch historical data for ${symbol}:`, error)

      // Return cached data if available, otherwise mock data
      if (cached) {
        console.log(`Returning stale cached data for ${cacheKey}`)
        return cached.data
      }

      // Return mock data as fallback
      console.log(`Generating mock data for ${cacheKey}`)
      return this.generateMockData(symbol, timeframe, limit)
    }
  }

  async fetchFromBinance(symbol, timeframe, limit) {
    // Convert symbol format
    const binanceSymbol = symbol.replace("BINANCE:", "").replace("USDT", "USDT")

    // Convert timeframe format
    const binanceInterval = this.convertTimeframe(timeframe)

    const url = "https://api.binance.com/api/v3/klines"
    const params = {
      symbol: binanceSymbol,
      interval: binanceInterval,
      limit: 1000,
    }

    const response = await axios.get(url, { params, timeout: 10000 })

    return response.data.map((kline) => ({
      time: Math.floor(kline[0] / 1000), // Convert to seconds
      open: Number.parseFloat(kline[1]),
      high: Number.parseFloat(kline[2]),
      low: Number.parseFloat(kline[3]),
      close: Number.parseFloat(kline[4]),
      volume: Number.parseFloat(kline[5]),
    }))
  }

  convertTimeframe(timeframe) {
    const mapping = {
      "1m": "1m",
      "5m": "5m",
      "15m": "15m",
      "30m": "30m",
      "1h": "1h",
      "4h": "4h",
      "1d": "1d",
    }

    return mapping[timeframe] || "1m"
  }

  generateMockData(symbol, timeframe, limit) {
    console.log(`Generating mock data for ${symbol}:${timeframe}`)

    const data = []
    const now = Math.floor(Date.now() / 1000)
    const intervalSeconds = this.getIntervalSeconds(timeframe)

    let basePrice = 50000 // Starting BTC price
    let currentTime = now - limit * intervalSeconds

    for (let i = 0; i < limit; i++) {
      const volatility = 0.02 // 2% volatility
      const change = (Math.random() - 0.5) * volatility

      const open = basePrice
      const close = open * (1 + change)
      const high = Math.max(open, close) * (1 + Math.random() * 0.01)
      const low = Math.min(open, close) * (1 - Math.random() * 0.01)
      const volume = Math.random() * 100 + 50

      data.push({
        time: currentTime,
        open,
        high,
        low,
        close,
        volume,
      })

      basePrice = close
      currentTime += intervalSeconds
    }

    return data
  }

  getIntervalSeconds(timeframe) {
    const intervals = {
      "1m": 60,
      "5m": 300,
      "15m": 900,
      "30m": 1800,
      "1h": 3600,
      "4h": 14400,
      "1d": 86400,
    }

    return intervals[timeframe] || 60
  }

  clearCache() {
    this.cache.clear()
    console.log("Chart data cache cleared")
  }

  getCacheStats() {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
    }
  }

  clearCacheForSymbol(symbol, timeframe = null) {
    const keysToDelete = []

    for (const key of this.cache.keys()) {
      if (key.startsWith(`${symbol}:`)) {
        if (!timeframe || key.includes(`:${timeframe}:`)) {
          keysToDelete.push(key)
        }
      }
    }

    keysToDelete.forEach((key) => this.cache.delete(key))
    console.log(`Cleared ${keysToDelete.length} cache entries for ${symbol}${timeframe ? ":" + timeframe : ""}`)
  }
}

export default ChartDataService
