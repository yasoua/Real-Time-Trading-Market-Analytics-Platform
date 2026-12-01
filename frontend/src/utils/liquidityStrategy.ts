import { CandleData, SignalType } from '../types/chart.types';
import { IndicatorEngine, StructureAnalysis, LiquidityZoneDetector } from './modularStrategy.ts';

// Define interfaces for signals
interface SignalConfig {
    rsiPeriod?: number;
    atrPeriod?: number;
    swingLookback?: number;
    liquidityLookahead?: number;
}

export interface Signal {
    event: SignalType;
    direction: 'bullish' | 'bearish';
    priceLevel: string;
    time: number;
    confidence: number;
    candleHigh?: number;
    candleLow?: number;
}

export interface DivergenceSignal {
    event: string; // e.g., "bullish_divergence"
    direction: 'bullish' | 'bearish';
    priceLevel: string;
    time: number;
    confidence: number;
    rsiValue?: string;
    description?: string;
}

export interface ThreeWaveSignal {
    time: number;
    type: 'bullish_reversal' | 'bearish_reversal';
    pivots: number[];      // the three pivot candle indices
    prices: number[];      // their price values
    rsis: number[];        // RSI values at each pivot
    strength: number;      // computed divergence strength
}

// Utility functions
function calculateRSI(candles: CandleData[], period: number = 14): number[] {
    return IndicatorEngine.calculateRSI(candles, period);
}

function calculateATR(candles: CandleData[], period: number = 14): number[] {
    return IndicatorEngine.calculateATR(candles, period);
}

// Swing High/Low Detection
function detectSwingPoints(candles: CandleData[], lookback: number = 3): { swingHighs: number[]; swingLows: number[] } {
    if (!candles || candles.length < lookback * 2 + 1) {
        return { swingHighs: [], swingLows: [] };
    }

    const swingHighs = StructureAnalysis.detectSwingHighs(candles, lookback);
    const swingLows = StructureAnalysis.detectSwingLows(candles, lookback);

    return { swingHighs, swingLows };
}

// Liquidity Zone Detection
function detectLiquidityZones(
    candles: CandleData[],
    swingPoints: { swingHighs: number[]; swingLows: number[] },
    lookahead: number = 3
): any[] {
    if (!candles || candles.length === 0) return [];
    if (!swingPoints.swingHighs.length && !swingPoints.swingLows.length) return [];

    try {
        const validSwingHighs = swingPoints.swingHighs.filter(idx => idx >= 0 && idx < candles.length);
        const validSwingLows = swingPoints.swingLows.filter(idx => idx >= 0 && idx < candles.length);

        const zones = LiquidityZoneDetector.detectZones(candles, validSwingHighs, validSwingLows, lookahead);
        return zones.filter(zone => zone && zone.triggerCandle);
    } catch (error) {
        console.error('Error detecting liquidity zones:', error);
        return [];
    }
}

// Confirmation Filters
function applyConfirmationFilters(
    zone: any,
    candles: CandleData[],
    rsi: number[],
    atr: number[],
    rsiThresholds = { bullish: 30, bearish: 70 },
    atrMultiplier = 1.0
): boolean {
    if (!zone?.triggerCandle || !zone?.level) return false;

    const triggerTime = Number(zone.triggerCandle.time);
    const index = candles.findIndex(c => Number(c.time) === triggerTime);
    if (index === -1 || index >= rsi.length || index >= atr.length) return false;

    const rsiValue = rsi[index];
    const atrValue = atr[index];
    const candle = candles[index];

    const isRSIextreme =
        (zone.type === 'bullish' && rsiValue < rsiThresholds.bullish) ||
        (zone.type === 'bearish' && rsiValue > rsiThresholds.bearish);

    const isBigMove =
        (zone.type === 'bullish' && candle.high > zone.level + atrValue * atrMultiplier) ||
        (zone.type === 'bearish' && candle.low < zone.level - atrValue * atrMultiplier);

    return isRSIextreme && isBigMove;
}

