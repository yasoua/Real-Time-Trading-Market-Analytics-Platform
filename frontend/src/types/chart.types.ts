import { Time } from 'lightweight-charts';

export interface CandleData {
  time: Time;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface VolumeData {
  time: Time;
  value: number;
  color: string;
}

export interface RSIData {
  time: Time;
  value: number;
}

export interface SignalData {
  time: Time;
  type: string;
  direction: 'bullish' | 'bearish';
  confidence?: number;
  price: number;
  description: string;
}

export interface BackendSignals {
  timestamp: number;
  symbol: string;
  timeframe: string;
  liquidity: any[];
  threeWave: any[];
  predictive: any[];
  rsiSwing: any[];
  volume: any[];
  advancedPattern: any[];
  divergence: any[];
  stats: {
    totalSignals: number;
    candleCount: number;
    rsiLength: number;
    atrLength: number;
    enabledStrategies: Record<string, boolean>;
  };
}

export type TimeFrame = '1m' | '5m' | '15m' | '30m' | '1h' | '4h' | '1d';
export type ChartType = 'candles' | 'line' | 'area';
export type DrawingTool = 'line' | 'rectangle' | 'circle' | null;

export interface ChartContainerProps {
  className?: string;
}

export interface WebSocketMessage {
  type: string;
  data?: any;
  chart?: {
    type: string;
    data: any[];
  };
}
