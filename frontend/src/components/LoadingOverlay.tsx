"use client"

import type React from "react"

interface LoadingOverlayProps {
    message?: string
    className?: string
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ message = "Loading...", className = "" }) => {
    return (
        <div
            className={`absolute inset-0 bg-white bg-opacity-75 dark:bg-gray-900 dark:bg-opacity-75 flex items-center justify-center z-50 ${className}`}
        >
            <div className="flex flex-col items-center space-y-4">
                {/* Spinner */}
                <div className="relative">
                    <div className="w-12 h-12 border-4 border-blue-200 dark:border-blue-800 rounded-full animate-spin"></div>
                    <div className="absolute top-0 left-0 w-12 h-12 border-4 border-blue-600 dark:border-blue-400 border-t-transparent rounded-full animate-spin"></div>
                </div>

                {/* Message */}
                <div className="text-center">
                    <p className="text-lg font-medium text-gray-900 dark:text-white mb-1">{message}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Please wait while we load your data...</p>
                </div>

                {/* Progress dots */}
                <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-blue-600 dark:bg-blue-400 rounded-full animate-pulse"></div>
                    <div
                        className="w-2 h-2 bg-blue-600 dark:bg-blue-400 rounded-full animate-pulse"
                        style={{ animationDelay: "0.2s" }}
                    ></div>
                    <div
                        className="w-2 h-2 bg-blue-600 dark:bg-blue-400 rounded-full animate-pulse"
                        style={{ animationDelay: "0.4s" }}
                    ></div>
                </div>
            </div>
        </div>
    )
}

export default LoadingOverlay
