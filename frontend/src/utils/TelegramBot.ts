"use client"

interface TelegramConfig {
    botToken: string
    chatId: string
    enabled: boolean
}

interface TelegramMessage {
    type: "predictive" | "three_wave" | "divergence"
    signal: any
    timestamp: number
    symbol: string
    timeframe: string
}

class TelegramBot {
    private config: TelegramConfig = {
        botToken: "7935352401:AAH4zRHhftg-GMxKQLl-v-_BEOD6CXGNyas",
        chatId: "573654359",
        enabled: true,
    }

    private lastSentSignals = new Set<string>()
    private rateLimitMap = new Map<string, number>()
    private readonly RATE_LIMIT_MS = 30000 // 30 seconds between similar signals

    constructor() {
        this.loadConfig()
    }

    // Load configuration from localStorage
    private loadConfig(): void {
        try {
            const savedConfig = localStorage.getItem("telegram-bot-config")
            if (savedConfig) {
                this.config = { ...this.config, ...JSON.parse(savedConfig) }
            }
        } catch (error) {
            console.error("Failed to load Telegram config:", error)
        }
    }

    // Save configuration to localStorage
    private saveConfig(): void {
        try {
            localStorage.setItem("telegram-bot-config", JSON.stringify(this.config))
        } catch (error) {
            console.error("Failed to save Telegram config:", error)
        }
    }

    // Configure the bot
    configure(botToken: string, chatId: string, enabled = true): void {
        this.config = { botToken, chatId, enabled }
        this.saveConfig()
        //console.log("✅ Telegram bot configured")
    }

    // Get current configuration
    getConfig(): TelegramConfig {
        return { ...this.config }
    }

    // Test the bot connection
    async testConnection(): Promise<boolean> {
        if (!this.config.botToken || !this.config.chatId) {
            throw new Error("Bot token and chat ID are required")
        }

        try {
            const message = `🤖 *Trading Bot Test*\n\n✅ Connection successful!\n⏰ ${new Date().toLocaleString()}`
            await this.sendMessage(message)
            return true
        } catch (error) {
            console.error("Telegram test failed:", error)
            throw error
        }
    }

