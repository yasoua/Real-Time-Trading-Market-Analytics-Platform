import React, { useEffect, useRef } from 'react';
import { IChartApi, ISeriesApi, createChart, CrosshairMode, LineStyle, ColorType } from 'lightweight-charts';
import { calculateMACD } from '../utils/macdCalculator.ts';
import { CandleData } from '../types/chart.types';

interface MACDIndicatorProps {
    containerRef: React.RefObject<HTMLDivElement | null>;
    candleData: CandleData[];
    isDarkTheme: boolean;
    isVisible: boolean;
    onSyncTimeScale?: (chart: IChartApi) => void;
}

const MACDIndicator: React.FC<MACDIndicatorProps> = ({
    containerRef,
    candleData,
    isDarkTheme,
    isVisible,
    onSyncTimeScale
}) => {
    const chartRef = useRef<IChartApi | null>(null);
    const macdLineRef = useRef<ISeriesApi<'Line'> | null>(null);
    const signalLineRef = useRef<ISeriesApi<'Line'> | null>(null);
    const histogramRef = useRef<ISeriesApi<'Histogram'> | null>(null);

    // Initialize chart
    useEffect(() => {
        if (!containerRef.current || !isVisible || chartRef.current) return;

        const chartTheme = {
            layout: {
                background: { type: ColorType.Solid, color: isDarkTheme ? '#1E1E1E' : '#FFFFFF' },
                textColor: isDarkTheme ? '#D9D9D9' : '#191919',
            },
            grid: {
                vertLines: { color: isDarkTheme ? '#2B2B2B' : '#F0F3FA' },
                horzLines: { color: isDarkTheme ? '#2B2B2B' : '#F0F3FA' },
            },
            crosshair: {
                mode: CrosshairMode.Normal,
                vertLine: {
                    color: isDarkTheme ? '#4B5563' : '#9CA3AF',
                    style: LineStyle.Solid,
                },
                horzLine: {
                    color: isDarkTheme ? '#4B5563' : '#9CA3AF',
                    style: LineStyle.Solid,
                },
            },
            timeScale: {
                borderColor: isDarkTheme ? '#4B5563' : '#D1D5DB',
                timeVisible: true,
                secondsVisible: false,
                fixLeftEdge: false,
                fixRightEdge: false,
                rightOffset: 12,
                barSpacing: 6,
            },
            rightPriceScale: {
                borderColor: isDarkTheme ? '#4B5563' : '#D1D5DB',
                entireTextOnly: true,
            },
            handleScroll: {
                mouseWheel: true,
                pressedMouseMove: true,
                horzTouchDrag: true,
                vertTouchDrag: true,
            },
            handleScale: {
                mouseWheel: true,
                pinch: true,
                axisPressedMouseMove: {
                    time: true,
                    price: true,
                },
            },
        };

        // Create chart
        const chart = createChart(containerRef.current, {
            width: containerRef.current.clientWidth,
            height: 150,
            ...chartTheme,
            handleScale: {
                mouseWheel: true,
            },
            handleScroll: {
                mouseWheel: true,
                pressedMouseMove: true,
            },
        });

        // Add MACD line series
        const macdLine = chart.addLineSeries({
            color: '#2196F3',
            lineWidth: 2,
            priceFormat: {
                type: 'price',
                precision: 2,
                minMove: 0.01,
            },
            title: 'MACD',
        });

        // Add signal line series
        const signalLine = chart.addLineSeries({
            color: '#FF9800',
            lineWidth: 2,
            priceFormat: {
                type: 'price',
                precision: 2,
                minMove: 0.01,
            },
            title: 'Signal',
        });

        // Add histogram series
        const histogram = chart.addHistogramSeries({
            color: '#26a69a',
            priceFormat: {
                type: 'price',
                precision: 2,
                minMove: 0.01,
            },
            priceScaleId: 'right',
            title: 'Histogram',
        });

        // Add zero line
        chart.addLineSeries({
            color: 'rgba(200, 200, 200, 0.3)',
            lineWidth: 1,
            lineStyle: LineStyle.Dashed,
            priceScaleId: 'right',
        }).setData([
            { time: Math.floor(Date.now() / 1000) - 100000 as any, value: 0 },
            { time: Math.floor(Date.now() / 1000) + 100000 as any, value: 0 }
        ]);

        chartRef.current = chart;
        macdLineRef.current = macdLine;
        signalLineRef.current = signalLine;
        histogramRef.current = histogram;

        // Sync time scales if needed
        if (onSyncTimeScale) {
            onSyncTimeScale(chart);
        }

        // Clean up on unmount
        return () => {
            chart.remove();
            chartRef.current = null;
            macdLineRef.current = null;
            signalLineRef.current = null;
            histogramRef.current = null;
        };
    }, [containerRef, isDarkTheme, isVisible, onSyncTimeScale]);

    // Update chart theme when it changes
    useEffect(() => {
        if (!chartRef.current) return;

        chartRef.current.applyOptions({
            layout: {
                background: { type: ColorType.Solid, color: isDarkTheme ? '#1E1E1E' : '#FFFFFF' },
                textColor: isDarkTheme ? '#D9D9D9' : '#191919',
            },
            grid: {
                vertLines: { color: isDarkTheme ? '#2B2B2B' : '#F0F3FA' },
                horzLines: { color: isDarkTheme ? '#2B2B2B' : '#F0F3FA' },
            },
        });
    }, [isDarkTheme]);

    // Calculate and display MACD
    useEffect(() => {
        if (
            !chartRef.current ||
            !macdLineRef.current ||
            !signalLineRef.current ||
            !histogramRef.current ||
            !isVisible ||
            candleData.length === 0
        ) return;

        try {
            const { macdLine, signalLine, histogram } = calculateMACD(candleData);

            if (macdLine.length > 0) {
                macdLineRef.current.setData(macdLine);
            }

            if (signalLine.length > 0) {
                signalLineRef.current.setData(signalLine);
            }

            if (histogram.length > 0) {
                histogramRef.current.setData(histogram);
            }

            // Fit content after data is loaded
            //chartRef.current.timeScale().fitContent();
        } catch (error) {
            console.error('Error updating MACD data:', error);
        }
    }, [candleData, isVisible]);

    // Handle container resize
    useEffect(() => {
        if (!containerRef.current || !chartRef.current || !isVisible) return;

        const resizeObserver = new ResizeObserver(() => {
            if (containerRef.current && chartRef.current) {
                chartRef.current.applyOptions({
                    width: containerRef.current.clientWidth
                });
                chartRef.current.timeScale().fitContent();
            }
        });

        resizeObserver.observe(containerRef.current);

        return () => {
            if (containerRef.current) {
                resizeObserver.unobserve(containerRef.current);
            }
        };
    }, [containerRef, isVisible]);

    return null; // This component doesn't render anything directly
};

export default MACDIndicator;
