import LiquidityStrategy from "./LiquidityStrategy.js"
import ThreeWaveStrategy from "./ThreeWaveStrategy.js"
import PredictiveStrategy from "./PredictiveStrategy.js"
import VolumeStrategy from "./VolumeStrategy.js"
import RSISwingStrategy from "./RSISwingStrategy.js"
import AdvancedPatternStrategy from "./AdvancedPatternStrategy.js"
import DivergenceStrategy from "./DivergenceStrategy.js"

class StrategyManager {
    constructor() {
        // Initialize with empty state - will be set by SignalProcessor
        this.enabledStrategies = {}

        // Initialize strategies with their specific settings
        this.strategies = {
            liquidity: new LiquidityStrategy({}),
            threeWave: new ThreeWaveStrategy({}),
            predictive: new PredictiveStrategy({}),
            volume: new VolumeStrategy({}),
            rsiSwing: new RSISwingStrategy({}),
            advancedPattern: new AdvancedPatternStrategy({}),
            divergence: new DivergenceStrategy({}),
        }

        console.log("🎯 Strategy Manager initialized")
    }

    async generateAllSignals(candles, rsi, atr) {
        const signals = {
            liquidity: [],
            threeWave: [],
            predictive: [],
            volume: [],
            rsiSwing: [],
            advancedPattern: [],
            divergence: [],
        }

        try {
            // Generate liquidity signals
            if (this.enabledStrategies.liquidity) {
                signals.liquidity = this.strategies.liquidity.generateSignals(candles, rsi, atr)
            }

            // Generate three-wave signals
            if (this.enabledStrategies.threeWave) {
                signals.threeWave = this.strategies.threeWave.generateSignals(candles, rsi)
            }

            // Generate predictive signals
            if (this.enabledStrategies.predictive) {
                signals.predictive = this.strategies.predictive.generateSignals(candles, rsi)
            }

            // Generate volume signals
            if (this.enabledStrategies.volume) {
                signals.volume = this.strategies.volume.generateSignals(candles)
            }

            // Generate RSI swing signals
            if (this.enabledStrategies.rsiSwing) {
                signals.rsiSwing = this.strategies.rsiSwing.generateSignals(candles, rsi)
            }

            // Generate advanced pattern signals
            if (this.enabledStrategies.advancedPattern) {
                signals.advancedPattern = this.strategies.advancedPattern.generateSignals(candles, rsi, atr)
            }

            // Generate divergence signals
            if (this.enabledStrategies.divergence) {
                signals.divergence = this.strategies.divergence.generateSignals(candles, rsi)
            }

            const totalSignals = Object.values(signals).reduce((sum, arr) => sum + arr.length, 0)
            console.log(`✅ Total signals generated: ${totalSignals}`)
        } catch (error) {
            console.error("❌ Error generating signals:", error)
        }

        return signals
    }

    // Add this method after generateAllSignals
    async generateEnabledSignals(candles, rsi, atr) {
        const signals = {
            liquidity: [],
            threeWave: [],
            predictive: [],
            volume: [],
            rsiSwing: [],
            advancedPattern: [],
            divergence: [],
        }

        try {
            const currentCandleTime = candles.length > 0 ? candles[candles.length - 1].time : Date.now() / 1000

            // Only generate signals for enabled strategies
            if (this.enabledStrategies.liquidity) {
                console.log("💧 Generating liquidity signals...")
                const liquiditySignals = this.strategies.liquidity.generateSignals(candles, rsi, atr)
                signals.liquidity = liquiditySignals.map((signal) => ({
                    ...signal,
                    candleTime: signal.time || currentCandleTime, // Ensure candle time reference
                    timestamp: Date.now(),
                }))
                console.log(`💧 Generated ${signals.liquidity.length} liquidity signals`)
            }

            if (this.enabledStrategies.threeWave) {
                console.log("🌊 Generating three-wave signals...")
                const threeWaveSignals = this.strategies.threeWave.generateSignals(candles, rsi)
                signals.threeWave = threeWaveSignals.map((signal) => ({
                    ...signal,
                    candleTime: signal.time || currentCandleTime,
                    timestamp: Date.now(),
                }))
                console.log(`🌊 Generated ${signals.threeWave.length} three-wave signals`)
            }

            if (this.enabledStrategies.predictive) {
                console.log("🔮 Generating predictive signals...")
                const predictiveSignals = this.strategies.predictive.generateSignals(candles, rsi)
                signals.predictive = predictiveSignals.map((signal) => ({
                    ...signal,
                    candleTime: signal.time || currentCandleTime,
                    timestamp: Date.now(),
                }))
                console.log(`🔮 Generated ${signals.predictive.length} predictive signals`)
            }

            if (this.enabledStrategies.volume) {
                console.log("📈 Generating volume signals...")
                const volumeSignals = this.strategies.volume.generateSignals(candles)
                signals.volume = volumeSignals.map((signal) => ({
                    ...signal,
                    candleTime: signal.time || currentCandleTime,
                    timestamp: Date.now(),
                }))
                console.log(`📈 Generated ${signals.volume.length} volume signals`)
            }

            if (this.enabledStrategies.rsiSwing) {
                console.log("📊 Generating RSI swing signals...")
                const rsiSwingSignals = this.strategies.rsiSwing.generateSignals(candles, rsi)
                signals.rsiSwing = rsiSwingSignals.map((signal) => ({
                    ...signal,
                    candleTime: signal.time || currentCandleTime,
                    timestamp: Date.now(),
                }))
                console.log(`📊 Generated ${signals.rsiSwing.length} RSI swing signals`)
            }

            if (this.enabledStrategies.advancedPattern) {
                console.log("🔬 Generating advanced pattern signals...")
                const advancedSignals = this.strategies.advancedPattern.generateSignals(candles, rsi, atr)
                signals.advancedPattern = advancedSignals.map((signal) => ({
                    ...signal,
                    candleTime: signal.time || currentCandleTime,
                    timestamp: Date.now(),
                }))
                console.log(`🔬 Generated ${signals.advancedPattern.length} advanced pattern signals`)
            }

            if (this.enabledStrategies.divergence) {
                console.log("📈 Generating divergence signals...")
                const divergenceSignals = this.strategies.divergence.generateSignals(candles, rsi)
                signals.divergence = divergenceSignals.map((signal) => ({
                    ...signal,
                    candleTime: signal.time || currentCandleTime,
                    timestamp: Date.now(),
                }))
                console.log(`📈 Generated ${signals.divergence.length} divergence signals`)
            }

            const totalSignals = Object.values(signals).reduce((sum, arr) => sum + arr.length, 0)
            const enabledCount = Object.values(this.enabledStrategies).filter(Boolean).length
            console.log(`✅ Generated ${totalSignals} signals from ${enabledCount} enabled strategies`)
        } catch (error) {
            console.error("❌ Error generating enabled signals:", error)
        }

        return signals
    }

