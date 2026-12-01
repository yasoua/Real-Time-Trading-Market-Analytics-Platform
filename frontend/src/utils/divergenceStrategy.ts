import { CandleData } from '../types/chart.types.ts';

// Interface to represent a wave in price/RSI action
interface Wave {
    start: number;
    end: number;
    isHigher: boolean;
    price: number;
    rsi: number;
}

// Interface for divergence signal output
export interface DivergenceSignal {
    time: number;
    type: 'bullish' | 'bearish';
    wave: number;
    priceAction: string; // e.g., "Lower Lows", "Higher Highs"
    rsiAction: string;   // e.g., "Higher Lows", "Lower Highs"
    strength: number;    // Strength of divergence (0.0 - 1.0 approx)
}

/**
 * Detect Price Action vs RSI Divergence
 * @param candles Historical candle data
 * @param rsiValues Corresponding RSI values
 * @param lookback Swing detection window size
 */
export function detectPriceActionRSIDivergence(
    candles: CandleData[],
    rsiValues: number[],
    lookback: number = 5
): DivergenceSignal[] {
    if (!candles.length || !rsiValues.length || candles.length !== rsiValues.length) {
        return [];
    }

    const signals: DivergenceSignal[] = [];
    let currentWave = 1;

    // Find swing highs and lows separately
    const swingHighs = findSwingHighs(candles, rsiValues, lookback);
    const swingLows = findSwingLows(candles, rsiValues, lookback);

    // Check for bullish divergence (at swing lows)
    for (let i = 1; i < swingLows.length; i++) {
        const prevLow = swingLows[i - 1];
        const currLow = swingLows[i];
        
        // Price making lower low, RSI making higher low = Bullish divergence
        if (currLow.price < prevLow.price && currLow.rsi > prevLow.rsi) {
            signals.push({
                time: Number(candles[currLow.index].time),
                type: 'bullish',
                wave: currentWave++,
                priceAction: 'Lower Lows',
                rsiAction: 'Higher Lows',
                strength: calculateDivergenceStrength(
                    currLow.price, prevLow.price, 
                    currLow.rsi, prevLow.rsi
                )
            });
        }
    }

    // Check for bearish divergence (at swing highs)
    for (let i = 1; i < swingHighs.length; i++) {
        const prevHigh = swingHighs[i - 1];
        const currHigh = swingHighs[i];
        
        // Price making higher high, RSI making lower high = Bearish divergence
        if (currHigh.price > prevHigh.price && currHigh.rsi < prevHigh.rsi) {
            signals.push({
                time: Number(candles[currHigh.index].time),
                type: 'bearish',
                wave: currentWave++,
                priceAction: 'Higher Highs',
                rsiAction: 'Lower Highs',
                strength: calculateDivergenceStrength(
                    prevHigh.price, currHigh.price, 
                    prevHigh.rsi, currHigh.rsi
                )
            });
        }
    }

    return signals;
}

/**
 * Find swing highs in both price and RSI
 */
function findSwingHighs(
    candles: CandleData[], 
    rsiValues: number[], 
    lookback: number
): Array<{ index: number; price: number; rsi: number }> {
    const swingHighs: Array<{ index: number; price: number; rsi: number }> = [];
    
    for (let i = lookback; i < candles.length - lookback; i++) {
        let isSwingHigh = true;
        
        // Check if current high is higher than surrounding candles
        for (let j = 1; j <= lookback; j++) {
            if (candles[i].high <= candles[i - j].high || 
                candles[i].high <= candles[i + j].high) {
                isSwingHigh = false;
                break;
            }
        }
        
        if (isSwingHigh) {
            swingHighs.push({
                index: i,
                price: candles[i].high,
                rsi: rsiValues[i]
            });
        }
    }
    
    return swingHighs;
}

/**
 * Find swing lows in both price and RSI
 */
function findSwingLows(
    candles: CandleData[], 
    rsiValues: number[], 
    lookback: number
): Array<{ index: number; price: number; rsi: number }> {
    const swingLows: Array<{ index: number; price: number; rsi: number }> = [];
    
    for (let i = lookback; i < candles.length - lookback; i++) {
        let isSwingLow = true;
        
        // Check if current low is lower than surrounding candles
        for (let j = 1; j <= lookback; j++) {
            if (candles[i].low >= candles[i - j].low || 
                candles[i].low >= candles[i + j].low) {
                isSwingLow = false;
                break;
            }
        }
        
        if (isSwingLow) {
            swingLows.push({
                index: i,
                price: candles[i].low,
                rsi: rsiValues[i]
            });
        }
    }
    
    return swingLows;
}

/**
 * Calculate strength of divergence based on price and RSI movement
 */
function calculateDivergenceStrength(
    currentPrice: number,
    previousPrice: number,
    currentRsi: number,
    previousRsi: number
): number {
    const priceChangePercent = Math.abs((currentPrice - previousPrice) / previousPrice);
    const rsiChangePercent = Math.abs((currentRsi - previousRsi) / 100); // RSI is 0-100
    
    // Weight the divergence strength
    return Math.min(1.0, (priceChangePercent * 2 + rsiChangePercent) / 3);
}

