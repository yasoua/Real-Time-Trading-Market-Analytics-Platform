import { Time } from 'lightweight-charts';
import { CandleData } from '../types/chart.types';

export type VolumeSignalType =
    | 'Breakout'
    | 'Divergence'
    | 'VolumeProfile'
    | 'Liquidity'
    | 'SMC'
    | 'OrderBlock'; // Added OrderBlock type

export interface VolumeSignal {
    type: VolumeSignalType;
    symbol: string; // e.g., 'BOS', 'DVG', 'VOL', etc.
    time: Time;
    price: number;
    shape: 'box' | 'line' | 'arrow' | 'label';
    name: string;
    description: string;
    extra?: any;
}

// --- Strategy Detection Functions ---

// 1. Breakout Confirmation
export function detectBreakouts(candles: CandleData[]): VolumeSignal[] {
    const signals: VolumeSignal[] = [];
    for (let i = 2; i < candles.length; i++) {
        const prev = candles[i - 1];
        const curr = candles[i];
        // Simple breakout: close above previous high or below previous low
        if (curr.close > prev.high) {
            // Confirm with volume
            const highVol = curr.volume >
                candles.slice(i - 10, i).reduce((a, c) => a + c.volume, 0) / 10 * 1.2;
            signals.push({
                type: 'Breakout',
                symbol: highVol ? 'BOS' : 'FAKE',
                time: curr.time,
                price: curr.close,
                shape: highVol ? 'arrow' : 'label',
                name: highVol ? 'Breakout (Real)' : 'Breakout (Fake)',
                description: highVol
                    ? 'High volume breakout: likely real move.'
                    : 'Low volume breakout: likely fakeout.',
                extra: { highVol },
            });
        } else if (curr.close < prev.low) {
            const highVol = curr.volume >
                candles.slice(i - 10, i).reduce((a, c) => a + c.volume, 0) / 10 * 1.2;
            signals.push({
                type: 'Breakout',
                symbol: highVol ? 'BOS' : 'FAKE',
                time: curr.time,
                price: curr.close,
                shape: highVol ? 'arrow' : 'label',
                name: highVol ? 'Breakdown (Real)' : 'Breakdown (Fake)',
                description: highVol
                    ? 'High volume breakdown: likely real move.'
                    : 'Low volume breakdown: likely fakeout.',
                extra: { highVol },
            });
        }
    }
    return signals;
}

// 2. Divergence (price up, volume down, and vice versa)
export function detectDivergence(candles: CandleData[]): VolumeSignal[] {
    const signals: VolumeSignal[] = [];
    for (let i = 2; i < candles.length; i++) {
        const prev = candles[i - 1];
        const curr = candles[i];
        // Price up, volume down
        if (curr.close > prev.close && curr.volume < prev.volume * 0.8) {
            signals.push({
                type: 'Divergence',
                symbol: 'DVG',
                time: curr.time,
                price: curr.close,
                shape: 'label',
                name: 'Bearish Divergence',
                description: 'Price rises but volume falls → bearish divergence.',
            });
        }
        // Price down, volume down (bullish divergence)
        if (curr.close < prev.close && curr.volume < prev.volume * 0.8) {
            signals.push({
                type: 'Divergence',
                symbol: 'DVG',
                time: curr.time,
                price: curr.close,
                shape: 'label',
                name: 'Bullish Divergence',
                description: 'Price falls but volume falls → bullish divergence.',
            });
        }
    }
    return signals;
}

// 3. Volume Profile (find price levels with high historical volume)
export function detectVolumeProfile(candles: CandleData[]): VolumeSignal[] {
    const priceBuckets: Record<string, number> = {};
    const bucketSize = (Math.max(...candles.map(c => c.high)) - Math.min(...candles.map(c => c.low))) / 20;
    for (const c of candles) {
        const bucket = Math.floor((c.close - candles[0].low) / bucketSize);
        priceBuckets[bucket] = (priceBuckets[bucket] || 0) + c.volume;
    }
    // Find top 3 buckets
    const sorted = Object.entries(priceBuckets).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return sorted.map(([bucket, vol]) => {
        const price = candles[0].low + Number(bucket) * bucketSize;
        return {
            type: 'VolumeProfile',
            symbol: 'VOL',
            time: candles[candles.length - 1].time,
            price,
            shape: 'box',
            name: 'High Volume Zone',
            description: `High historical volume at price ~${price.toFixed(2)}`,
            extra: { volume: vol },
        };
    });
}

