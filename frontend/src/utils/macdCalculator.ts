// MACD (Moving Average Convergence Divergence) Calculator
import { CandleData } from '../types/chart.types';
import { Time } from 'lightweight-charts';

// Calculate EMA (Exponential Moving Average)
function calculateEMA(data: number[], period: number): number[] {
    const k = 2 / (period + 1);
    const emaData: number[] = [];
    let ema = data.slice(0, period).reduce((sum, price) => sum + price, 0) / period;

    emaData.push(ema);

    for (let i = period; i < data.length; i++) {
        ema = (data[i] - ema) * k + ema;
        emaData.push(ema);
    }

    return emaData;
}

// Calculate MACD for a series of candles
export function calculateMACD(
    candles: CandleData[],
    fastPeriod: number = 12,
    slowPeriod: number = 26,
    signalPeriod: number = 9
): {
    macdLine: { time: Time; value: number }[],
    signalLine: { time: Time; value: number }[],
    histogram: { time: Time; value: number; color: string }[]
} {
    if (!candles || candles.length < Math.max(fastPeriod, slowPeriod) + signalPeriod) {
        return { macdLine: [], signalLine: [], histogram: [] };
    }

    try {
        // Extract closing prices
        const closePrices = candles.map(candle => candle.close);

        // Calculate fast and slow EMAs
        const fastEMA = calculateEMA(closePrices, fastPeriod);
        const slowEMA = calculateEMA(closePrices, slowPeriod);

        // Calculate MACD line (difference between fast and slow EMAs)
        // We need to align the arrays first
        const macdValues: number[] = [];
        const startIndex = slowPeriod - 1; // slow EMA has fewer values than the input data

        for (let i = 0; i < fastEMA.length - (slowPeriod - fastPeriod); i++) {
            const fastIndex = i + (slowPeriod - fastPeriod);
            macdValues.push(fastEMA[fastIndex] - slowEMA[i]);
        }

        // Calculate signal line (EMA of MACD line)
        const signalValues = calculateEMA(macdValues, signalPeriod);

        // Calculate histogram (MACD line - signal line)
        const histogramValues: number[] = [];
        for (let i = 0; i < signalValues.length; i++) {
            histogramValues.push(macdValues[i + signalPeriod - 1] - signalValues[i]);
        }

        // Format for charting library
        const macdLine: { time: Time; value: number }[] = [];
        const signalLine: { time: Time; value: number }[] = [];
        const histogram: { time: Time; value: number; color: string }[] = [];

        const offset = startIndex + signalPeriod;

        for (let i = 0; i < histogramValues.length; i++) {
            const candle = candles[i + offset];
            if (!candle || !candle.time) continue;

            const macdValue = macdValues[i + signalPeriod - 1];
            const signalValue = signalValues[i];
            const histValue = histogramValues[i];

            macdLine.push({ time: candle.time, value: macdValue });
            signalLine.push({ time: candle.time, value: signalValue });
            histogram.push({
                time: candle.time,
                value: histValue,
                color: histValue >= 0 ?
                    (histValue > (i > 0 ? histogramValues[i - 1] : 0) ? '#26a69a' : '#4CAF50') :
                    (histValue < (i > 0 ? histogramValues[i - 1] : 0) ? '#EF5350' : '#E91E63')
            });
        }

        return { macdLine, signalLine, histogram };
    } catch (error) {
        console.error('Error calculating MACD:', error);
        return { macdLine: [], signalLine: [], histogram: [] };
    }
}