// Alternative simpler divergence detection for debugging
export function detectSimpleDivergence(
    candles: CandleData[],
    rsiValues: number[],
    minBars: number = 10
): DivergenceSignal[] {
    const signals: DivergenceSignal[] = [];
    
    if (candles.length < minBars || rsiValues.length < minBars) {
        return signals;
    }
    
    // Look for divergence in recent data
    for (let i = minBars; i < candles.length - 5; i++) {
        // Look back for previous swing point
        for (let j = i - minBars; j < i - 5; j++) {
            // Bullish divergence check
            if (candles[i].low < candles[j].low && rsiValues[i] > rsiValues[j]) {
                // Confirm it's actually a swing low
                if (isLocalLow(candles, i, 3) && isLocalLow(candles, j, 3)) {
                    signals.push({
                        time: Number(candles[i].time),
                        type: 'bullish',
                        wave: signals.length + 1,
                        priceAction: 'Lower Lows',
                        rsiAction: 'Higher Lows',
                        strength: calculateDivergenceStrength(
                            candles[i].low, candles[j].low,
                            rsiValues[i], rsiValues[j]
                        )
                    });
                    break; // Only one signal per candle
                }
            }
            
            // Bearish divergence check
            if (candles[i].high > candles[j].high && rsiValues[i] < rsiValues[j]) {
                // Confirm it's actually a swing high
                if (isLocalHigh(candles, i, 3) && isLocalHigh(candles, j, 3)) {
                    signals.push({
                        time: Number(candles[i].time),
                        type: 'bearish',
                        wave: signals.length + 1,
                        priceAction: 'Higher Highs',
                        rsiAction: 'Lower Highs',
                        strength: calculateDivergenceStrength(
                            candles[j].high, candles[i].high,
                            rsiValues[j], rsiValues[i]
                        )
                    });
                    break; // Only one signal per candle
                }
            }
        }
    }
    
    return signals;
}

function isLocalLow(candles: CandleData[], index: number, range: number): boolean {
    if (index < range || index >= candles.length - range) return false;
    
    for (let i = 1; i <= range; i++) {
        if (candles[index].low >= candles[index - i].low || 
            candles[index].low >= candles[index + i].low) {
            return false;
        }
    }
    return true;
}

function isLocalHigh(candles: CandleData[], index: number, range: number): boolean {
    if (index < range || index >= candles.length - range) return false;
    
    for (let i = 1; i <= range; i++) {
        if (candles[index].high <= candles[index - i].high || 
            candles[index].high <= candles[index + i].high) {
            return false;
        }
    }
    return true;
}

export function detectTripleWaveDivergence(
    candles: CandleData[],
    rsiValues: number[],
    lookback: number = 5
): DivergenceSignal[] {
    const signals: DivergenceSignal[] = [];
    const swingLows = findSwingLows(candles, rsiValues, lookback);
    const swingHighs = findSwingHighs(candles, rsiValues, lookback);
    let waveCount = 1;

    // Bullish triple-wave (downtrend) divergence
    if (swingLows.length >= 3) {
        for (let i = 2; i < swingLows.length; i++) {
            const w1 = swingLows[i - 2];
            const w2 = swingLows[i - 1];
            const w3 = swingLows[i];
            // Confirm three consecutive lower lows in price
            if (w1.price > w2.price && w2.price > w3.price) {
                // Divergence: RSI does not follow, w3.rsi > w2.rsi
                if (w3.rsi > w2.rsi) {
                    signals.push({
                        time: Number(candles[w3.index].time),
                        type: 'bullish',
                        wave: waveCount++,
                        priceAction: 'Lower Lows (3-wave)',
                        rsiAction: 'Higher Lows',
                        strength: calculateDivergenceStrength(
                            w3.price, w2.price,
                            w3.rsi, w2.rsi
                        )
                    });
                }
            }
        }
    }

    // Bearish triple-wave (uptrend) divergence
    if (swingHighs.length >= 3) {
        for (let i = 2; i < swingHighs.length; i++) {
            const w1 = swingHighs[i - 2];
            const w2 = swingHighs[i - 1];
            const w3 = swingHighs[i];
            // Confirm three consecutive higher highs in price
            if (w1.price < w2.price && w2.price < w3.price) {
                // Divergence: RSI does not follow, w3.rsi < w2.rsi
                if (w3.rsi < w2.rsi) {
                    signals.push({
                        time: Number(candles[w3.index].time),
                        type: 'bearish',
                        wave: waveCount++,
                        priceAction: 'Higher Highs (3-wave)',
                        rsiAction: 'Lower Highs',
                        strength: calculateDivergenceStrength(
                            w2.price, w3.price,
                            w2.rsi, w3.rsi
                        )
                    });
                }
            }
        }
    }

    return signals;
}