// 4. Liquidity Detection (spikes in volume at highs/lows)
export function detectLiquiditySpikes(candles: CandleData[]): VolumeSignal[] {
    const signals: VolumeSignal[] = [];
    for (let i = 2; i < candles.length; i++) {
        const curr = candles[i];
        const isHigh = curr.high >= Math.max(...candles.slice(i - 5, i + 1).map(c => c.high));
        const isLow = curr.low <= Math.min(...candles.slice(i - 5, i + 1).map(c => c.low));
        const isSpike = curr.volume > candles.slice(i - 10, i).reduce((a, c) => a + c.volume, 0) / 10 * 1.5;
        if ((isHigh || isLow) && isSpike) {
            signals.push({
                type: 'Liquidity',
                symbol: 'LQ',
                time: curr.time,
                price: isHigh ? curr.high : curr.low,
                shape: 'arrow',
                name: 'Liquidity Grab',
                description: 'Volume spike at high/low: possible liquidity event.',
            });
        }
    }
    return signals;
}

// 5. SMC (BOS/ChoCH, FVG, etc. with volume)
export function detectSMC(candles: CandleData[]): VolumeSignal[] {
    const signals: VolumeSignal[] = [];
    // Example: BOS (Break of Structure) with volume confirmation
    for (let i = 2; i < candles.length; i++) {
        const prev = candles[i - 1];
        const curr = candles[i];
        if (curr.high > prev.high && curr.volume > prev.volume * 1.2) {
            signals.push({
                type: 'SMC',
                symbol: 'BOS',
                time: curr.time,
                price: curr.high,
                shape: 'line',
                name: 'Break of Structure',
                description: 'BOS confirmed by high volume.',
            });
        }
        // ChoCH (Change of Character)
        if (curr.low < prev.low && curr.volume > prev.volume * 1.2) {
            signals.push({
                type: 'SMC',
                symbol: 'ChoCH',
                time: curr.time,
                price: curr.low,
                shape: 'line',
                name: 'Change of Character',
                description: 'ChoCH confirmed by high volume.',
            });
        }
    }
    return signals;
}

// 6. NEW: Order Block Detection after liquidity events
export function detectOrderBlocks(candles: CandleData[]): VolumeSignal[] {
    const signals: VolumeSignal[] = [];

    // Need at least 5 candles to detect order blocks
    if (candles.length < 5) return signals;

    // First detect liquidity sweeps
    const liquiditySweeps = detectLiquiditySpikes(candles);

    for (const sweep of liquiditySweeps) {
        const sweepTime = sweep.time;
        const sweepIndex = candles.findIndex(c => c.time === sweepTime);

        if (sweepIndex < 2) continue; // Need previous candles

        // Find the swing candle - the one that initiated the move to the liquidity point
        // Usually 1-3 candles before the sweep
        for (let lookback = 1; lookback <= 3; lookback++) {
            if (sweepIndex - lookback < 0) continue;

            const potentialOrderBlock = candles[sweepIndex - lookback];
            const nextCandle = candles[sweepIndex - lookback + 1];

            // Determine if this is a valid order block candle
            const isBullishOB = (
                nextCandle.close > potentialOrderBlock.close && // Price moved up after this candle
                nextCandle.close > nextCandle.open && // Next candle is bullish
                potentialOrderBlock.high < sweep.price && // Its high is below the sweep price
                potentialOrderBlock.volume > candles.slice(Math.max(0, sweepIndex - 10), sweepIndex).reduce((a, c) => a + c.volume, 0) / 10 // Higher than average volume
            );

            const isBearishOB = (
                nextCandle.close < potentialOrderBlock.close && // Price moved down after this candle
                nextCandle.close < nextCandle.open && // Next candle is bearish
                potentialOrderBlock.low > sweep.price && // Its low is above the sweep price
                potentialOrderBlock.volume > candles.slice(Math.max(0, sweepIndex - 10), sweepIndex).reduce((a, c) => a + c.volume, 0) / 10 // Higher than average volume
            );

            if (isBullishOB) {
                signals.push({
                    type: 'OrderBlock',
                    symbol: 'OB▲',
                    time: potentialOrderBlock.time,
                    price: potentialOrderBlock.low, // Bottom of the order block is most important for bullish OB
                    shape: 'box',
                    name: 'Bullish Order Block',
                    description: 'Institutional buying zone after liquidity sweep',
                    extra: {
                        orderBlockType: 'bullish',
                        high: potentialOrderBlock.high,
                        low: potentialOrderBlock.low,
                        width: 5, // Number of candles the OB remains active
                    }
                });
                break; // Found the order block, stop looking back
            } else if (isBearishOB) {
                signals.push({
                    type: 'OrderBlock',
                    symbol: 'OB▼',
                    time: potentialOrderBlock.time,
                    price: potentialOrderBlock.high, // Top of the order block is most important for bearish OB
                    shape: 'box',
                    name: 'Bearish Order Block',
                    description: 'Institutional selling zone after liquidity sweep',
                    extra: {
                        orderBlockType: 'bearish',
                        high: potentialOrderBlock.high,
                        low: potentialOrderBlock.low,
                        width: 5, // Number of candles the OB remains active
                    }
                });
                break; // Found the order block, stop looking back
            }
        }
    }

    return signals;
}