    // Send a raw message to Telegram
    private async sendMessage(text: string): Promise<void> {
        if (!this.config.enabled || !this.config.botToken || !this.config.chatId) {
            return
        }

        const url = `https://api.telegram.org/bot${this.config.botToken}/sendMessage`

        try {
            const response = await fetch(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    chat_id: this.config.chatId,
                    text: text,
                    parse_mode: "Markdown",
                    disable_web_page_preview: true,
                }),
            })

            if (!response.ok) {
                const errorData = await response.json()
                throw new Error(`Telegram API error: ${errorData.description || response.statusText}`)
            }

            //console.log("📱 Telegram message sent successfully")
        } catch (error) {
            console.error("Failed to send Telegram message:", error)
            throw error
        }
    }

    // Create a unique key for signal deduplication
    private createSignalKey(message: TelegramMessage): string {
        return `${message.type}-${message.signal.type || message.signal.direction}-${Math.floor(message.timestamp / 60000)}`
    }

    // Check if we should send this signal (rate limiting)
    private shouldSendSignal(message: TelegramMessage): boolean {
        const signalKey = this.createSignalKey(message)
        const now = Date.now()

        // Check if we've sent this exact signal recently
        if (this.lastSentSignals.has(signalKey)) {
            return false
        }

        // Check rate limiting
        const lastSent = this.rateLimitMap.get(message.type)
        if (lastSent && now - lastSent < this.RATE_LIMIT_MS) {
            return false
        }

        return true
    }

    // Format predictive signal message
    private formatPredictiveSignal(signal: any, symbol: string, timeframe: string): string {
        const direction = signal.type.includes("bullish") ? "📈 BULLISH" : "📉 BEARISH"
        const stage = signal.stage === "strong_setup" ? "🔥 STRONG" : "⚡ EARLY"
        const confidence = (signal.confidence * 100).toFixed(0)

        return `🔮 *PREDICTIVE SIGNAL*

${direction} ${stage} SETUP
💎 Confidence: *${confidence}%*
📊 Symbol: *${symbol}*
⏱️ Timeframe: *${timeframe}*
🎯 Target: *$${signal.targetPrice?.toFixed(2) || "N/A"}*
🛡️ Stop Loss: *$${signal.stopLoss?.toFixed(2) || "N/A"}*

📈 RSI Momentum: ${signal.momentum.rsiMomentum.toFixed(2)}
📊 Volume Confirmed: ${signal.momentum.volumeConfirmation ? "✅" : "❌"}

⏰ ${new Date().toLocaleString()}`
    }

    // Format three-wave signal message
    private formatThreeWaveSignal(signal: any, symbol: string, timeframe: string): string {
        const direction = signal.type === "bullish_reversal" ? "📈 BULLISH" : "📉 BEARISH"
        const strength = (signal.strength * 100).toFixed(0)

        return `🌊 *THREE-WAVE REVERSAL*

${direction} REVERSAL PATTERN
⚡ Strength: *${strength}%*
📊 Symbol: *${symbol}*
⏱️ Timeframe: *${timeframe}*

📍 Wave Points:
• P1: $${signal.prices[0]?.toFixed(2)} (RSI: ${signal.rsis[0]?.toFixed(1)})
• P2: $${signal.prices[1]?.toFixed(2)} (RSI: ${signal.rsis[1]?.toFixed(1)})
• P3: $${signal.prices[2]?.toFixed(2)} (RSI: ${signal.rsis[2]?.toFixed(1)})

⏰ ${new Date().toLocaleString()}`
    }

    // Format divergence signal message
    private formatDivergenceSignal(signal: any, symbol: string, timeframe: string): string {
        const direction = signal.direction === "bullish" ? "📈 BULLISH" : "📉 BEARISH"
        const event = signal.event === "confirmed_breakout" ? "✅ CONFIRMED" : "⚠️ POTENTIAL"

        return `💧 *DIVERGENCE SIGNAL*

${direction} ${event}
📊 Symbol: *${symbol}*
⏱️ Timeframe: *${timeframe}*
💪 Strength: *${(signal.strength * 100).toFixed(0)}%*

📈 Price: $${signal.price?.toFixed(2)}
📊 RSI: ${signal.rsi?.toFixed(1)}
📈 Volume: ${signal.volume?.toLocaleString()}

⏰ ${new Date().toLocaleString()}`
    }

    // Send signal notification
    async sendSignalNotification(
        type: "predictive" | "three_wave" | "divergence",
        signal: any,
        symbol = "BTC/USD",
        timeframe = "1m",
    ): Promise<void> {
        if (!this.config.enabled) {
            return
        }

        const message: TelegramMessage = {
            type,
            signal,
            timestamp: Date.now(),
            symbol,
            timeframe,
        }

        // Check rate limiting
        if (!this.shouldSendSignal(message)) {
            //console.log(`🚫 Telegram: Rate limited or duplicate signal (${type})`)
            return
        }

        try {
            let formattedMessage: string

            switch (type) {
                case "predictive":
                    formattedMessage = this.formatPredictiveSignal(signal, symbol, timeframe)
                    break
                case "three_wave":
                    formattedMessage = this.formatThreeWaveSignal(signal, symbol, timeframe)
                    break
                case "divergence":
                    formattedMessage = this.formatDivergenceSignal(signal, symbol, timeframe)
                    break
                default:
                    return
            }

            await this.sendMessage(formattedMessage)

            // Update rate limiting
            const signalKey = this.createSignalKey(message)
            this.lastSentSignals.add(signalKey)
            this.rateLimitMap.set(type, Date.now())

            // Clean up old signals (keep only last 100)
            if (this.lastSentSignals.size > 100) {
                const signalsArray = Array.from(this.lastSentSignals)
                this.lastSentSignals.clear()
                signalsArray.slice(-50).forEach((key) => this.lastSentSignals.add(key))
            }

            // console.log(`📱 Telegram: Sent ${type} signal notification`)
        } catch (error) {
            console.error(`Failed to send ${type} signal to Telegram:`, error)
        }
    }

    // Send daily summary
    async sendDailySummary(stats: {
        predictiveSignals: number
        threeWaveSignals: number
        divergenceSignals: number
        successRate?: number
    }): Promise<void> {
        if (!this.config.enabled) return

        const message = `📊 *DAILY TRADING SUMMARY*

🔮 Predictive Signals: *${stats.predictiveSignals}*
🌊 Three-Wave Patterns: *${stats.threeWaveSignals}*
💧 Divergence Signals: *${stats.divergenceSignals}*
${stats.successRate ? `📈 Success Rate: *${stats.successRate.toFixed(1)}%*` : ""}

📅 ${new Date().toLocaleDateString()}
⏰ ${new Date().toLocaleTimeString()}`

        try {
            await this.sendMessage(message)
        } catch (error) {
            console.error("Failed to send daily summary:", error)
        }
    }

    // Disable the bot
    disable(): void {
        this.config.enabled = false
        this.saveConfig()
        //console.log("🚫 Telegram bot disabled")
    }

    // Enable the bot
    enable(): void {
        this.config.enabled = true
        this.saveConfig()
        //console.log("✅ Telegram bot enabled")
    }
}

// Export singleton instance
export const telegramBot = new TelegramBot()
export default telegramBot
