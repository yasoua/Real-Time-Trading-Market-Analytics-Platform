// components/IndicatorChart.tsx
import React, { useRef, useEffect } from 'react';
import { createChart, IChartApi, ISeriesApi, LineStyle, ColorType } from 'lightweight-charts';

interface IndicatorChartProps {
    width: number;
    height: number;
    isDarkTheme: boolean;
    visible: boolean;
}

const IndicatorChart = React.forwardRef<{ chart: IChartApi | null, rsiSeries: ISeriesApi<'Line'> | null }, IndicatorChartProps>(
    ({ width, height, isDarkTheme, visible }, ref) => {
        const chartRef = useRef<HTMLDivElement>(null);
        const chartInstanceRef = useRef<IChartApi | null>(null);
        const rsiSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);

        useEffect(() => {
            if (!chartRef.current || chartInstanceRef.current) return;

            const chart = createChart(chartRef.current, {
                width,
                height,
                layout: {
                    background: { type: ColorType.Solid, color: isDarkTheme ? '#1E1E1E' : '#FFFFFF' },
                    textColor: isDarkTheme ? '#D9D9D9' : '#191919',
                },
                grid: {
                    vertLines: { color: isDarkTheme ? '#2B2B2B' : '#F0F3FA' },
                    horzLines: { color: isDarkTheme ? '#2B2B2B' : '#F0F3FA' },
                },
                handleScale: false,
            });

            chartInstanceRef.current = chart;

            // Add RSI series
            const rsiSeries = chart.addLineSeries({
                color: '#FF9800',
                lineWidth: 2,
                priceLineVisible: false,
            });
            rsiSeriesRef.current = rsiSeries;

            // Add reference lines
            chart.addLineSeries({
                color: 'rgba(200, 200, 200, 0.3)',
                lineWidth: 1,
                lineStyle: LineStyle.Dashed,
            }).setData([
                { time: 0 as any, value: 70 },
                { time: 999999999999 as any, value: 70 }
            ]);

            chart.addLineSeries({
                color: 'rgba(200, 200, 200, 0.3)',
                lineWidth: 1,
                lineStyle: LineStyle.Dashed,
            }).setData([
                { time: 0 as any, value: 30 },
                { time: 999999999999 as any, value: 30 }
            ]);

            return () => {
                chartInstanceRef.current?.remove();
                chartInstanceRef.current = null;
            };
        }, [isDarkTheme]);

        useEffect(() => {
            if (chartInstanceRef.current) {
                chartInstanceRef.current.applyOptions({ width, height });
            }
        }, [width, height]);

        React.useImperativeHandle(ref, () => ({
            chart: chartInstanceRef.current,
            rsiSeries: rsiSeriesRef.current,
        }));

        return (
            <div
                ref={chartRef}
                className={`w-full border-t border-gray-200 dark:border-gray-700 ${!visible && 'hidden'}`}
                style={{ height }}
            />
        );
    }
);

export default IndicatorChart;