// 6. Enhanced Order Block Detection with proactive identification
// export function detectOrderBlocks(candles: CandleData[]): VolumeSignal[] {
//     const signals: VolumeSignal[] = [];

//     // Need at least 3 candles to detect order blocks
//     if (candles.length < 3) return signals;

//     // Look for potential order blocks in recent price action
//     for (let i = 2; i < candles.length; i++) {
//         const currentCandle = candles[i];
//         const previousCandle = candles[i - 1];
//         const twoCandlesBack = candles[i - 2];

//         // Calculate average volume for comparison
//         const avgVolume = candles
//             .slice(Math.max(0, i - 10), i)
//             .reduce((a, c) => a + c.volume, 0) / Math.min(10, i);

//         // Detect bullish order block
//         const isBullishOB = (
//             // Strong momentum after the potential order block
//             currentCandle.close > previousCandle.high &&
//             currentCandle.close > currentCandle.open &&
//             // Previous candle shows institutional interest
//             previousCandle.volume > avgVolume * 1.2 &&
//             // Price was previously moving down
//             twoCandlesBack.close > previousCandle.close &&
//             // Current candle shows strong buying
//             currentCandle.volume > avgVolume
//         );

//         // Detect bearish order block
//         const isBearishOB = (
//             // Strong momentum after the potential order block
//             currentCandle.close < previousCandle.low &&
//             currentCandle.close < currentCandle.open &&
//             // Previous candle shows institutional interest
//             previousCandle.volume > avgVolume * 1.2 &&
//             // Price was previously moving up
//             twoCandlesBack.close < previousCandle.close &&
//             // Current candle shows strong selling
//             currentCandle.volume > avgVolume
//         );

//         if (isBullishOB) {
//             signals.push({
//                 type: 'OrderBlock',
//                 symbol: 'OB▲',
//                 time: previousCandle.time,
//                 price: previousCandle.low,
//                 shape: 'box',
//                 name: 'Bullish Order Block',
//                 description: 'Institutional buying zone',
//                 extra: {
//                     orderBlockType: 'bullish',
//                     high: previousCandle.high,
//                     low: previousCandle.low,
//                     width: 3, // Reduced width for faster response
//                 }
//             });
//         } else if (isBearishOB) {
//             signals.push({
//                 type: 'OrderBlock',
//                 symbol: 'OB▼',
//                 time: previousCandle.time,
//                 price: previousCandle.high,
//                 shape: 'box',
//                 name: 'Bearish Order Block',
//                 description: 'Institutional selling zone',
//                 extra: {
//                     orderBlockType: 'bearish',
//                     high: previousCandle.high,
//                     low: previousCandle.low,
//                     width: 3, // Reduced width for faster response
//                 }
//             });
//         }
//     }

//     return signals;
// }

// --- Main function to get all signals ---
export function getAllVolumeSignals(candles: CandleData[]): VolumeSignal[] {
    return [
        ...detectBreakouts(candles),
        //...detectDivergence(candles),
        ...detectVolumeProfile(candles),
        ...detectLiquiditySpikes(candles),
        ...detectSMC(candles),
        ...detectOrderBlocks(candles), // Add the new order block detection
    ];
}
