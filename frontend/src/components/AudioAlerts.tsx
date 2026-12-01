"use client"

import type React from "react"
import { useState, useRef, useEffect } from "react"
import { Volume2, VolumeX, Bell } from "lucide-react"

interface AudioAlertsProps {
    isEnabled: boolean
    setIsEnabled: (enabled: boolean) => void
    volume: number
    setVolume: (volume: number) => void
    lastAlertTime: number | null
    alertType: "bullish" | "bearish" | "bullish_3wave" | "bearish_3wave" | "predictive_setup" | null
}

const AudioAlerts: React.FC<AudioAlertsProps> = ({
    isEnabled,
    setIsEnabled,
    volume,
    setVolume,
    lastAlertTime,
    alertType,
}) => {
    const [isOpen, setIsOpen] = useState(false)
    const [isAnimating, setIsAnimating] = useState(false)
    const containerRef = useRef<HTMLDivElement>(null)
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

    // Animation effect when alert happens
    useEffect(() => {
        if (lastAlertTime) {
            setIsAnimating(true)
            const timer = setTimeout(() => {
                setIsAnimating(false)
            }, 1000)
            return () => clearTimeout(timer)
        }
    }, [lastAlertTime])

    const handleMouseEnter = () => {
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current)
            timeoutRef.current = null
        }
        setIsOpen(true)
    }

    const handleMouseLeave = () => {
        timeoutRef.current = setTimeout(() => {
            setIsOpen(false)
        }, 300) // Increased delay for better UX
    }

    const handleDropdownMouseEnter = () => {
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current)
            timeoutRef.current = null
        }
    }

    const handleDropdownMouseLeave = () => {
        timeoutRef.current = setTimeout(() => {
            setIsOpen(false)
        }, 300)
    }

    // Cleanup timeout on unmount
    useEffect(() => {
        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current)
            }
        }
    }, [])

    // Get alert status color based on type
    const getAlertColor = () => {
        if (!isEnabled) return "text-gray-500"

        switch (alertType) {
            case "bullish":
            case "bullish_3wave":
                return "text-green-400"
            case "bearish":
            case "bearish_3wave":
                return "text-red-400"
            case "predictive_setup":
                return "text-yellow-400"
            default:
                return "text-blue-400"
        }
    }

    // Get alert icon based on current state
    const getAlertIcon = () => {
        if (!isEnabled) {
            return <VolumeX size={16} className="mr-1" />
        }

        if (isAnimating) {
            return <Bell size={16} className={`mr-1 ${getAlertColor()}`} />
        }

        return <Volume2 size={16} className={`mr-1 ${getAlertColor()}`} />
    }

    // Test alert function
    const testAlert = () => {
        const audio = new Audio()
        audio.src =
            "data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBhxQo97tuHQPCRRAleTxu3s0DxBKk9/sv3k9GRVQjdXmvHpCIBdVicverHZIJhlVgsTeqXJPKhtTfrzfpW9WMRxQebb3qHZeNBxRfLrjrHlmOh5QfrjfsIBtQCFRgbnZsIVzRCJQhLrXrIV5RiRPhrfOrIZ+SCVNiLnJqoaBSCZNjLvFqIWESShMkr3ApYaGSymMRJa+vqOHh0wpjkmYv7qhiIdNKo9LnMCzno2ITiqPTJ/BsJuRiU8qj02kw6yXkYtRKY5PqMerniIdNKo9LnMcAVixeXmh0YkIrLEVjcoF8YzMQBwksSX2riWQT//+a0//6t3gkAQo1h8vx0YxH/wICPu25bCMRFUyU/KGERQMpW6jz2I9UAAAQSqmBSywYLGC7/9mSVwAFFlSzi1kwECJaw//fiV0ADiJbtoJTJgkWR5r/7qNuBBUxcLLSeVkEAQhBhub/2o5LA02U3K5mKQAKMnW//+CdTwAmb5nEcToHBhhntv/73JpFCD2Lz9+WXAERJmG4//beokAHKHfA975rEwIaSKL//9iYMQAHFmGw/+7WmjgILX3H+LBgEAISPYz//9maMwAQK3PA+bRsFQIaVJm1YxsAEVspjP//05gqAAYMV6f/89SdMQAHF1eh//PSmTgABRleoOaUNwAFEUBp///Kkx4ELkuwxngsABk2WI3//82TIQALIFmT89eJJwASMmaR//nQkygAEi1kkPDTiC0AEjVqke/PhzEAEzVvkvDMgzMAFDNzk/DMgDQAFTJ4lfDKfDYAFjB8l/DJezkAFi6CmfHGdzsAGCyHm/DHcz0AGiqMnfHEbz4AGimRn/HDakAAGieWofLBZUIAGiWaovLAYkMAGiOdo/K+XUQAGB2grfS4UkYAFxumtvW3TUcAFhmpuPa1RUkAFResuve0PUoAFRKxvfizOEoAFxS1vfiuOE0AGRe5vfi3Mk0AFxW9vPm1L04AGBfAvPmvL1AAGRjDvPmrK1EAGhnGuvmuKFEAGhzJuPmqI1MAGiDMtPioHlQAGSPOsfeeFVYAFyfRq/icElcAFTDSquiaC1kAFULVpOeaBFoAFmbXoOeVAlwAF3rZmOaLAGAAFJDcj+Z7AGQAFKXfh+Z4AHAAFsfgeeRvB3QAFZnJAGAAFcnkeeRtA3QAFuTmeuRqAnQAF+/oeuNnAHAAF43peONmAHAAF1bp2uNkAHQAFo/r3uRiAHQAFTXs4uRhAHQAFrvt5eNfAHAAFdnu6eJdAG8AFVLv7eJcAG8AEvLw8OFbAG8AEv7x8+BaAG4AEWry8+BZAG4AELvz+uBYAGwAEdfQ0f3qUABsABL41tH96U8AbAATMNbS/elOAGsAEhDX0/3oTQBrABCR2NX851EAagAQBdnV/edQAGoAETba1P3mTgBpABBl29X95U0AaQAP09zW/eVLAGgADZzd2PzkSgBoAAxv3tn840kAZwAMWd/a/ONIAGcADEff2/ziRwBmAAvl4Nz84UYAZgAKpeHe++FEAGUACvLi3/vgQwBlAAqE4+D74EEAZAAJluTi+99AAGQACafi4/vePwBjAAe84+T73j4AYwAGQOTl+9w9AGIABdTl5vvcPABiAAR25uf72zoAYQADSObp+9s5AGEAAqfn6fvaN"
        audio.volume = volume / 100
        audio.play().catch(console.error)
    }

    return (
        <div className="relative" ref={containerRef} onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
            <div
                className={`flex items-center px-3 py-1.5 rounded-md transition-all duration-200 cursor-pointer ${isEnabled
                    ? "bg-blue-500 text-white hover:bg-blue-600"
                    : "bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600"
                    } ${isAnimating ? "animate-pulse ring-2 ring-blue-300" : ""}`}
                aria-label="Audio alert settings"
            >
                {getAlertIcon()}
                <span className="text-xs font-medium">{isEnabled ? "Alerts On" : "Alerts Off"}</span>
                {lastAlertTime && isEnabled && (
                    <span className="ml-1 text-xs opacity-75">({alertType?.includes("3wave") ? "3W" : "LIQ"})</span>
                )}
            </div>

            {isOpen && (
                <div
                    className="absolute right-0 mt-2 w-72 bg-white dark:bg-gray-800 rounded-md shadow-lg z-10 p-4 border border-gray-200 dark:border-gray-700"
                    onMouseEnter={handleDropdownMouseEnter}
                    onMouseLeave={handleDropdownMouseLeave}
                >
                    <div className="flex flex-col space-y-4">
                        <div className="flex justify-between items-center">
                            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Sound Alerts</span>
                            <button
                                onClick={() => setIsEnabled(!isEnabled)}
                                className={`w-10 h-5 relative rounded-full transition-colors duration-200 ease-in-out ${isEnabled ? "bg-blue-500" : "bg-gray-400"
                                    }`}
                            >
                                <span
                                    className={`absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full transition-transform duration-200 ease-in-out ${isEnabled ? "transform translate-x-5" : ""
                                        }`}
                                />
                            </button>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between">
                                <label htmlFor="volume" className="text-sm text-gray-700 dark:text-gray-300">
                                    Volume
                                </label>
                                <span className="text-xs text-gray-500 dark:text-gray-400">{volume}%</span>
                            </div>
                            <input
                                id="volume"
                                type="range"
                                min="0"
                                max="100"
                                value={volume}
                                onChange={(e) => setVolume(Number.parseInt(e.target.value))}
                                className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer"
                                disabled={!isEnabled}
                            />
                            <button
                                onClick={testAlert}
                                disabled={!isEnabled}
                                className="w-full px-3 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
                            >
                                Test Alert
                            </button>
                        </div>

                        {lastAlertTime && (
                            <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                                <div className="text-xs text-gray-500 dark:text-gray-400">
                                    <p className="font-medium">Last Alert:</p>
                                    <p>{new Date(lastAlertTime).toLocaleTimeString()}</p>
                                    <p className="capitalize">
                                        {alertType?.replace("_", " ").replace("3wave", "3-Wave") || "Unknown"} Signal
                                    </p>
                                </div>
                            </div>
                        )}

                        <div className="pt-2 text-xs text-gray-500 dark:text-gray-400 border-t border-gray-200 dark:border-gray-700">
                            <p className="font-medium mb-1">Alert Types:</p>
                            <ul className="list-disc pl-4 space-y-1">
                                <li>🔮 Predictive setups (early detection)</li>
                                <li>🔵 Liquidity signals (confirmed breakouts)</li>
                                <li>🌊 Three-wave divergence patterns</li>
                                <li>📊 Volume-based order blocks</li>
                            </ul>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default AudioAlerts