    // Add method to get count of enabled strategies
    getEnabledStrategyCount() {
        return Object.values(this.enabledStrategies).filter(Boolean).length
    }

    // Add method to get list of enabled strategy names
    getEnabledStrategyNames() {
        return Object.keys(this.enabledStrategies).filter((key) => this.enabledStrategies[key])
    }

    updateStrategySettings(strategyName, settings) {
        if (this.strategies[strategyName]) {
            this.strategies[strategyName].updateSettings(settings)
            console.log(`🔧 Updated ${strategyName} strategy settings`)
        }
    }

    updateEnabledStrategies(enabledStrategies) {
        // Only update known strategies
        const validStrategies = [
            "liquidity",
            "threeWave",
            "predictive",
            "volume",
            "rsiSwing",
            "advancedPattern",
            "divergence"
        ]

        // Start with current state to preserve existing values
        const newState = { ...this.enabledStrategies }

        // Update only provided strategies
        validStrategies.forEach(strategy => {
            if (enabledStrategies.hasOwnProperty(strategy)) {
                newState[strategy] = Boolean(enabledStrategies[strategy])
            }
        })

        this.enabledStrategies = newState

        console.log("🎯 StrategyManager: Updated enabled strategies:", this.enabledStrategies)

        // Verify the update
        const enabledCount = Object.values(this.enabledStrategies).filter(Boolean).length
        console.log(`📊 StrategyManager: ${enabledCount}/${validStrategies.length} strategies enabled`)
    }

    // Add this method after updateEnabledStrategies
    getEnabledStrategiesState() {
        return {
            ...this.enabledStrategies,
            _timestamp: Date.now(),
            _enabledCount: Object.values(this.enabledStrategies).filter(Boolean).length,
        }
    }

    getEnabledStrategies() {
        return this.enabledStrategies
    }

    getAllSettings() {
        return {
            enabledStrategies: this.enabledStrategies,
            strategySettings: {
                liquidity: this.strategies.liquidity.settings,
                threeWave: this.strategies.threeWave.settings,
                predictive: this.strategies.predictive.settings,
                volume: this.strategies.volume.settings,
                rsiSwing: this.strategies.rsiSwing.settings,
                advancedPattern: this.strategies.advancedPattern.settings,
                divergence: this.strategies.divergence.settings,
            },
        }
    }

    // Get strategy statistics
    getStrategyStatistics() {
        const stats = {}

        Object.keys(this.strategies).forEach((strategyName) => {
            stats[strategyName] = {
                enabled: this.enabledStrategies[strategyName],
                settings: this.strategies[strategyName].settings,
                lastUpdate: new Date().toISOString(),
            }
        })

        return stats
    }

    // Validate strategy configuration
    validateConfiguration() {
        const issues = []

        Object.keys(this.strategies).forEach((strategyName) => {
            const strategy = this.strategies[strategyName]
            if (!strategy.generateSignals || typeof strategy.generateSignals !== "function") {
                issues.push(`Strategy ${strategyName} missing generateSignals method`)
            }
            if (!strategy.updateSettings || typeof strategy.updateSettings !== "function") {
                issues.push(`Strategy ${strategyName} missing updateSettings method`)
            }
        })

        return {
            isValid: issues.length === 0,
            issues,
        }
    }
}

export default StrategyManager