// FIXED: Improved trend detection and swing collection
function detectTrendAndSwings(
    candles: CandleData[],
    lookback: number = 10
): {
    trend: 'up' | 'down' | 'none';
    swingIndices: number[];  // last 3 pivot indices in that trend
} {
    //console.log(`[detectTrendAndSwings] Starting with ${candles.length} candles, lookback: ${lookback}`);

    // 1. Find all swing highs/lows
    const highs = StructureAnalysis.detectSwingHighs(candles, lookback);
    const lows = StructureAnalysis.detectSwingLows(candles, lookback);

    //console.log(`[detectTrendAndSwings] Found ${highs.length} swing highs, ${lows.length} swing lows`);

    if (highs.length === 0 && lows.length === 0) {
        //console.log('[detectTrendAndSwings] No swing points found');
        return { trend: 'none', swingIndices: [] };
    }

    // 2. Combine and sort chronologically
    const allPivots = [
        ...highs.map(i => ({ idx: i, type: 'high' as const, price: candles[i].high })),
        ...lows.map(i => ({ idx: i, type: 'low' as const, price: candles[i].low }))
    ].sort((a, b) => a.idx - b.idx);

    //console.log(`[detectTrendAndSwings] Total pivots: ${allPivots.length}`);
    //console.log(`[detectTrendAndSwings] Last 5 pivots:`, allPivots.slice(-5).map(p => `${p.type}@${p.idx}(${p.price.toFixed(2)})`));

    if (allPivots.length < 3) {
        //console.log('[detectTrendAndSwings] Less than 3 pivots found');
        return { trend: 'none', swingIndices: [] };
    }

    // 3. IMPROVED: Look for alternating pattern and collect last 3 pivots
    // We need alternating high-low or low-high pattern
    const last3Pivots: typeof allPivots = [];

    // Start from the end and work backwards, ensuring alternating pattern
    let lastType: 'high' | 'low' | null = null;

    for (let i = allPivots.length - 1; i >= 0 && last3Pivots.length < 3; i--) {
        const current = allPivots[i];

        // First pivot or alternating pattern
        if (lastType === null || current.type !== lastType) {
            last3Pivots.unshift(current);
            lastType = current.type;
        }
    }

    if (last3Pivots.length < 3) {
        //console.log(`[detectTrendAndSwings] Could not find 3 alternating pivots, found: ${last3Pivots.length}`);
        return { trend: 'none', swingIndices: [] };
    }

    //console.log(`[detectTrendAndSwings] Last 3 alternating pivots:`,
    //last3Pivots.map(p => `${p.type}@${p.idx}(${p.price.toFixed(2)})`));

    // 4. Determine trend based on the pattern
    const [p1, p2, p3] = last3Pivots;
    let trend: 'up' | 'down' | 'none' = 'none';

    // For downtrend: we want Low -> High -> Low pattern with declining lows
    if (p1.type === 'low' && p2.type === 'high' && p3.type === 'low') {
        if (p3.price < p1.price) { // Lower low
            trend = 'down';
            //console.log(`[detectTrendAndSwings] Detected DOWNTREND: Low(${p1.price.toFixed(2)}) -> High(${p2.price.toFixed(2)}) -> Lower Low(${p3.price.toFixed(2)})`);
        }
    }
    // For uptrend: we want High -> Low -> High pattern with rising highs
    else if (p1.type === 'high' && p2.type === 'low' && p3.type === 'high') {
        if (p3.price > p1.price) { // Higher high
            trend = 'up';
            //console.log(`[detectTrendAndSwings] Detected UPTREND: High(${p1.price.toFixed(2)}) -> Low(${p2.price.toFixed(2)}) -> Higher High(${p3.price.toFixed(2)})`);
        }
    }

    const swingIndices = last3Pivots.map(p => p.idx);
    //console.log(`[detectTrendAndSwings] Final result - Trend: ${trend}, Indices: [${swingIndices.join(', ')}]`);

    return { trend, swingIndices };
}

