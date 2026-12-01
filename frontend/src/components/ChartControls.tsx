"use client"

import type React from "react"
import {
  Sun,
  Moon,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  BarChart3,
  LineChart,
  CandlestickChart,
  BarChart,
} from "lucide-react"
import type { TimeFrame, ChartType } from "../types/chart.types"

interface ChartControlsProps {
  timeFrame: TimeFrame
  setTimeFrame: (timeFrame: TimeFrame) => void
  chartType: ChartType
  setChartType: (type: ChartType) => void
  isDarkTheme: boolean
  setIsDarkTheme: (isDark: boolean) => void
  showVolume: boolean
  setShowVolume: (show: boolean) => void
  showIndicator: boolean
  setShowIndicator: (show: boolean) => void
  showEMA: boolean
  setShowEMA: (show: boolean) => void
  isFullscreen: boolean
  toggleFullscreen: () => void
  isLoading?: boolean
}

const timeFrames: TimeFrame[] = ["1m", "5m", "15m", "30m", "1h", "4h", "1d"]

const ChartControls: React.FC<ChartControlsProps> = ({
  timeFrame,
  setTimeFrame,
  chartType,
  setChartType,
  isDarkTheme,
  setIsDarkTheme,
  showVolume,
  setShowVolume,
  showIndicator,
  setShowIndicator,
  showEMA,
  setShowEMA,
  isFullscreen,
  toggleFullscreen,
  isLoading,
}) => {
  return (
    <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row justify-between items-center gap-4 transition-colors duration-300">
      <div className="flex gap-2 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0">
        {timeFrames.map((tf) => (
          <button
            key={tf}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 ${timeFrame === tf
                ? "bg-blue-500 text-white"
                : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
              } ${isLoading ? "opacity-50 cursor-not-allowed" : ""}`}
            onClick={() => !isLoading && setTimeFrame(tf)}
            disabled={isLoading}
          >
            {tf}
            {isLoading && timeFrame === tf && <span className="ml-1 animate-spin">⟳</span>}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
        <div className="flex gap-1">
          <button
            className={`p-2 rounded-md transition-all duration-200 ${chartType === "candles"
                ? "bg-blue-500 text-white"
                : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
              }`}
            onClick={() => setChartType("candles")}
            title="Candlestick Chart"
          >
            <CandlestickChart size={16} />
          </button>
          <button
            className={`p-2 rounded-md transition-all duration-200 ${chartType === "area"
                ? "bg-blue-500 text-white"
                : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
              }`}
            onClick={() => setChartType("area")}
            title="Area Chart"
          >
            <LineChart size={16} />
          </button>
          <button
            className={`p-2 rounded-md transition-all duration-200 ${chartType === "bars"
                ? "bg-blue-500 text-white"
                : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
              }`}
            onClick={() => setChartType("bars")}
            title="Bar Chart"
          >
            <BarChart3 size={16} />
          </button>
        </div>

        <div className="flex gap-1 ml-3 border-l border-gray-200 dark:border-gray-700 pl-3">
          <button
            className={`p-2 rounded-md transition-all duration-200 ${showVolume
                ? "bg-blue-500 text-white"
                : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
              }`}
            onClick={() => setShowVolume(!showVolume)}
            title="Toggle Volume"
          >
            <BarChart size={16} />
          </button>

          <button
            className={`p-2 rounded-md transition-all duration-200 ${showIndicator
                ? "bg-blue-500 text-white"
                : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
              }`}
            onClick={() => setShowIndicator(!showIndicator)}
            title="Toggle Indicator"
          >
            <LineChart size={16} />
          </button>

          <button
            className={`p-2 rounded-md transition-all duration-200 ${showEMA
                ? "bg-blue-500 text-white"
                : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
              }`}
            onClick={() => setShowEMA(!showEMA)}
            title="Toggle EMA"
          >
            EMA
          </button>

          <button
            className="p-2 rounded-md bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-all duration-200"
            title="Zoom In"
          >
            <ZoomIn size={16} />
          </button>
          <button
            className="p-2 rounded-md bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-all duration-200"
            title="Zoom Out"
          >
            <ZoomOut size={16} />
          </button>
          <button
            className="p-2 rounded-md bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-all duration-200"
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
        </div>

        <button
          className="p-2 rounded-md bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 ml-3 transition-all duration-200"
          onClick={() => setIsDarkTheme(!isDarkTheme)}
          title={isDarkTheme ? "Switch to Light Theme" : "Switch to Dark Theme"}
        >
          {isDarkTheme ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>
    </div>
  )
}

export default ChartControls
