"use client"

import type React from "react"
import { useState, useEffect } from "react"

interface StrategyDebuggerProps {
    currentTimeFrame: string
    wsRef: React.RefObject<WebSocket | null>
}

const StrategyDebugger: React.FC<StrategyDebuggerProps> = ({ currentTimeFrame, wsRef }) => {
    const [logs, setLogs] = useState<string[]>([])
    const [backendStrategies, setBackendStrategies] = useState<any>({})
    const [frontendStrategies, setFrontendStrategies] = useState<any>({})
    const [isDebugging, setIsDebugging] = useState(false)

    const API_BASE_URL = process.env.REACT_APP_API_URL || `http://${window.location.hostname}:5000`

    const addLog = (message: string) => {
        const timestamp = new Date().toLocaleTimeString()
        setLogs((prev) => [`[${timestamp}] ${message}`, ...prev.slice(0, 49)]) // Keep last 50 logs
    }

    // Monitor WebSocket messages
    useEffect(() => {
        const handleWebSocketMessage = (event: MessageEvent) => {
            try {
                const message = JSON.parse(event.data)
                addLog(`📨 WS: ${message.type} - ${JSON.stringify(message.data).substring(0, 100)}...`)

                if (message.type === "strategy_toggle_success") {
                    addLog(`✅ WS: Strategy ${message.data.strategy} = ${message.data.enabled}`)
                }

                if (message.type === "strategy_toggle_error") {
                    addLog(`❌ WS: Strategy error - ${message.data.error}`)
                }

                if (message.type === "signals") {
                    addLog(`📊 WS: Signals received - ${message.data.stats?.totalSignals || 0} total`)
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
    }, [wsRef.current])

    // Fetch backend strategies
    const fetchBackendStrategies = async () => {
        try {
            addLog("🔍 Fetching backend strategies...")
            const response = await fetch(`${API_BASE_URL}/api/strategies`)
            const result = await response.json()

            if (result.success) {
                setBackendStrategies(result.enabledStrategies)
                addLog(`📊 Backend strategies: ${JSON.stringify(result.enabledStrategies)}`)
            } else {
                addLog(`❌ Failed to fetch backend strategies: ${result.error}`)
            }
        } catch (error) {
            addLog(`❌ Error fetching backend strategies: ${error}`)
        }
    }

    // Test strategy toggle
    const testStrategyToggle = async (strategy: string, enabled: boolean) => {
        try {
            addLog(`🎯 Testing ${strategy} toggle: ${enabled}`)

            const response = await fetch(`${API_BASE_URL}/api/strategies/toggle`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    strategy,
                    enabled,
                    symbol: "BINANCE:BTCUSDT",
                    timeframe: currentTimeFrame,
                    forceReprocess: true,
                }),
            })

            const result = await response.json()

            if (result.success) {
                addLog(`✅ API: Strategy toggle successful - ${strategy} = ${enabled}`)
                addLog(`📊 API: Total signals: ${result.totalSignals}`)
                setBackendStrategies(result.enabledStrategies)
            } else {
                addLog(`❌ API: Strategy toggle failed - ${result.error}`)
            }
        } catch (error) {
            addLog(`❌ Error testing strategy toggle: ${error}`)
        }
    }

    // Test WebSocket strategy toggle
    const testWebSocketToggle = (strategy: string, enabled: boolean) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            addLog(`📡 Testing WebSocket toggle: ${strategy} = ${enabled}`)
            wsRef.current.send(
                JSON.stringify({
                    type: "toggle_strategy",
                    strategy,
                    enabled,
                    timeframe: currentTimeFrame,
                }),
            )
        } else {
            addLog(`❌ WebSocket not connected`)
        }
    }

    // Request signals
    const requestSignals = () => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            addLog(`📊 Requesting signals for ${currentTimeFrame}`)
            wsRef.current.send(
                JSON.stringify({
                    type: "request_signals",
                    timeframe: currentTimeFrame,
                }),
            )
        } else {
            addLog(`❌ WebSocket not connected`)
        }
    }

    // Clear logs
    const clearLogs = () => {
        setLogs([])
        addLog("🧹 Logs cleared")
    }

    if (!isDebugging) {
        return (
            <div className="fixed bottom-4 right-4 z-50">
                <button
                    onClick={() => setIsDebugging(true)}
                    className="px-3 py-2 bg-red-600 text-white rounded-lg shadow-lg hover:bg-red-700 transition-colors"
                >
                    🐛 Debug
                </button>
            </div>
        )
    }

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-4xl h-3/4 flex flex-col">
                {/* Header */}
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Strategy Debugger</h2>
                    <button
                        onClick={() => setIsDebugging(false)}
                        className="px-3 py-1 bg-gray-600 text-white rounded hover:bg-gray-700 transition-colors"
                    >
                        Close
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 p-4 overflow-hidden flex gap-4">
                    {/* Controls */}
                    <div className="w-1/3 space-y-4">
                        <div>
                            <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Controls</h3>
                            <div className="space-y-2">
                                <button
                                    onClick={fetchBackendStrategies}
                                    className="w-full px-3 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors text-sm"
                                >
                                    Fetch Backend Strategies
                                </button>
                                <button
                                    onClick={requestSignals}
                                    className="w-full px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition-colors text-sm"
                                >
                                    Request Signals
                                </button>
                                <button
                                    onClick={clearLogs}
                                    className="w-full px-3 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 transition-colors text-sm"
                                >
                                    Clear Logs
                                </button>
                            </div>
                        </div>

                        <div>
                            <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Test API Toggles</h3>
                            <div className="space-y-1">
                                {["liquidity", "threeWave", "predictive", "rsiSwing", "volume", "advancedPattern", "divergence"].map(
                                    (strategy) => (
                                        <div key={strategy} className="flex gap-1">
                                            <button
                                                onClick={() => testStrategyToggle(strategy, true)}
                                                className="flex-1 px-2 py-1 bg-green-600 text-white rounded hover:bg-green-700 transition-colors text-xs"
                                            >
                                                {strategy} ON
                                            </button>
                                            <button
                                                onClick={() => testStrategyToggle(strategy, false)}
                                                className="flex-1 px-2 py-1 bg-red-600 text-white rounded hover:bg-red-700 transition-colors text-xs"
                                            >
                                                {strategy} OFF
                                            </button>
                                        </div>
                                    ),
                                )}
                            </div>
                        </div>

                        <div>
                            <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Test WS Toggles</h3>
                            <div className="space-y-1">
                                {["liquidity", "threeWave", "predictive"].map((strategy) => (
                                    <div key={strategy} className="flex gap-1">
                                        <button
                                            onClick={() => testWebSocketToggle(strategy, true)}
                                            className="flex-1 px-2 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors text-xs"
                                        >
                                            {strategy} ON
                                        </button>
                                        <button
                                            onClick={() => testWebSocketToggle(strategy, false)}
                                            className="flex-1 px-2 py-1 bg-purple-600 text-white rounded hover:bg-purple-700 transition-colors text-xs"
                                        >
                                            {strategy} OFF
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Status */}
                    <div className="w-1/3 space-y-4">
                        <div>
                            <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Backend Strategies</h3>
                            <div className="bg-gray-100 dark:bg-gray-700 p-2 rounded text-xs">
                                <pre>{JSON.stringify(backendStrategies, null, 2)}</pre>
                            </div>
                        </div>

                        <div>
                            <h3 className="font-semibold text-gray-900 dark:text-white mb-2">WebSocket Status</h3>
                            <div className="text-sm">
                                <div
                                    className={`inline-block w-3 h-3 rounded-full mr-2 ${wsRef.current?.readyState === WebSocket.OPEN ? "bg-green-500" : "bg-red-500"
                                        }`}
                                />
                                {wsRef.current?.readyState === WebSocket.OPEN ? "Connected" : "Disconnected"}
                            </div>
                        </div>

                        <div>
                            <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Current Timeframe</h3>
                            <div className="text-sm font-mono">{currentTimeFrame}</div>
                        </div>
                    </div>

                    {/* Logs */}
                    <div className="w-1/3">
                        <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Debug Logs</h3>
                        <div className="bg-gray-100 dark:bg-gray-700 p-2 rounded h-full overflow-y-auto">
                            <div className="space-y-1">
                                {logs.map((log, index) => (
                                    <div key={index} className="text-xs font-mono text-gray-800 dark:text-gray-200">
                                        {log}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default StrategyDebugger
