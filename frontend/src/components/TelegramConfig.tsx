"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Settings, TestTube, CheckCircle, XCircle, MessageCircle } from "lucide-react"
import telegramBot from "../utils/TelegramBot.ts"


interface TelegramConfigProps {
    isOpen: boolean
    onClose: () => void
}

const TelegramConfig: React.FC<TelegramConfigProps> = ({ isOpen, onClose }) => {
    const [botToken, setBotToken] = useState("7935352401:AAH4zRHhftg-GMxKQLl-v-_BEOD6CXGNyas")
    const [chatId, setChatId] = useState("573654359")
    const [enabled, setEnabled] = useState(true)
    const [isLoading, setIsLoading] = useState(false)
    const [testStatus, setTestStatus] = useState<"idle" | "testing" | "success" | "error">("idle")
    const [errorMessage, setErrorMessage] = useState("")

    // Load existing configuration
    useEffect(() => {
        const config = telegramBot.getConfig()
        setBotToken(config.botToken)
        setChatId(config.chatId)
        setEnabled(config.enabled)
    }, [isOpen])

    const handleSave = () => {
        try {
            telegramBot.configure(botToken, chatId, enabled)
            setTestStatus("idle")
            onClose()
        } catch (error) {
            setErrorMessage("Failed to save configuration")
        }
    }

    const handleTest = async () => {
        if (!botToken || !chatId) {
            setErrorMessage("Please enter both bot token and chat ID")
            return
        }

        setIsLoading(true)
        setTestStatus("testing")
        setErrorMessage("")

        try {
            // Temporarily configure for testing
            telegramBot.configure(botToken, chatId, true)
            await telegramBot.testConnection()
            setTestStatus("success")
        } catch (error) {
            setTestStatus("error")
            setErrorMessage(error instanceof Error ? error.message : "Test failed")
        } finally {
            setIsLoading(false)
        }
    }

    const getTestStatusIcon = () => {
        switch (testStatus) {
            case "testing":
                return <div className="animate-spin w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full" />
            case "success":
                return <CheckCircle className="w-4 h-4 text-green-500" />
            case "error":
                return <XCircle className="w-4 h-4 text-red-500" />
            default:
                return <TestTube className="w-4 h-4" />
        }
    }

    if (!isOpen) return null

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-md mx-4">
                <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
                    <div className="flex items-center space-x-2">
                        <MessageCircle className="w-5 h-5 text-blue-500" />
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Telegram Bot Configuration</h2>
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                        <XCircle className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-6 space-y-4">
                    {/* Instructions */}
                    <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                        <h3 className="text-sm font-medium text-blue-800 dark:text-blue-200 mb-2">Setup Instructions:</h3>
                        <ol className="text-xs text-blue-700 dark:text-blue-300 space-y-1">
                            <li>1. Message @BotFather on Telegram</li>
                            <li>2. Create a new bot with /newbot</li>
                            <li>3. Copy the bot token</li>
                            <li>4. Start a chat with your bot</li>
                            <li>5. Get your chat ID from @userinfobot</li>
                        </ol>
                    </div>

                    {/* Bot Token */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Bot Token</label>
                        <input
                            type="password"
                            value={botToken}
                            onChange={(e) => setBotToken(e.target.value)}
                            placeholder="1234567890:ABCdefGHIjklMNOpqrsTUVwxyz"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                        />
                    </div>

                    {/* Chat ID */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Chat ID</label>
                        <input
                            type="text"
                            value={chatId}
                            onChange={(e) => setChatId(e.target.value)}
                            placeholder="123456789"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                        />
                    </div>

                    {/* Enable Toggle */}
                    <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Enable Notifications</span>
                        <button
                            onClick={() => setEnabled(!enabled)}
                            className={`w-12 h-6 relative rounded-full transition-colors duration-200 ease-in-out ${enabled ? "bg-blue-500" : "bg-gray-400"
                                }`}
                        >
                            <span
                                className={`absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-transform duration-200 ease-in-out ${enabled ? "transform translate-x-6" : ""
                                    }`}
                            />
                        </button>
                    </div>

                    {/* Test Button */}
                    <button
                        onClick={handleTest}
                        disabled={isLoading || !botToken || !chatId}
                        className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
                    >
                        {getTestStatusIcon()}
                        <span>{testStatus === "testing" ? "Testing..." : "Test Connection"}</span>
                    </button>

                    {/* Status Messages */}
                    {testStatus === "success" && (
                        <div className="flex items-center space-x-2 text-green-600 dark:text-green-400 text-sm">
                            <CheckCircle className="w-4 h-4" />
                            <span>Connection successful! Check your Telegram.</span>
                        </div>
                    )}

                    {errorMessage && (
                        <div className="flex items-center space-x-2 text-red-600 dark:text-red-400 text-sm">
                            <XCircle className="w-4 h-4" />
                            <span>{errorMessage}</span>
                        </div>
                    )}

                    {/* Signal Types */}
                    <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg">
                        <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Notification Types:</h3>
                        <ul className="text-xs text-gray-600 dark:text-gray-400 space-y-1">
                            <li>🔮 Predictive signals (early bull/bear detection)</li>
                            <li>🌊 Three-wave reversal patterns</li>
                            <li>💧 Divergence signals (confirmed breakouts)</li>
                            <li>📊 Daily trading summaries</li>
                        </ul>
                    </div>
                </div>

                <div className="flex space-x-3 p-6 border-t border-gray-200 dark:border-gray-700">
                    <button
                        onClick={onClose}
                        className="flex-1 px-4 py-2 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSave}
                        className="flex-1 flex items-center justify-center space-x-2 px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
                    >
                        <Settings className="w-4 h-4" />
                        <span>Save Configuration</span>
                    </button>
                </div>
            </div>
        </div>
    )
}

export default TelegramConfig