// FIXED: Improved three-wave divergence detection with bounds checking
function detectThreeWaveDivergence(
    candles: CandleData[],
    rsi: number[],
    lookback: number = 10
): ThreeWaveSignal | null {
    //console.log(`[detectThreeWaveDivergence] Starting with ${candles.length} candles, RSI length: ${rsi.length}`);

    if (!candles || candles.length < 30 || !rsi || rsi.length < 30) {
        //console.log('[detectThreeWaveDivergence] Insufficient data');
        return null;
    }

    const { trend, swingIndices } = detectTrendAndSwings(candles, lookback);

    if (trend === 'none' || swingIndices.length !== 3) {
        //console.log(`[detectThreeWaveDivergence] No valid trend found. Trend: ${trend}, Swing count: ${swingIndices.length}`);
        return null;
    }

    const [i1, i2, i3] = swingIndices;

    // FIXED: Check if indices are within bounds of RSI array
    if (Math.max(i1, i2, i3) >= rsi.length) {
        //console.log(`[detectThreeWaveDivergence] RSI indices out of bounds: [${i1}, ${i2}, ${i3}] vs RSI length ${rsi.length}`);
        return null;
    }

    // Get prices based on trend direction
    const p1 = (trend === 'down' ? candles[i1].low : candles[i1].high);
    const p2 = (trend === 'down' ? candles[i2].high : candles[i2].low); // Middle pivot is opposite
    const p3 = (trend === 'down' ? candles[i3].low : candles[i3].high);

    const r1 = rsi[i1];
    const r2 = rsi[i2];
    const r3 = rsi[i3];

    //console.log(`[detectThreeWaveDivergence] Trend: ${trend}`);
    //console.log(`[detectThreeWaveDivergence] Prices: [${p1.toFixed(2)}, ${p2.toFixed(2)}, ${p3.toFixed(2)}]`);
    //console.log(`[detectThreeWaveDivergence] RSI: [${r1.toFixed(2)}, ${r2.toFixed(2)}, ${r3.toFixed(2)}]`);

    // FIXED: Improved divergence detection with more relaxed conditions
    let divergenceFound = false;
    let signalType: 'bullish_reversal' | 'bearish_reversal';
    let strength = 0;

    if (trend === 'down') {
        // FIXED: Relaxed bullish divergence conditions
        // In downtrend, look for bullish divergence
        // Price: Lower lows (p3 <= p1), but RSI: Higher lows (r3 >= r1)
        const priceLowerLow = p3 <= p1;
        const rsiHigherLow = r3 >= r1;

        // Alternative condition: RSI making higher low while price is flat or slightly lower
        const rsiSignificantlyHigher = r3 > r1 * 1.1; // RSI is at least 10% higher
        const priceNotMuchLower = p3 >= p1 * 0.95;    // Price is not more than 5% lower

        if ((priceLowerLow && rsiHigherLow) || (rsiSignificantlyHigher && priceNotMuchLower)) {
            divergenceFound = true;
            signalType = 'bullish_reversal';

            // Calculate strength based on the magnitude of divergence
            const priceDecline = Math.abs((p1 - p3) / p1); // Percentage decline in price
            const rsiIncrease = Math.max(0, (r3 - r1) / 100);  // RSI increase as percentage
            strength = Math.min(1, Math.max(0.1, (priceDecline + rsiIncrease) / 2));

            //console.log(`[detectThreeWaveDivergence] BULLISH DIVERGENCE detected!`);
            //console.log(`[detectThreeWaveDivergence] Price decline: ${(priceDecline * 100).toFixed(2)}%, RSI increase: ${(rsiIncrease * 100).toFixed(2)}%`);
        }
    }
    else if (trend === 'up') {
        // FIXED: Relaxed bearish divergence conditions  
        // In uptrend, look for bearish divergence  
        // Price: Higher highs (p3 >= p1), but RSI: Lower highs (r3 <= r1)
        const priceHigherHigh = p3 >= p1;
        const rsiLowerHigh = r3 <= r1;

        // Alternative condition: RSI making lower high while price is flat or slightly higher
        const rsiSignificantlyLower = r3 < r1 * 0.9; // RSI is at least 10% lower
        const priceNotMuchHigher = p3 <= p1 * 1.05;  // Price is not more than 5% higher

        if ((priceHigherHigh && rsiLowerHigh) || (rsiSignificantlyLower && priceNotMuchHigher)) {
            divergenceFound = true;
            signalType = 'bearish_reversal';

            // Calculate strength
            const priceIncrease = Math.abs((p3 - p1) / p1); // Percentage increase in price
            const rsiDecrease = Math.max(0, (r1 - r3) / 100);  // RSI decrease as percentage
            strength = Math.min(1, Math.max(0.1, (priceIncrease + rsiDecrease) / 2));

            //console.log(`[detectThreeWaveDivergence] BEARISH DIVERGENCE detected!`);
            //console.log(`[detectThreeWaveDivergence] Price increase: ${(priceIncrease * 100).toFixed(2)}%, RSI decrease: ${(rsiDecrease * 100).toFixed(2)}%`);
        }
    }

    if (!divergenceFound) {
        //console.log(`[detectThreeWaveDivergence] No divergence found for ${trend} trend`);
        return null;
    }

    const signal: ThreeWaveSignal = {
        time: Number(candles[i3].time),
        type: signalType!,
        pivots: swingIndices,
        prices: [p1, p2, p3],
        rsis: [r1, r2, r3],
        strength
    };

    //console.log(`[detectThreeWaveDivergence] Generated signal:`, signal);
    return signal;
}

