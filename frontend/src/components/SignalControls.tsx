"use client"

import type React from "react"
import { useState, useRef, useEffect } from "react"
import { ChevronDownIcon, AdjustmentsHorizontalIcon, PlayIcon } from "@heroicons/react/24/outline"

interface SignalControlsProps {
    signalSettings: {
        showLiquidity: boolean
        showThreeWave: boolean
        showPredictive: boolean
        showRsiSwing: boolean
        showVolume: boolean
        showAdvancedPattern: boolean
        showDivergence: boolean
    }
    onSignalSettingsChange: (settings: any) => void
    signalStats: {
        liquidity: number
        threeWave: number
        predictive: number
        rsiSwing: number
        volume: number
        advancedPattern: number
        divergence: number
    }
    currentTimeFrame: TimeFrame
    wsRef: React.RefObject<WebSocket | null>
}

type TimeFrame = "1m" | "5m" | "15m" | "30m" | "1h" | "4h" | "1d"

const SignalControls: React.FC<SignalControlsProps> = ({
    signalSettings,
    onSignalSettingsChange,
    signalStats,
    currentTimeFrame,
    wsRef,
}) => {
    const [isOpen, setIsOpen] = useState(false)
    const [isUpdating, setIsUpdating] = useState(false)
    const [isProcessing, setIsProcessing] = useState(false)
    const [pendingToggles, setPendingToggles] = useState<Set<string>>(new Set())
    const dropdownRef = useRef<HTMLDivElement>(null)

    // Get API base URL from environment or use default
    const API_BASE_URL = process.env.REACT_APP_API_URL || `http://${window.location.hostname}:5000`

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false)
            }
        }

        document.addEventListener("mousedown", handleClickOutside)
        return () => {
            document.removeEventListener("mousedown", handleClickOutside)
        }
    }, [])

    // Simplified WebSocket message handling - only handle errors
    useEffect(() => {
        const handleWebSocketMessage = (event: MessageEvent) => {
            try {
                const message = JSON.parse(event.data)

                if (message.type === "strategy_toggle_success") {
                    const { strategy } = message.data
                    console.log(`✅ Strategy toggle confirmed: ${strategy}`)

                    // Just remove from pending - don't change state
                    const strategyMap: { [key: string]: string } = {
                        liquidity: "showLiquidity",
                        threeWave: "showThreeWave",
                        predictive: "showPredictive",
                        rsiSwing: "showRsiSwing",
                        volume: "showVolume",
                        advancedPattern: "showAdvancedPattern",
                        divergence: "showDivergence",
                    }

                    const frontendName = strategyMap[strategy]
                    if (frontendName) {
                        setPendingToggles((prev) => {
                            const newSet = new Set(prev)
                            newSet.delete(frontendName)
                            return newSet
                        })
                    }
                }

                if (message.type === "strategy_toggle_error") {
                    const { strategy, error } = message.data
                    console.error(`❌ Strategy toggle error: ${strategy} - ${error}`)

                    // Map backend strategy name to frontend
                    const strategyMap: { [key: string]: string } = {
                        liquidity: "showLiquidity",
                        threeWave: "showThreeWave",
                        predictive: "showPredictive",
                        rsiSwing: "showRsiSwing",
                        volume: "showVolume",
                        advancedPattern: "showAdvancedPattern",
                        divergence: "showDivergence",
                    }

                    const frontendName = strategyMap[strategy]
                    if (frontendName) {
                        // Revert the frontend state on error
                        const newSettings = { ...signalSettings }
                        newSettings[frontendName as keyof typeof newSettings] =
                            !newSettings[frontendName as keyof typeof newSettings]
                        onSignalSettingsChange(newSettings)

                        // Remove from pending
                        setPendingToggles((prev) => {
                            const newSet = new Set(prev)
                            newSet.delete(frontendName)
                            return newSet
                        })
                    }

                    alert(`Failed to toggle ${strategy} strategy: ${error}`)
                }
            } catch (error) {
                // Ignore non-JSON messages
            }
        }

        if (wsRef.current) {
            wsRef.current.addEventListener("message", handleWebSocketMessage)
            return () => {
                if (wsRef.current) {
                    wsRef.current.removeEventListener("message", handleWebSocketMessage)
                }
            }
        }
    }, [wsRef.current, signalSettings, onSignalSettingsChange])

    // Manual signal processing trigger
    const triggerSignalProcessing = async () => {
        try {
            setIsProcessing(true)
            console.log("🔄 Manually triggering signal processing for", currentTimeFrame)

            const response = await fetch(`${API_BASE_URL}/api/signals/process`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    symbol: "BINANCE:BTCUSDT",
                    timeframe: currentTimeFrame,
                }),
            })

            const result = await response.json()

            if (result.success) {
                console.log("✅ Signal processing completed:", result)

                // Request fresh signals via WebSocket after a short delay
                setTimeout(() => {
                    if (wsRef.current?.readyState === WebSocket.OPEN) {
                        wsRef.current.send(
                            JSON.stringify({
                                type: "request_signals",
                                timeframe: currentTimeFrame,
                            }),
                        )
                        console.log("📊 Requested fresh signals after manual processing")
                    }
                }, 500)
            } else {
                console.error("❌ Signal processing failed:", result.error)
            }
        } catch (error) {
            console.error("❌ Error triggering signal processing:", error)
        } finally {
            setIsProcessing(false)
        }
    }

    // FIXED: Simple toggle that uses backend response as source of truth
    const handleToggle = async (signalType: string) => {
        const currentValue = signalSettings[signalType as keyof typeof signalSettings]
        //debugger
        const newValue = !currentValue

        // Prevent multiple simultaneous toggles
        if (pendingToggles.has(signalType)) {
            console.log(`⚠️ Strategy ${signalType} toggle already in progress, skipping`)
            return
        }

        // Map frontend setting names to backend strategy names
        const strategyMap: { [key: string]: string } = {
            showLiquidity: "liquidity",
            showThreeWave: "threeWave",
            showPredictive: "predictive",
            showRsiSwing: "rsiSwing",
            showVolume: "volume",
            showAdvancedPattern: "advancedPattern",
            showDivergence: "divergence",
        }

        const strategyName = strategyMap[signalType]
        if (!strategyName) return

        console.log(`🎯 Toggling ${strategyName}: ${currentValue} -> ${newValue}`)

        // Add to pending
        setPendingToggles((prev) => new Set(prev).add(signalType))

        try {
            // Send to backend - NO optimistic update
            const response = await fetch(`${API_BASE_URL}/api/strategies/toggle`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    strategy: strategyName,
                    enabled: newValue,
                    symbol: "BINANCE:BTCUSDT",
                    timeframe: currentTimeFrame,
                    forceReprocess: true,
                }),
            })

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`)
            }

            const result = await response.json()

            if (!result.success) {
                throw new Error(result.error || "Strategy toggle failed")
            }

            console.log(`✅ Backend confirmed strategy toggle: ${strategyName} = ${newValue}`)

            // Use backend's response as source of truth
            const backendStrategies = result.enabledStrategies

            // Map backend state to frontend settings
            const newSettings = {
                showLiquidity: backendStrategies.liquidity || false,
                showThreeWave: backendStrategies.threeWave || false,
                showPredictive: backendStrategies.predictive || false,
                showRsiSwing: backendStrategies.rsiSwing || false,
                showVolume: backendStrategies.volume || false,
                showAdvancedPattern: backendStrategies.advancedPattern || false,
                showDivergence: backendStrategies.divergence || false,
            }


            onSignalSettingsChange(newSettings)
            console.log(`🔄 Updated frontend from backend response:`, newSettings)

            // Send WebSocket message
            if (wsRef.current?.readyState === WebSocket.OPEN) {
                wsRef.current.send(
                    JSON.stringify({
                        type: "toggle_strategy",
                        strategy: strategyName,
                        enabled: newValue,
                        timeframe: currentTimeFrame,
                    }),
                )

                // Request fresh signals
                setTimeout(() => {
                    if (wsRef.current?.readyState === WebSocket.OPEN) {
                        wsRef.current.send(
                            JSON.stringify({
                                type: "request_signals",
                                timeframe: currentTimeFrame,
                            }),
                        )
                        console.log(`📊 Requested signals refresh after ${strategyName} toggle`)
                    }
                }, 1000)
            }
        } catch (error) {
            console.error(`❌ Error toggling ${signalType} strategy:`, error)
            alert(`Failed to ${newValue ? "enable" : "disable"} ${strategyName} strategy. Please try again.`)
        } finally {
            // Remove from pending
            setTimeout(() => {
                setPendingToggles((prev) => {
                    const newSet = new Set(prev)
                    newSet.delete(signalType)
                    return newSet
                })
            }, 500)
        }
    }

    const handleEnableAll = async () => {
        if (isUpdating) return

        setIsUpdating(true)
        console.log("🎯 Enabling all strategies for", currentTimeFrame)

        try {
            const backendStrategies = {
                liquidity: true,
                threeWave: true,
                predictive: true,
                rsiSwing: true,
                volume: true,
                advancedPattern: true,
                divergence: true,
            }

            const response = await fetch(`${API_BASE_URL}/api/strategies/update`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    enabledStrategies: backendStrategies,
                    symbol: "BINANCE:BTCUSDT",
                    timeframe: currentTimeFrame,
                    forceReprocess: true,
                }),
            })

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`)
            }

            const result = await response.json()

            if (!result.success) {
                throw new Error(result.error || "Failed to enable all strategies")
            }

            console.log("✅ Backend confirmed: All strategies enabled successfully")

            // Use backend's response as source of truth
            const responseStrategies = result.enabledStrategies
            const allEnabled = {
                showLiquidity: responseStrategies.liquidity || false,
                showThreeWave: responseStrategies.threeWave || false,
                showPredictive: responseStrategies.predictive || false,
                showRsiSwing: responseStrategies.rsiSwing || false,
                showVolume: responseStrategies.volume || false,
                showAdvancedPattern: responseStrategies.advancedPattern || false,
                showDivergence: responseStrategies.divergence || false,
            }
            onSignalSettingsChange(allEnabled)

            // Request fresh signals
            setTimeout(() => {
                if (wsRef.current?.readyState === WebSocket.OPEN) {
                    wsRef.current.send(
                        JSON.stringify({
                            type: "request_signals",
                            timeframe: currentTimeFrame,
                        }),
                    )
                }
            }, 1000)
        } catch (error) {
            console.error("❌ Error enabling all strategies:", error)
            alert("Failed to enable all strategies. Please try again.")
        } finally {
            setIsUpdating(false)
        }
    }

    const handleDisableAll = async () => {
        if (isUpdating) return

        setIsUpdating(true)
        console.log("🎯 Disabling all strategies for", currentTimeFrame)

        try {
            const backendStrategies = {
                liquidity: false,
                threeWave: false,
                predictive: false,
                rsiSwing: false,
                volume: false,
                advancedPattern: false,
                divergence: false,
            }

            const response = await fetch(`${API_BASE_URL}/api/strategies/update`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    enabledStrategies: backendStrategies,
                    symbol: "BINANCE:BTCUSDT",
                    timeframe: currentTimeFrame,
                    forceReprocess: true,
                }),
            })

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`)
            }

            const result = await response.json()

            if (!result.success) {
                throw new Error(result.error || "Failed to disable all strategies")
            }

            console.log("✅ Backend confirmed: All strategies disabled successfully")

            // Use backend's response as source of truth
            const responseStrategies = result.enabledStrategies
            const allDisabled = {
                showLiquidity: responseStrategies.liquidity || false,
                showThreeWave: responseStrategies.threeWave || false,
                showPredictive: responseStrategies.predictive || false,
                showRsiSwing: responseStrategies.rsiSwing || false,
                showVolume: responseStrategies.volume || false,
                showAdvancedPattern: responseStrategies.advancedPattern || false,
                showDivergence: responseStrategies.divergence || false,
            }
            onSignalSettingsChange(allDisabled)
        } catch (error) {
            console.error("❌ Error disabling all strategies:", error)
            alert("Failed to disable all strategies. Please try again.")
        } finally {
            setIsUpdating(false)
        }
    }

    const signalOptions = [
        {
            key: "showLiquidity",
            label: "💧 Liquidity Signals",
            description: "Swing breakouts and liquidity grabs",
            count: signalStats.liquidity,
            color: "text-green-600 dark:text-green-400",
        },
        {
            key: "showThreeWave",
            label: "🌊 Three-Wave Signals",
            description: "Divergence patterns and reversals",
            count: signalStats.threeWave,
            color: "text-blue-600 dark:text-blue-400",
        },
        {
            key: "showPredictive",
            label: "🔮 Predictive Signals",
            description: "Early setup detection",
            count: signalStats.predictive,
            color: "text-yellow-600 dark:text-yellow-400",
        },
        {
            key: "showRsiSwing",
            label: "📊 RSI Swing Signals",
            description: "Equal highs/lows analysis",
            count: signalStats.rsiSwing,
            color: "text-teal-600 dark:text-teal-400",
        },
        {
            key: "showVolume",
            label: "📈 Volume Signals",
            description: "Volume spikes and order blocks",
            count: signalStats.volume,
            color: "text-purple-600 dark:text-purple-400",
        },
        {
            key: "showAdvancedPattern",
            label: "🔬 Advanced Patterns",
            description: "Triple lows and FVG analysis",
            count: signalStats.advancedPattern,
            color: "text-violet-600 dark:text-violet-400",
        },
        {
            key: "showDivergence",
            label: "📈 Divergence Signals",
            description: "Price-RSI divergence detection",
            count: signalStats.divergence,
            color: "text-pink-600 dark:text-pink-400",
        },
    ]

    const totalActiveSignals = Object.values(signalSettings).filter(Boolean).length
    const totalSignals = Object.values(signalStats).reduce((sum, count) => sum + count, 0)

    return (
        <div className="flex items-center space-x-2">
            {/* Manual Processing Button */}
            <button
                onClick={triggerSignalProcessing}
                disabled={isProcessing}
                className={`flex items-center space-x-1 px-2 py-2 bg-blue-600 text-white rounded-lg shadow-sm hover:bg-blue-700 transition-colors duration-200 ${isProcessing ? "opacity-50 cursor-not-allowed" : ""
                    }`}
                title="Manually trigger signal processing"
            >
                <PlayIcon className={`w-4 h-4 ${isProcessing ? "animate-spin" : ""}`} />
                {isProcessing && <span className="text-xs">Processing...</span>}
            </button>

            {/* Manual Refresh Button */}
            <button
                onClick={() => {
                    if (wsRef.current?.readyState === WebSocket.OPEN) {
                        wsRef.current.send(
                            JSON.stringify({
                                type: "request_signals",
                                timeframe: currentTimeFrame,
                            }),
                        )
                        console.log("🔄 Manual signal refresh requested for", currentTimeFrame)
                    }
                }}
                className="flex items-center space-x-1 px-2 py-2 bg-green-600 text-white rounded-lg shadow-sm hover:bg-green-700 transition-colors duration-200"
                title="Refresh signals"
            >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                    />
                </svg>
            </button>

            {/* Strategy Controls Dropdown */}
            <div className="relative" ref={dropdownRef}>
                <button
                    onClick={() => setIsOpen(!isOpen)}
                    disabled={isUpdating}
                    className={`flex items-center space-x-2 px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200 ${isUpdating ? "opacity-50 cursor-not-allowed" : ""
                        }`}
                >
                    <AdjustmentsHorizontalIcon className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        {isUpdating ? "Updating..." : `Signals (${totalActiveSignals}/7)`}
                    </span>
                    {totalSignals > 0 && (
                        <span className="px-2 py-1 text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded-full">
                            {totalSignals}
                        </span>
                    )}
                    <ChevronDownIcon
                        className={`w-4 h-4 text-gray-600 dark:text-gray-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""
                            }`}
                    />
                </button>

                {isOpen && (
                    <div className="absolute top-full left-0 mt-2 w-80 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg z-50">
                        <div className="p-3 border-b border-gray-200 dark:border-gray-700">
                            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                                Signal Controls - {currentTimeFrame}
                            </h3>
                            <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                                Toggle signal types to show/hide on chart
                                {isUpdating && <span className="text-blue-600 dark:text-blue-400"> (Updating backend...)</span>}
                            </p>
                        </div>

                        <div className="p-2 space-y-1">
                            {signalOptions.map((option) => {
                                const isPending = pendingToggles.has(option.key)
                                const isChecked = signalSettings[option.key as keyof typeof signalSettings]

                                return (
                                    <label
                                        key={option.key}
                                        className={`flex items-center justify-between p-2 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors duration-150 ${isUpdating || isPending ? "opacity-50" : ""
                                            }`}
                                    >
                                        <div className="flex items-center space-x-3">
                                            <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={() => handleToggle(option.key)}
                                                disabled={isUpdating || isPending}
                                                className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                                            />
                                            <div className="flex-1">
                                                <div className={`text-sm font-medium ${option.color}`}>
                                                    {option.label}
                                                    {isPending && <span className="ml-2 text-xs text-orange-500">(updating...)</span>}
                                                </div>
                                                <div className="text-xs text-gray-500 dark:text-gray-400">{option.description}</div>
                                            </div>
                                        </div>
                                        <div className="flex items-center space-x-2">
                                            {option.count > 0 && (
                                                <span className="px-2 py-1 text-xs bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-full">
                                                    {option.count}
                                                </span>
                                            )}
                                            <div
                                                className={`w-3 h-3 rounded-full ${isChecked ? "bg-green-500" : "bg-gray-300 dark:bg-gray-600"
                                                    }`}
                                            />
                                        </div>
                                    </label>
                                )
                            })}
                        </div>

                        <div className="p-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-750">
                            <div className="flex justify-between items-center">
                                <span className="text-xs text-gray-600 dark:text-gray-400">Total Active Signals:</span>
                                <span className="text-sm font-semibold text-gray-900 dark:text-white">{totalSignals}</span>
                            </div>
                            <div className="flex justify-between items-center mt-1">
                                <span className="text-xs text-gray-600 dark:text-gray-400">Enabled Types:</span>
                                <span className="text-sm font-semibold text-gray-900 dark:text-white">{totalActiveSignals}/7</span>
                            </div>
                        </div>

                        <div className="p-2 border-t border-gray-200 dark:border-gray-700">
                            <div className="flex space-x-2">
                                <button
                                    onClick={handleEnableAll}
                                    disabled={isUpdating}
                                    className={`flex-1 px-3 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors duration-150 ${isUpdating ? "opacity-50 cursor-not-allowed" : ""
                                        }`}
                                >
                                    Enable All
                                </button>
                                <button
                                    onClick={handleDisableAll}
                                    disabled={isUpdating}
                                    className={`flex-1 px-3 py-1 text-xs bg-gray-600 text-white rounded hover:bg-gray-700 transition-colors duration-150 ${isUpdating ? "opacity-50 cursor-not-allowed" : ""
                                        }`}
                                >
                                    Disable All
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}

export default SignalControls
