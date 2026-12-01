// Mock Redis client for development
class MockRedisClient {
  constructor() {
    this.data = new Map()
    this.isConnected = false
  }

  async connect() {
    this.isConnected = true
    console.log("📦 Mock Redis client connected")
    return this
  }

  async get(key) {
    return this.data.get(key) || null
  }

  async set(key, value, options = {}) {
    this.data.set(key, value)
    if (options.EX) {
      // Mock expiration - in real implementation this would use setTimeout
      setTimeout(() => {
        this.data.delete(key)
      }, options.EX * 1000)
    }
    return "OK"
  }

  async del(key) {
    return this.data.delete(key) ? 1 : 0
  }

  async quit() {
    this.isConnected = false
    this.data.clear()
    console.log("📦 Mock Redis client disconnected")
    return "OK"
  }

  async ping() {
    return "PONG"
  }
}

const redisClient = new MockRedisClient()

export default redisClient
