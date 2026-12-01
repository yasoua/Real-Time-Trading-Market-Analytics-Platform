# TradePro Trading Platform

A professional trading platform with real-time market data, technical analysis signals, interactive charts, and strategy management. Built with Next.js, React, and Node.js.

## 🚀 Features

- **Real-time WebSocket connections** for live market data and signal updates
- **Interactive charts** with Lightweight Charts for technical analysis
- **Multiple trading strategies**: Liquidity, Three Wave, Predictive, Volume, RSI Swing, Advanced Pattern, and Divergence
- **Signal processing engine** with real-time signal generation and broadcasting
- **Strategy management** with enable/disable toggles and configuration
- **Connection monitoring** with status indicators
- **Responsive design** with dark/light theme support
- **RESTful API** for market data, signals, and strategy configuration

## 📁 Project Structure

```
trade_plat_prod/
├── app/                    # Next.js App Router
│   ├── layout.tsx          # Root layout with metadata
│   ├── page.tsx            # Home page
│   └── globals.css         # Global styles
├── backend/                # Node.js/Express backend
│   ├── index.js            # Main server entry point
│   ├── redisClient.js      # Redis client (mock for development)
│   ├── websocket.js        # WebSocket server setup
│   ├── config/             # Environment configurations
│   │   ├── index.js        # Config loader
│   │   ├── development.js  # Development settings
│   │   └── production.js   # Production settings
│   ├── services/           # Business logic services
│   │   ├── TradingEngine.js
│   │   ├── SignalProcessor.js
│   │   ├── ChartDataService.js
│   │   ├── FinnhubConnector.js
│   │   └── WebSocketService.js
│   ├── strategies/         # Trading strategies
│   │   ├── StrategyManager.js
│   │   ├── LiquidityStrategy.js
│   │   ├── ThreeWaveStrategy.js
│   │   ├── PredictiveStrategy.js
│   │   ├── VolumeStrategy.js
│   │   ├── RSISwingStrategy.js
│   │   ├── AdvancedPatternStrategy.js
│   │   ├── DivergenceStrategy.js
│   │   └── enabledStrategies.json
│   └── utils/              # Utility functions
│       ├── IndicatorCalculations.js
│       └── PatternDetection.js
├── frontend/               # React frontend (Create React App)
│   ├── src/
│   │   ├── App.js          # Main app with routing
│   │   ├── index.js        # Entry point
│   │   ├── api/            # API client
│   │   ├── components/     # React components
│   │   ├── config/         # Environment config
│   │   ├── hooks/          # Custom React hooks
│   │   ├── pages/          # Page components
│   │   ├── services/       # Socket service
│   │   ├── types/          # TypeScript type definitions
│   │   └── utils/          # Utility functions
│   └── public/             # Static assets
├── components/             # Shared UI components (shadcn/ui)
├── hooks/                  # Shared React hooks
├── lib/                    # Utility libraries
├── public/                 # Public assets
├── scripts/                # Deployment scripts
├── styles/                 # Additional styles
├── deploy.sh               # Deployment script
├── ecosystem.config.js     # PM2 process configuration
├── next.config.mjs         # Next.js configuration
├── package.json            # Root dependencies
├── tailwind.config.ts      # Tailwind CSS configuration
├── tsconfig.json           # TypeScript configuration
└── README.md               # Project documentation
```

## 🛠️ Tech Stack

### Frontend
- **Next.js 15** - React framework with App Router
- **React 19** - UI library
- **Tailwind CSS** - Styling
- **Lightweight Charts** - Financial charting
- **Socket.io-client** - WebSocket client
- **React Hook Form** - Form management
- **Radix UI** - Accessible UI primitives

### Backend
- **Node.js** - Runtime
- **Express** - Web framework
- **WebSocket (ws)** - WebSocket server
- **Redis** - Caching and pub/sub (mock implementation for development)
- **Finnhub API** - Market data provider

## 📦 Installation

### Prerequisites
- Node.js 18 or higher
- npm or pnpm

### Clone the repository

```bash
git clone https://github.com/yourusername/trade-plat-prod.git
cd trade-plat-prod
```

### Install dependencies

```bash
# Install root dependencies
npm install

# Install frontend dependencies
cd frontend
npm install
cd ..

# Install backend dependencies
cd backend
npm install
cd ..
```

### Environment Setup

Create a `.env` file in the root directory:

```env
NODE_ENV=development
PORT=5000
WS_PORT=8080
FINNHUB_API_KEY=your_finnhub_api_key
CORS_ORIGIN=http://localhost:3000
```

For production:

```env
NODE_ENV=production
PORT=3000
WS_PORT=8080
DOMAIN=yourdomain.com
FINNHUB_API_KEY=your_finnhub_api_key
CORS_ORIGIN=https://yourdomain.com
```

## 🏃‍♂️ Running the Application

### Development Mode

```bash
# Start the backend server
cd backend
npm start

# In another terminal, start the frontend
cd frontend
npm start
```

The backend will run on `http://localhost:5000` and the frontend on `http://localhost:3000`.

### Production Mode

```bash
# Build the frontend
cd frontend
npm run build
cd ..

# Start the backend in production mode
NODE_ENV=production npm start
```

### Using PM2 (Recommended for Production)

```bash
# Install PM2 globally
npm install -g pm2

# Start the application
pm2 start ecosystem.config.js

# Monitor
pm2 monit
```

## 📡 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/health` | GET | Health check endpoint |
| `/api/historical` | GET | Get historical candle data |
| `/api/signals/current` | GET | Get current trading signals |
| `/api/signals/process` | POST | Manually trigger signal processing |
| `/api/strategies/toggle` | POST | Enable/disable a strategy |
| `/api/strategies/update` | POST | Update all strategies |
| `/api/settings` | GET/POST | Get or update signal processor settings |
| `/api/connections` | GET | Get WebSocket connection stats |
| `/api/timeframe/switch` | POST | Switch timeframe |
| `/api/timeframe/active` | GET | Get active timeframes |
| `/api/debug/connections` | GET | Debug connection status |

## 🎯 Trading Strategies

1. **Liquidity Strategy** - Identifies liquidity sweeps and imbalances
2. **Three Wave Strategy** - Detects three-wave price patterns
3. **Predictive Strategy** - Predictive price movement analysis
4. **Volume Strategy** - Volume-based signal generation
5. **RSI Swing Strategy** - RSI divergence and swing detection
6. **Advanced Pattern Strategy** - Advanced chart pattern recognition
7. **Divergence Strategy** - Price/indicator divergence detection

## 🚀 Deployment

### Automated Deployment

```bash
chmod +x deploy.sh
./deploy.sh
```

### Manual Deployment

1. Build the frontend: `cd frontend && npm run build`
2. Upload `backend/` directory to your server
3. Upload `frontend/build/` to your server
4. Install dependencies: `npm install --production`
5. Start with PM2: `pm2 start ecosystem.config.js`

See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed deployment instructions.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m 'Add some feature'`
4. Push to the branch: `git push origin feature/your-feature`
5. Open a pull request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## ⚠️ Disclaimer

This trading platform is for educational and informational purposes only. It does not constitute financial advice. Trading involves risk, and you should always do your own research before making investment decisions.

## 📞 Support

For support, please open an issue on GitHub or contact the development team.

---

**TradePro Trading Platform** - Professional trading tools for modern markets