// Main Signal Generator - ENHANCED with better debugging
export function generateSignals(
    candles: CandleData[],
    config: SignalConfig = {}
): (Signal | DivergenceSignal | ThreeWaveSignal)[] {
    //console.log(`[generateSignals] Starting with ${candles.length} candles`);

    if (!candles || candles.length < 30) {
        //console.log('[generateSignals] Insufficient candles');
        return [];
    }

    const {
        rsiPeriod = 14,
        atrPeriod = 14,
        swingLookback = 3,
        liquidityLookahead = 5
    } = config;

    try {
        const rsi = calculateRSI(candles, rsiPeriod);
        const atr = calculateATR(candles, atrPeriod);

        //console.log(`[generateSignals] Calculated RSI length: ${rsi.length}, ATR length: ${atr.length}`);

        if (rsi.length === 0 || atr.length === 0) {
            //console.log('[generateSignals] No RSI or ATR data');
            return [];
        }

        // Generate liquidity signals
        const swingPoints = detectSwingPoints(candles, swingLookback);
        //console.log(`[generateSignals] Swing points - Highs: ${swingPoints.swingHighs.length}, Lows: ${swingPoints.swingLows.length}`);

        const liquidityZones = detectLiquidityZones(candles, swingPoints, liquidityLookahead);
        //console.log(`[generateSignals] Liquidity zones: ${liquidityZones.length}`);

        const baseSignals = liquidityZones.map(zone => {
            const confirmed = applyConfirmationFilters(zone, candles, rsi, atr);
            return {
                event: confirmed ? 'confirmed_breakout' : 'liquidity_grab',
                direction: zone.type,
                priceLevel: zone.level.toFixed(2),
                time: zone.triggerCandle.time,
                confidence: confirmed ? 1 : 0.5,
                candleHigh: zone.triggerCandle.high,
                candleLow: zone.triggerCandle.low
            } as Signal;
        });

        // FIXED: Generate three-wave divergence signal with better parameters and use safe candle indices
        //console.log('[generateSignals] Attempting to detect three-wave divergence...');
        // IMPORTANT: Use lookback from params to make it configurable
        const threeWaveSignal = detectThreeWaveDivergence(
            candles, // Ensure we only use candles with RSI data   .slice(0, rsi.length)
            rsi,
            swingLookback + 2 // Increased lookback for better trend detection
        );

        if (threeWaveSignal) {
            //console.log('[generateSignals] Three-wave signal generated successfully:', threeWaveSignal.type);
        } else {
            //console.log('[generateSignals] No three-wave signal detected');
        }

        const divergenceSignals = threeWaveSignal ? [threeWaveSignal] : [];

        const allSignals = [...baseSignals, ...divergenceSignals];
        //console.log(`[generateSignals] Total signals generated: ${allSignals.length} (Base: ${baseSignals.length}, Divergence: ${divergenceSignals.length})`);

        return allSignals;

    } catch (error) {
        console.error('[generateSignals] Error generating signals:', error);
        return [];
    }
}
