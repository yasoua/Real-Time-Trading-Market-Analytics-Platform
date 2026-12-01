import { CandleData } from '../types/chart.types';

// Data Feed & Candle Aggregation
export class DataFeed {
    private candles: CandleData[] = [];

    constructor(private maxCandles: number = 1000) { }

    addCandle(newCandle: CandleData) {
        const newCandleTime = Number(newCandle.time);
        let insertIndex = this.candles.findIndex(c => Number(c.time) >= newCandleTime);

        if (insertIndex === -1) {
            this.candles.push(newCandle);
        } else if (Number(this.candles[insertIndex].time) === newCandleTime) {
            this.candles[insertIndex] = newCandle;
        } else {
            this.candles.splice(insertIndex, 0, newCandle);
        }

        if (this.candles.length > this.maxCandles) {
            this.candles.shift();
        }
    }

    getCandles() {
        return this.candles;
    }
}

// Indicator Engine
export class IndicatorEngine {
    static calculateRSI(candles: CandleData[], period: number = 14): number[] {
        if (candles.length < period) return [];

        const rsi: number[] = [];
        let gains = 0;
        let losses = 0;

        for (let i = 1; i < period; i++) {
            const change = candles[i].close - candles[i - 1].close;
            if (change > 0) gains += change;
            else losses -= change;
        }

        gains /= period;
        losses /= period;

        // Prevent division by zero
        if (losses === 0) {
            rsi.push(100);
        } else {
            rsi.push(100 - 100 / (1 + gains / losses));
        }

        for (let i = period; i < candles.length; i++) {
            const change = candles[i].close - candles[i - 1].close;
            if (change > 0) {
                gains = (gains * (period - 1) + change) / period;
                losses = (losses * (period - 1)) / period;
            } else {
                gains = (gains * (period - 1)) / period;
                losses = (losses * (period - 1) - change) / period;
            }

            // Prevent division by zero
            if (losses === 0) {
                rsi.push(100);
            } else {
                rsi.push(100 - 100 / (1 + gains / losses));
            }
        }

        return rsi;
    }

    static calculateATR(candles: CandleData[], period: number = 14): number[] {
        if (candles.length < period) return [];

        const atr: number[] = [];
        let trSum = 0;

        // First TR is just the high-low range
        trSum = candles[0].high - candles[0].low;

        for (let i = 1; i < period; i++) {
            const tr = Math.max(
                candles[i].high - candles[i].low,
                Math.abs(candles[i].high - candles[i - 1].close),
                Math.abs(candles[i].low - candles[i - 1].close)
            );
            trSum += tr;
        }

        atr.push(trSum / period);

        for (let i = period; i < candles.length; i++) {
            const tr = Math.max(
                candles[i].high - candles[i].low,
                Math.abs(candles[i].high - candles[i - 1].close),
                Math.abs(candles[i].low - candles[i - 1].close)
            );
            const prevATR = atr[atr.length - 1];
            atr.push((prevATR * (period - 1) + tr) / period);
        }

        return atr;
    }
}

// Price Structure & Swing Points
export class StructureAnalysis {
    static detectSwingHighs(candles: CandleData[], range: number = 3): number[] {
        if (candles.length < (range * 2 + 1)) {
            return [];
        }

        const swingHighs: number[] = [];

        for (let i = range; i < candles.length - range; i++) {
            // Check if this is a local high point
            const isSwingHigh = Array.from({length: range}, (_, j) => i - range + j).every(idx => 
                candles[idx] && candles[i].high > candles[idx].high
            ) && 
            Array.from({length: range}, (_, j) => i + 1 + j).every(idx => 
                candles[idx] && candles[i].high > candles[idx].high
            );

            if (isSwingHigh) swingHighs.push(i);
        }

        return swingHighs;
    }

    static detectSwingLows(candles: CandleData[], range: number = 3): number[] {
        if (candles.length < (range * 2 + 1)) {
            return [];
        }

        const swingLows: number[] = [];

        for (let i = range; i < candles.length - range; i++) {
            // Check if this is a local low point
            const isSwingLow = Array.from({length: range}, (_, j) => i - range + j).every(idx => 
                candles[idx] && candles[i].low < candles[idx].low
            ) && 
            Array.from({length: range}, (_, j) => i + 1 + j).every(idx => 
                candles[idx] && candles[i].low < candles[idx].low
            );

            if (isSwingLow) swingLows.push(i);
        }

        return swingLows;
    }
}

// Liquidity Zone Detector with improved implementation
export class LiquidityZoneDetector {
    static detectZones(
        candles: CandleData[],
        swingHighs: number[],
        swingLows: number[],
        lookahead: number = 5
    ): { type: 'bullish' | 'bearish'; level: number; triggerCandle: CandleData }[] {
        if (!candles || candles.length === 0 || (!swingHighs.length && !swingLows.length)) {
            return [];
        }

        const zones: { type: 'bullish' | 'bearish'; level: number; triggerCandle: CandleData }[] = [];

        // Check swing highs for potential bullish breakouts
        swingHighs.forEach(index => {
            if (index < 0 || index >= candles.length) return;
            
            const swingHigh = candles[index].high;
            
            // Look ahead for a candle that breaks above the swing high
            for (let i = 1; i <= lookahead && index + i < candles.length; i++) {
                const future = candles[index + i];
                if (future.high > swingHigh) {
                    zones.push({
                        type: 'bullish',
                        level: swingHigh,
                        triggerCandle: future
                    });
                    break;
                }
            }
        });

        // Check swing lows for potential bearish breakouts
        swingLows.forEach(index => {
            if (index < 0 || index >= candles.length) return;
            
            const swingLow = candles[index].low;
            
            // Look ahead for a candle that breaks below the swing low
            for (let i = 1; i <= lookahead && index + i < candles.length; i++) {
                const future = candles[index + i];
                if (future.low < swingLow) {
                    zones.push({
                        type: 'bearish',
                        level: swingLow,
                        triggerCandle: future
                    });
                    break;
                }
            }
        });

        return zones;
    }
}
