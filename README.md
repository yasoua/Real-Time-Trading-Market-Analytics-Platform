# TradePro Trading Platform

> Professional-grade trading platform with real-time market data, multi-strategy signal generation, interactive financial charts, and WebSocket-based live updates. Built with Next.js, React, Node.js, and Express.

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15-black.svg)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-blue.svg)](https://reactjs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-38bdf8.svg)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## 📋 Table of Contents

- [Overview](#-overview)
- [System Architecture](#-system-architecture)
- [Feature Showcase](#-feature-showcase)
- [Trading Strategies Deep Dive](#-trading-strategies-deep-dive)
- [Signal Processing Logic](#-signal-processing-logic)
- [WebSocket Communication System](#-websocket-communication-system)
- [API Endpoints Reference](#-api-endpoints-reference)
- [Frontend Components](#-frontend-components)
- [Data Flow Diagrams](#-data-flow-diagrams)
- [Installation & Setup](#-installation--setup)
- [Configuration](#-configuration)
- [Deployment](#-deployment)
- [Project Structure](#-project-structure)
- [Contributing](#-contributing)
- [License](#-license)
- [Disclaimer](#-disclaimer)

---

## 🎯 Overview

TradePro is a comprehensive trading platform designed for cryptocurrency and financial market analysis. It combines real-time WebSocket data feeds, multiple technical analysis strategies, interactive charting with Lightweight Charts, and a robust signal processing engine to deliver actionable trading insights.

### Core Capabilities

| Capability | Description |
|------------|-------------|
| **Real-time Data** | WebSocket connections for live market data and signal broadcasting |
| **Multi-Strategy Engine** | 7 independent trading strategies running concurrently |
| **Interactive Charts** | Lightweight Charts integration with candlestick, volume, and indicator overlays |
| **Signal Management** | Enable/disable strategies dynamically with instant signal reprocessing |
| **Connection Monitoring** | Real-time WebSocket status tracking with reconnection logic |
| **RESTful API** | Complete API for historical data, signals, and strategy configuration |

---

## 🏗️ System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER (Frontend)                        │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │
│  │  Dashboard  │  │   Markets   │  │  ChartView  │  │ StrategyDebugger│   │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └────────┬────────┘   │
│         │                │                │                   │            │
│  ┌──────▼────────────────▼────────────────▼──────────────────▼──────┐   │
│  │                    React Router + API Client Layer                 │   │
│  └──────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                  │
                                  │ HTTP / WebSocket
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              SERVER LAYER (Backend)                         │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │                         Express HTTP Server                           │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  │  │
│  │  │  /api/health│  │ /api/signals│  │ /api/strategies│ │ /api/settings│ │  │
│  │  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  │  │
│  └─────────┼───────────────┼─────────────────┼────────────────┼────────┘  │
│            │               │                 │                │            │
│  ┌─────────▼───────────────▼─────────────────▼────────────────▼────────┐  │
│  │                    WebSocket Server (ws library)                     │  │
│  │  ┌─────────────────────────────────────────────────────────────────┐  │  │
│  │  │                    WebSocketService Class                        │  │  │
│  │  │  • Client connection management                                  │  │  │
│  │  │  • Signal broadcasting to subscribers                            │  │  │
│  │  │  • Candle update distribution                                    │  │  │
│  │  │  • Heartbeat/ping-pong connection monitoring                     │  │  │
│  │  └─────────────────────────────────────────────────────────────────┘  │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
│                                  │                                          │
│  ┌───────────────────────────────▼───────────────────────────────────────┐  │
│  │                    TradingEngine (EventEmitter)                       │  │
│  │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────┐   │  │
│  │  │  Candle Builder │  │ Timeframe Manager│  │  Data Collection    │   │  │
│  │  │  • OHLCV candles│  │  • Per-client TF │  │  • Finnhub WebSocket │   │  │
│  │  │  • Multi-TF support│ │  • Active TF tracking│  │  • Historical data   │   │  │
│  │  └─────────────────┘  └─────────────────┘  └─────────────────────┘   │  │
│  └───────────────────────────────┬───────────────────────────────────────┘  │
│                                  │                                          │
│  ┌───────────────────────────────▼───────────────────────────────────────┐  │
│  │                    SignalProcessor (EventEmitter)                     │  │
│  │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────┐   │  │
│  │  │  IndicatorEngine│  │  StrategyManager│  │  Signal Storage     │   │  │
│  │  │  • RSI (14)     │  │  • 7 Strategies │  │  • Map<key, signals>│   │  │
│  │  │  • ATR (14)     │  │  • Enable/Disable│ │  • Queue management │   │  │
│  │  └─────────────────┘  └─────────────────┘  └─────────────────────┘   │  │
│  └───────────────────────────────┬───────────────────────────────────────┘  │
│                                  │                                          │
│  ┌───────────────────────────────▼───────────────────────────────────────┐  │
│  │                    Trading Strategies (7 Independent)                 │  │
│  │  Liquidity │ ThreeWave │ Predictive │ Volume │ RSI Swing │ AdvPattern│ │  │
│  │  Divergence                                                       │   │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
                                  │
                                  │ WebSocket (Finnhub)
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          EXTERNAL DATA SOURCE                               │
│                         Finnhub WebSocket API                               │
│  • Real-time trade data                                                     │
│  • Symbol subscription management                                           │
│  • Automatic reconnection with backoff                                      │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Component Interaction Diagram

```
┌──────────────┐      HTTP API       ┌──────────────────┐
│   React App  │◄────────────────────│  Express Server  │
│  (Frontend)  │                     │   (Backend)      │
└──────┬───────┘                     └────────┬─────────┘
       │                                      │
       │ WebSocket (ws://)                    │ WebSocket (wss://finnhub.io)
       ▼                                      ▼
┌──────────────┐                     ┌──────────────────┐
│ WebSocketClient│                   │ FinnhubConnector │
│  (Frontend)  │                     │   (Backend)      │
└──────┬───────┘                     └────────┬─────────┘
       │                                      │
       │                                      │ Trade Data
       ▼                                      ▼
┌──────────────┐                     ┌──────────────────┐
│   ChartView  │◄────────────────────│  TradingEngine   │
│  (Candles)   │      Candle Updates │   (Candle Builder)│
└──────────────┘                     └────────┬─────────┘
                                             │
                                             │ Signal Events
                                             ▼
                                      ┌──────────────────┐
                                      │ SignalProcessor  │
                                      │ (Indicator +     │
                                      │  Strategy Mgr)   │
                                      └────────┬─────────┘
                                               │
                                               │ Generated Signals
                                               ▼
                                      ┌──────────────────┐
                                      │ WebSocketService │
                                      │ (Broadcast to    │
                                      │  Clients)        │
                                      └──────────────────┘
```

---

## 🌟 Feature Showcase

### 1. Real-Time WebSocket Communication

**Purpose**: Enable live, bidirectional communication between frontend and backend for instant signal delivery and chart updates.

**Implementation**:
- Backend uses native `ws` library WebSocket server attached to HTTP server
- Frontend uses custom `useWebSocket` hook with automatic reconnection
- Heartbeat mechanism: Ping/pong every 30 seconds to detect dead connections
- Per-client timeframe subscriptions: Each client subscribes to specific timeframes

**Code Location**: `backend/websocket.js`, `backend/services/WebSocketService.js`, `frontend/src/hooks/useWebSocket.ts`

**Key Logic**:
```javascript
// Client connection with timeframe registration
ws.on("connection", (ws, req) => {
  const clientId = ++this.clientCounter
  const interval = urlParams.get("interval") || "1m"
  
  // Register client with trading engine for timeframe-specific processing
  this.tradingEngine.registerClientTimeframe(clientId, interval)
  
  // Broadcast signals only to subscribed clients
  this.broadcastToSubscribers(signalData.timeframe, message)
})
```

### 2. Multi-Timeframe Candle Building

**Purpose**: Construct OHLCV (Open, High, Low, Close, Volume) candlesticks from raw trade data across multiple timeframes simultaneously.

**Supported Timeframes**: `1m`, `5m`, `15m`, `30m`, `1h`, `4h`, `1d`

**Implementation**:
- `TradingEngine.processTradeData()` receives raw trades from Finnhub
- For each active timeframe, calculates candle boundaries using floor division
- Updates existing candles or creates new ones when time boundaries cross
- Maintains maximum 1000 candles per symbol:timeframe combination

**Code Location**: `backend/services/TradingEngine.js` (lines 209-300)

**Key Logic**:
```javascript
// Calculate candle time boundary
const intervalMs = this.getIntervalMs(timeframe)
const candleTime = Math.floor(timestamp / intervalMs) * intervalMs

// Update or create candle
candleUpdates.set(candleKey, {
  symbol, timeframe, time: candleTime,
  open: existingCandle?.open || price,
  high: Math.max(existingCandle?.high, price),
  low: Math.min(existingCandle?.low, price),
  close: price,
  volume: (existingCandle?.volume || 0) + volume
})
```

### 3. Seven Independent Trading Strategies

**Purpose**: Generate trading signals using different technical analysis methodologies, all running concurrently on the same data.

**Strategies**:
1. **Liquidity Strategy** - Detects liquidity sweeps and order block imbalances
2. **Three Wave Strategy** - Identifies three-wave price patterns (Elliott Wave inspired)
3. **Predictive Strategy** - Predictive price movement analysis based on momentum
4. **Volume Strategy** - Volume-based signal generation with anomaly detection
5. **RSI Swing Strategy** - RSI divergence and swing high/low detection
6. **Advanced Pattern Strategy** - Chart pattern recognition (double tops, head & shoulders, etc.)
7. **Divergence Strategy** - Price vs indicator divergence detection

**Code Location**: `backend/strategies/` directory, `backend/strategies/StrategyManager.js`

**Strategy Manager Logic**:
```javascript
async generateEnabledSignals(candles, rsi, atr) {
  const signals = { liquidity: [], threeWave: [], predictive: [], volume: [], rsiSwing: [], advancedPattern: [], divergence: [] }
  
  // Each strategy only runs if enabled
  if (this.enabledStrategies.liquidity) {
    signals.liquidity = this.strategies.liquidity.generateSignals(candles, rsi, atr)
  }
  // ... repeat for all 7 strategies
  
  return signals
}
```

### 4. Signal Processing Engine

**Purpose**: Orchestrate indicator calculation, strategy execution, and signal distribution.

**Components**:

#### IndicatorEngine (Static Class)
- **RSI Calculation**: Wilder's smoothing method, 14-period default
- **ATR Calculation**: Average True Range, 14-period default

#### SignalProcessor (EventEmitter)
- Manages signal storage in `Map<symbol:timeframe, signals>`
- Coordinates between TradingEngine and StrategyManager
- Emits events: `signals`, `newSignal`, `signalsUpdated`, `strategyEnabled`, `strategyDisabled`
- Handles strategy toggling with state rollback on error

**Code Location**: `backend/services/SignalProcessor.js`

**Processing Flow**:
```
Raw Trade → Candle Builder → IndicatorEngine (RSI, ATR) → StrategyManager → 
7 Strategies → SignalProcessor → WebSocketService → Frontend Clients
```

### 5. Interactive Financial Charts

**Purpose**: Display candlestick charts with technical indicators and drawing tools.

**Frontend Components**:
- `ChartContainer.tsx` - Main chart container with 964 lines of chart logic
- `ChartControls.tsx` - Timeframe, chart type, theme toggles
- `DrawingTools.tsx` - Drawing tools for technical analysis
- `IndicatorChart.tsx` - RSI and other indicator overlays
- `PriceStats.tsx` - Real-time price statistics display
- `SignalControls.tsx` - Strategy enable/disable toggles
- `ConnectionStatus.tsx` - WebSocket connection indicator

**Chart Features**:
- Multiple timeframe selection (1m to 1d)
- Candle, line, area chart types
- Dark/light theme support
- Volume overlay
- EMA indicator toggle
- Signal markers on chart
- Fullscreen mode
- Drawing tools (trend lines, horizontal/vertical lines)

**Code Location**: `frontend/src/components/ChartContainer.tsx`, `frontend/src/hooks/useChart.ts`

### 6. Strategy Debugger

**Purpose**: Real-time debugging panel for monitoring strategy performance and WebSocket messages.

**Features**:
- Live WebSocket message log (last 50 messages)
- Backend strategy state monitoring
- Frontend strategy state comparison
- Strategy toggle testing
- Signal count tracking

**Code Location**: `frontend/src/components/StrategyDebugger.tsx`

---

## 📊 Trading Strategies Deep Dive

### Strategy 1: Liquidity Strategy

**Logic**: Identifies areas where stop losses are likely clustered (liquidity pools) and detects when price sweeps these levels before reversing.

**Inputs**: Candles, RSI, ATR

**Signal Structure**:
```javascript
{
  type: "liquidity_sweep" | "liquidity_grab",
  direction: "bullish" | "bearish",
  price: number,
  time: number,
  strength: number,
  confidence: number
}
```

**File**: `backend/strategies/LiquidityStrategy.js`

### Strategy 2: Three Wave Strategy

**Logic**: Based on Elliott Wave theory, identifies three-wave impulsive patterns and corrective structures.

**Inputs**: Candles, RSI

**Signal Structure**:
```javascript
{
  type: "wave_3" | "wave_correction",
  direction: "bullish" | "bearish",
  wave: number,
  price: number,
  time: number
}
```

**File**: `backend/strategies/ThreeWaveStrategy.js`

### Strategy 3: Predictive Strategy

**Logic**: Uses momentum and price action patterns to predict short-term price direction.

**Inputs**: Candles, RSI

**Signal Structure**:
```javascript
{
  type: "prediction_bullish" | "prediction_bearish",
  probability: number,
  target: number,
  time: number
}
```

**File**: `backend/strategies/PredictiveStrategy.js`

### Strategy 4: Volume Strategy

**Logic**: Detects abnormal volume spikes and volume-price divergences.

**Inputs**: Candles

**Signal Structure**:
```javascript
{
  type: "volume_spike" | "volume_divergence",
  direction: "bullish" | "bearish",
  volume: number,
  avgVolume: number,
  time: number
}
```

**File**: `backend/strategies/VolumeStrategy.js`

### Strategy 5: RSI Swing Strategy

**Logic**: Identifies RSI divergence (bullish/bearish) and swing high/low points.

**Inputs**: Candles, RSI

**Signal Structure**:
```javascript
{
  type: "rsi_divergence_bullish" | "rsi_divergence_bearish" | "rsi_swing",
  rsiValue: number,
  price: number,
  time: number
}
```

**File**: `backend/strategies/RSISwingStrategy.js`

### Strategy 6: Advanced Pattern Strategy

**Logic**: Recognizes classical chart patterns including double tops/bottoms, head and shoulders, triangles, flags.

**Inputs**: Candles, RSI, ATR

**Signal Structure**:
```javascript
{
  type: "double_top" | "double_bottom" | "head_shoulders" | "triangle" | "flag",
  direction: "bullish" | "bearish",
  patternConfidence: number,
  target: number,
  stopLoss: number,
  time: number
}
```

**File**: `backend/strategies/AdvancedPatternStrategy.js`

### Strategy 7: Divergence Strategy

**Logic**: Detects divergence between price action and technical indicators (RSI, etc.).

**Inputs**: Candles, RSI

**Signal Structure**:
```javascript
{
  type: "bullish_divergence" | "bearish_divergence",
  indicator: "rsi",
  priceHigh: number,
  indicatorHigh: number,
  time: number
}
```

**File**: `backend/strategies/DivergenceStrategy.js`

### Strategy Configuration

**File**: `backend/enabledStrategies.json`
```json
{
  "liquidity": true,
  "threeWave": true,
  "predictive": true,
  "volume": true,
  "rsiSwing": true,
  "advancedPattern": true,
  "divergence": true
}
```

**Default State**: All 7 strategies enabled by default in `SignalProcessor.initializeStrategies()`

---

## ⚙️ Signal Processing Logic

### Complete Signal Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         SIGNAL PROCESSING PIPELINE                          │
└─────────────────────────────────────────────────────────────────────────────┘

Step 1: Trade Data Ingestion
┌──────────────┐
│ Finnhub WS   │──────────────┐
│  (Trades)    │              │
└──────────────┘              │
                              ▼
┌──────────────┐      ┌──────────────────┐
│ TradingEngine│─────►│  Candle Builder  │
│              │      │  (Multi-TF)      │
└──────────────┘      └────────┬─────────┘
                               │
                               │ New/Updated Candle
                               ▼
┌──────────────┐      ┌──────────────────┐
│ SignalProcessor│◄────│  Candle Event    │
│              │      │  (isNewCandle)   │
└──────┬───────┘      └──────────────────┘
       │
       │ Calculate Indicators
       ▼
┌──────────────┐      ┌──────────────────┐
│ IndicatorEngine│────►│  RSI (14)        │
│              │      │  ATR (14)        │
└──────┬───────┘      └────────┬─────────┘
       │                       │
       │ Indicators Ready      │
       ▼                       ▼
┌──────────────┐      ┌──────────────────┐
│ StrategyManager│◄────│  RSI + ATR Data  │
│              │      │                  │
│ 7 Strategies │      │                  │
└──────┬───────┘      └──────────────────┘
       │
       │ Generated Signals (per strategy)
       ▼
┌──────────────┐      ┌──────────────────┐
│ SignalProcessor│────►│  Store in Map    │
│              │      │  key: symbol:tf  │
└──────┬───────┘      └────────┬─────────┘
       │                       │
       │ Emit Events           │
       ▼                       ▼
┌──────────────┐      ┌──────────────────┐
│ WebSocketService│◄───│  signals event   │
│              │      │  newSignal event │
└──────┬───────┘      └────────┬─────────┘
       │                       │
       │ Broadcast             │
       ▼                       ▼
┌──────────────┐      ┌──────────────────┐
│   Frontend   │◄─────│  WS Messages     │
│  (React)     │      │  per timeframe   │
└──────────────┘      └──────────────────┘
```

### Signal Storage Structure

```javascript
// SignalProcessor.signals Map
Key: "BINANCE:BTCUSDT:1m"
Value: {
  liquidity: [Signal, Signal, ...],
  threeWave: [Signal, ...],
  predictive: [Signal, ...],
  volume: [Signal, ...],
  rsiSwing: [Signal, ...],
  advancedPattern: [Signal, ...],
  divergence: [Signal, ...],
  stats: {
    totalSignals: number,
    enabledStrategies: { liquidity: true, ... }
  },
  timestamp: number
}
```

### Strategy Toggle Logic

When a strategy is enabled/disabled via API:

1. **Validate Input**: Check strategy name and boolean enabled status
2. **Capture Previous State**: Save current strategy configuration for rollback
3. **Update StrategyManager**: Set new enabled/disabled state
4. **Verify Update**: Confirm the state was actually changed
5. **Check Timeframe Active**: Only process if timeframe has active clients
6. **Fetch Historical Data**: Get 1000 candles for the symbol:timeframe
7. **Calculate Indicators**: RSI and ATR
8. **Generate Signals**: Run all enabled strategies (not just the toggled one)
9. **Emit Events**: `strategyEnabled`/`strategyDisabled` and `signals`
10. **Broadcast**: WebSocketService sends to subscribed clients
11. **Rollback on Error**: Revert to previous state if any step fails

**Code Location**: `backend/services/SignalProcessor.js` (lines 139-238)

---

## 🔌 WebSocket Communication System

### Backend WebSocket Server

**File**: `backend/websocket.js`, `backend/services/WebSocketService.js`

**Connection Lifecycle**:
1. Client connects with `?interval=1m` query parameter
2. Server assigns incremental client ID
3. Client registered with TradingEngine for timeframe tracking
4. Initial data sent to client
5. Heartbeat ping every 30 seconds
6. On disconnect: cleanup client, unregister timeframe, clear interval

**Message Types Broadcast to Clients**:

| Type | Description | Trigger |
|------|-------------|---------|
| `newSignal` | Individual new signal detected | SignalProcessor emits `newSignal` |
| `signals` | Complete signal set for symbol:timeframe | SignalProcessor emits `signals` |
| `signalsUpdated` | Signals updated after strategy change | SignalProcessor emits `signalsUpdated` |
| `strategy_toggled` | Strategy enable/disable confirmation | Strategy toggle API |
| `strategy_disabled` | Strategy disabled confirmation | Strategy toggle API |
| `candleUpdate` | New or updated candle data | TradingEngine emits `candleUpdate` |
| `status` | System status changes | TradingEngine emits `status` |
| `timeframeChanged` | Client timeframe switched | TradingEngine emits `timeframeChanged` |
| `dataRefreshed` | Historical data refreshed | TradingEngine emits `dataRefreshed` |

### Frontend WebSocket Client

**File**: `frontend/src/hooks/useWebSocket.ts`

**Features**:
- Automatic reconnection with exponential backoff
- Message queue for connection interruptions
- Per-message type handlers
- Connection status tracking
- Automatic subscription to chart timeframe

**Code Location**: `frontend/src/hooks/useWebSocket.ts`

---

## 📡 API Endpoints Reference

### Base URL
- Development: `http://localhost:5000/api`
- Production: `https://yourdomain.com/api`

### Health & Status

| Endpoint | Method | Description | Response |
|----------|--------|-------------|----------|
| `/api/health` | GET | System health check | `{ status, environment, domain, tradingEngine, signalProcessor, webSocket, activeTimeframes, timestamp }` |
| `/api/debug/connections` | GET | Debug connection status | Detailed connection diagnostics |

### Market Data

| Endpoint | Method | Description | Query Params |
|----------|--------|-------------|--------------|
| `/api/historical` | GET | Get historical candle data | `symbol`, `timeframe`, `limit` |

### Signals

| Endpoint | Method | Description | Body/Query |
|----------|--------|-------------|------------|
| `/api/signals/current` | GET | Get current signals | `symbol`, `timeframe` |
| `/api/signals/process` | POST | Manually trigger signal processing | `{ symbol, timeframe }` |

### Strategy Management

| Endpoint | Method | Description | Body |
|----------|--------|-------------|------|
| `/api/strategies/toggle` | POST | Enable/disable single strategy | `{ strategy, enabled, symbol, timeframe, forceReprocess }` |
| `/api/strategies/update` | POST | Update all strategies | `{ enabledStrategies, symbol, timeframe, forceReprocess }` |

### Settings

| Endpoint | Method | Description | Body |
|----------|--------|-------------|------|
| `/api/settings` | GET | Get signal processor settings | - |
| `/api/settings` | POST | Update signal processor settings | `{ settings }` |

### Connections & Timeframes

| Endpoint | Method | Description | Body |
|----------|--------|-------------|------|
| `/api/connections` | GET | Get WebSocket connection stats | - |
| `/api/timeframe/switch` | POST | Switch client timeframe | `{ timeframe, clientId }` |
| `/api/timeframe/active` | GET | Get active timeframes | - |

### Example API Response

```json
{
  "success": true,
  "data": [
    {
      "time": 1700000000,
      "open": 43250.5,
      "high": 43300.0,
      "low": 43200.0,
      "close": 43275.25,
      "volume": 15.5
    }
  ],
  "timeframe": "1m",
  "symbol": "BINANCE:BTCUSDT"
}
```

```json
{
  "success": true,
  "signals": {
    "liquidity": [{ "type": "liquidity_sweep", "direction": "bullish", "price": 43250 }],
    "threeWave": [],
    "predictive": [{ "type": "prediction_bullish", "probability": 0.75 }],
    "volume": [],
    "rsiSwing": [{ "type": "rsi_divergence_bullish", "rsiValue": 28.5 }],
    "advancedPattern": [],
    "divergence": [],
    "stats": {
      "totalSignals": 3,
      "enabledStrategies": { "liquidity": true, "threeWave": true, ... }
    },
    "timestamp": 1700000000000
  }
}
```

---

## 🖥️ Frontend Components

### Component Hierarchy

```
App (Router)
├── Navigation (Sidebar)
│   ├── Dashboard link
│   ├── Markets link
│   ├── Orders link (commented)
│   └── Login link (commented)
├── Routes
│   ├── Dashboard (/)
│   │   ├── Portfolio Card
│   │   ├── Market Data Grid
│   │   └── Strategy Preview
│   ├── Markets (/markets)
│   └── ChartView (embedded in pages)
│       ├── ChartContainer
│       │   ├── ChartControls (timeframe, type, theme)
│       │   ├── DrawingTools
│       │   ├── PriceStats
│       │   ├── ConnectionStatus
│       │   ├── AudioAlerts
│       │   └── SignalControls
│       ├── StrategyDebugger
│       └── ChartTheme
```

### Key Frontend Files

| File | Purpose | Lines |
|------|---------|-------|
| `frontend/src/App.js` | Main app with React Router | 34 |
| `frontend/src/pages/Dashboard.jsx` | Dashboard page with portfolio and markets | 53 |
| `frontend/src/pages/Markets.jsx` | Markets overview page | - |
| `frontend/src/components/ChartContainer.tsx` | Main charting component | 964 |
| `frontend/src/components/ChartControls.tsx` | Chart control panel | - |
| `frontend/src/components/DrawingTools.tsx` | Chart drawing tools | - |
| `frontend/src/components/PriceStats.tsx` | Price statistics display | - |
| `frontend/src/components/SignalControls.tsx` | Strategy toggle controls | - |
| `frontend/src/components/ConnectionStatus.tsx` | WebSocket status indicator | 29 |
| `frontend/src/components/StrategyDebugger.tsx` | Debug panel | 294 |
| `frontend/src/components/AudioAlerts.tsx` | Audio alert system | - |
| `frontend/src/hooks/useWebSocket.ts` | WebSocket hook | - |
| `frontend/src/hooks/useChart.ts` | Chart logic hook | - |
| `frontend/src/hooks/useDrawingTools.ts` | Drawing tools hook | - |
| `frontend/src/hooks/useAudioAlerts.ts` | Audio alerts hook | - |
| `frontend/src/api/client.js` | API client class | 149 |
| `frontend/src/config/environment.js` | Environment configuration | 17 |
| `frontend/src/services/socket.js` | Socket service | - |

### Custom Hooks

| Hook | Purpose |
|------|---------|
| `useWebSocket` | WebSocket connection management with reconnection |
| `useChart` | Chart instance, data fetching, indicator calculation |
| `useDrawingTools` | Drawing tool state management |
| `useAudioAlerts` | Audio alert triggering on signals |
| `use-mobile` | Mobile detection |
| `use-toast` | Toast notifications |

---

## 📈 Data Flow Diagrams

### Candle Data Flow

```
Finnhub WebSocket Trade
        │
        ▼
┌─────────────────┐
│ TradingEngine   │
│ processTradeData│
└────────┬────────┘
         │
         ├─► Update existing candle (same time bucket)
         │
         ├─► Create new candle (time boundary crossed)
         │
         ▼
┌─────────────────┐
│ Candle Updated  │──────────────┐
└────────┬────────┘            │
         │ Emit candleUpdate    │
         ▼                      │
┌─────────────────┐            │
│ WebSocketService│◄─────────────┘
│ broadcastCandle │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Frontend      │◄── WebSocket Message
│  Chart Update   │
└─────────────────┘
```

### Signal Data Flow

```
New Candle Closed
        │
        ▼
┌─────────────────┐
│ SignalProcessor │
│ processCandles  │
└────────┬────────┘
         │
         ├─► Calculate RSI (14)
         ├─► Calculate ATR (14)
         │
         ▼
┌─────────────────┐
│ StrategyManager │
│ generateEnabled │
└────────┬────────┘
         │
         ├─► Liquidity Strategy
         ├─► Three Wave Strategy
         ├─► Predictive Strategy
         ├─► Volume Strategy
         ├─► RSI Swing Strategy
         ├─► Advanced Pattern Strategy
         └─► Divergence Strategy
         │
         ▼
┌─────────────────┐
│ All Signals     │──────────────┐
└────────┬────────┘            │
         │ Emit signals event   │
         ▼                      │
┌─────────────────┐            │
│ WebSocketService│◄─────────────┘
│ broadcastSignals│
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Frontend      │◄── Signal Markers
│  Chart Display  │  on Chart
└─────────────────┘
```

---

## 🛠️ Installation & Setup

### Prerequisites

- **Node.js** 18 or higher
- **npm** or **pnpm**
- **Finnhub API Key** (optional, for real-time data) - Get at [finnhub.io](https://finnhub.io/)

### Step 1: Clone the Repository

```bash
git clone https://github.com/yourusername/trade-plat-prod.git
cd trade-plat-prod
```

### Step 2: Install All Dependencies

```bash
# Install root, frontend, and backend dependencies
npm run install-all

# Or manually:
npm install
cd frontend && npm install && cd ..
cd backend && npm install && cd ..
```

### Step 3: Environment Configuration

Create a `.env` file in the root directory:

```env
# Environment
NODE_ENV=development

# Server Ports
PORT=5000
WS_PORT=8080

# Finnhub API (for real-time market data)
FINNHUB_API_KEY=your_finnhub_api_key_here

# CORS Configuration
CORS_ORIGIN=http://localhost:3000
```

### Step 4: Start Development Servers

**Terminal 1 - Backend:**
```bash
cd backend
npm start
# Server runs on http://localhost:5000
# WebSocket on ws://localhost:8080
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm start
# App runs on http://localhost:3000
```

### Step 5: Access the Application

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000/api/health
- **WebSocket**: ws://localhost:8080

---

## ⚙️ Configuration

### Backend Configuration

**File**: `backend/config/index.js`

Environment-based configuration loader:

```javascript
// Development config: backend/config/development.js
{
  PORT: 5000,
  WS_PORT: 8080,
  WS_URL: "ws://localhost:8080",
  API_BASE_URL: "http://localhost:5000/api",
  CORS_ORIGIN: ["http://localhost:3000", "http://localhost:3001"],
  NODE_ENV: "development"
}

// Production config: backend/config/production.js
{
  PORT: process.env.PORT || 3000,
  WS_PORT: process.env.WS_PORT || 8080,
  WS_URL: "wss://yourdomain.com:8080",
  API_BASE_URL: "https://yourdomain.com/api",
  CORS_ORIGIN: ["https://yourdomain.com"],
  NODE_ENV: "production"
}
```

### Frontend Configuration

**File**: `frontend/src/config/environment.js`

```javascript
{
  development: {
    API_BASE_URL: "http://localhost:5000/api",
    WS_URL: "ws://localhost:8080",
    DOMAIN: "localhost"
  },
  production: {
    API_BASE_URL: "https://yourdomain.com/api",
    WS_URL: "wss://yourdomain.com:8080",
    DOMAIN: "yourdomain.com"
  }
}
```

### PM2 Configuration (Production)

**File**: `ecosystem.config.js`

```javascript
module.exports = {
  apps: [{
    name: "pssl-trading",
    script: "./backend/index.js",
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: "1G",
    env: {
      NODE_ENV: "production",
      PORT: 3000,
      WS_PORT: 8080
    },
    error_file: "./logs/err.log",
    out_file: "./logs/out.log",
    log_file: "./logs/combined.log",
    time: true
  }]
}
```

**Start with PM2:**
```bash
npm install -g pm2
pm2 start ecosystem.config.js
pm2 monit
```

---

## 🚀 Deployment

### Automated Deployment

**File**: `deploy.sh`

```bash
chmod +x deploy.sh
./deploy.sh
```

The deployment script:
1. Builds the React frontend
2. Copies backend and build files to temp directory
3. Uploads to server via SCP
4. Installs production dependencies
5. Starts application with PM2

### Manual Deployment

1. **Build Frontend**:
   ```bash
   cd frontend
   npm run build
   cd ..
   ```

2. **Upload Files**:
   - Upload `backend/` directory to server
   - Upload `frontend/build/` to server
   - Upload `package.json`, `ecosystem.config.js`

3. **Install Dependencies**:
   ```bash
   npm install --production
   ```

4. **Start Application**:
   ```bash
   pm2 start ecosystem.config.js
   ```

### Server File Structure

```
public_html/
├── backend/                 # Node.js backend
│   ├── index.js            # Entry point
│   ├── config/             # Environment configs
│   ├── services/           # Business logic
│   ├── strategies/         # Trading strategies
│   └── utils/              # Utilities
├── build/                  # React production build
│   ├── index.html
│   ├── static/
│   └── ...
├── package.json            # Dependencies
├── .env                    # Environment variables
├── ecosystem.config.js     # PM2 config
└── logs/                   # PM2 log files
```

---

## 📁 Project Structure

```
trade-plat-prod/
├── README.md               # Project documentation
├── package.json            # Root dependencies & scripts
├── .gitignore              # Git ignore patterns
├── next.config.mjs         # Next.js configuration
├── tailwind.config.ts      # Tailwind CSS configuration
├── tsconfig.json           # TypeScript configuration
├── ecosystem.config.js     # PM2 process configuration
├── deploy.sh               # Deployment script
├── DEPLOYMENT.md           # Detailed deployment guide
│
├── app/                    # Next.js App Router
│   ├── layout.tsx          # Root layout with metadata
│   ├── page.tsx            # Home page (health check)
│   └── globals.css         # Global styles
│
├── backend/                # Node.js/Express Backend
│   ├── index.js            # Main server entry point
│   ├── websocket.js        # WebSocket server setup
│   ├── redisClient.js      # Mock Redis client
│   ├── enabledStrategies.json # Default strategy config
│   │
│   ├── config/             # Environment configurations
│   │   ├── index.js        # Config loader
│   │   ├── development.js  # Development settings
│   │   └── production.js   # Production settings
│   │
│   ├── services/           # Core business logic
│   │   ├── TradingEngine.js        # Candle building, data collection
│   │   ├── SignalProcessor.js      # Signal orchestration
│   │   ├── WebSocketService.js     # WebSocket client management
│   │   ├── FinnhubConnector.js     # Finnhub API WebSocket
│   │   └── ChartDataService.js     # Historical data service
│   │
│   ├── strategies/         # Trading strategies (7 total)
│   │   ├── StrategyManager.js      # Strategy orchestration
│   │   ├── LiquidityStrategy.js
│   │   ├── ThreeWaveStrategy.js
│   │   ├── PredictiveStrategy.js
│   │   ├── VolumeStrategy.js
│   │   ├── RSISwingStrategy.js
│   │   ├── AdvancedPatternStrategy.js
│   │   └── DivergenceStrategy.js
│   │
│   └── utils/              # Utility functions
│       ├── IndicatorCalculations.js
│       └── PatternDetection.js
│
├── frontend/               # React Frontend (Create React App)
│   ├── src/
│   │   ├── App.js              # Main app with routing
│   │   ├── index.js            # Entry point
│   │   │
│   │   ├── api/                # API layer
│   │   │   └── client.js       # API client class
│   │   │
│   │   ├── components/         # React components
│   │   │   ├── ChartContainer.tsx    # Main chart (964 lines)
│   │   │   ├── ChartControls.tsx
│   │   │   ├── DrawingTools.tsx
│   │   │   ├── PriceStats.tsx
│   │   │   ├── SignalControls.tsx
│   │   │   ├── ConnectionStatus.tsx
│   │   │   ├── AudioAlerts.tsx
│   │   │   ├── StrategyDebugger.tsx
│   │   │   ├── Navigation.jsx
│   │   │   └── TickerBar.js
│   │   │
│   │   ├── pages/              # Page components
│   │   │   ├── Dashboard.jsx
│   │   │   └── Markets.jsx
│   │   │
│   │   ├── hooks/              # Custom React hooks
│   │   │   ├── useWebSocket.ts
│   │   │   ├── useChart.ts
│   │   │   ├── useDrawingTools.ts
│   │   │   └── useAudioAlerts.ts
│   │   │
│   │   ├── config/             # Configuration
│   │   │   └── environment.js
│   │   │
│   │   ├── services/           # Services
│   │   │   └── socket.js
│   │   │
│   │   ├── types/              # TypeScript types
│   │   │   └── chart.types.ts
│   │   │
│   │   └── utils/              # Utility functions
│   │       ├── macdCalculator.ts
│   │       ├── rsiSwingDetection.ts
│   │       ├── liquidityStrategy.ts
│   │       ├── volumeStrategies.ts
│   │       ├── divergenceStrategy.ts
│   │       ├── predictiveDivergenceStrategy.ts
│   │       ├── advancedPatternDetection.ts
│   │       ├── advancedPatternDrawer.ts
│   │       ├── rsiSwingDrawer.ts
│   │       ├── waveDrawer.ts
│   │       ├── modularStrategy.ts
│   │       └── TelegramBot.ts
│   │
│   └── public/               # Static assets
│
├── components/             # Shared UI components (shadcn/ui)
│   ├── ui/                 # 40+ Radix UI components
│   └── theme-provider.tsx
│
├── hooks/                  # Shared hooks
│   ├── use-mobile.tsx
│   └── use-toast.ts
│
├── lib/                    # Utility libraries
│   └── utils.ts
│
├── public/                 # Public assets
│   └── placeholder-*.png/svg
│
├── scripts/                # Deployment scripts
│   └── deploy.js
│
└── styles/                 # Additional styles
    └── globals.css
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m 'Add some feature'`
4. Push to the branch: `git push origin feature/your-feature`
5. Open a pull request

### Development Guidelines

- Follow existing code style and patterns
- Add comments for complex logic
- Update README for new features
- Test all strategy toggles and API endpoints
- Ensure WebSocket reconnection works properly

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## ⚠️ Disclaimer

**This trading platform is for educational and informational purposes only.**

- Does not constitute financial advice
- Trading involves substantial risk of loss
- Past performance does not guarantee future results
- Always do your own research before making investment decisions
- The developers are not responsible for any financial losses

---

## 📞 Support

For support, please open an issue on GitHub or contact the development team.

---

**TradePro Trading Platform** - Professional trading tools for modern markets

*Built with Next.js, React, Node.js, and Lightweight Charts*