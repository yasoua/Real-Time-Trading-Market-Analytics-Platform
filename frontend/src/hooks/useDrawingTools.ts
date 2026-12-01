import { useRef, useState, useCallback, useEffect } from 'react';
import { MouseEventParams, LineStyle, UTCTimestamp, ISeriesApi } from 'lightweight-charts';
import { DrawingTool } from '../types/chart.types';
import debounce from 'lodash.debounce';

interface UseDrawingToolsProps {
    chartInstanceRef: React.MutableRefObject<any>;
    candleSeriesRef: React.MutableRefObject<any>;
    candleDataRef: React.MutableRefObject<any[]>;
    selectedTool: DrawingTool;
    isDarkTheme: boolean;
}

export const useDrawingTools = ({
    chartInstanceRef,
    candleSeriesRef,
    candleDataRef,
    selectedTool,
    isDarkTheme,
}: UseDrawingToolsProps) => {
    // Drawing tools state
    const [activeDrawing, setActiveDrawing] = useState<any>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [drawings, setDrawings] = useState<any[]>([]);
    const drawingStartRef = useRef<{
        x: number;
        y: number;
        price: number;
        time: number;
    } | null>(null);
    const chartObjectsRef = useRef<(ISeriesApi<'Line'> | null)[]>([]);

    // Track if we're in the first or second click of a multi-click drawing
    const [drawingStage, setDrawingStage] = useState<'idle' | 'first-click' | 'completed'>('idle');

    // Debounce state updates for activeDrawing
    const debouncedSetActiveDrawing = useCallback(
        debounce((drawing) => setActiveDrawing(drawing), 16), // Use 16ms for smoother updates (60fps)
        []
    );

    // Determines the time increment based on the visible time range
    const getTimeIncrement = useCallback(() => {
        if (!chartInstanceRef.current || !candleDataRef.current.length) return 60000; // Default to 1 minute

        const timeScale = chartInstanceRef.current.timeScale();
        const visibleRange = timeScale.getVisibleRange();

        if (!visibleRange) return 60000;

        // Calculate the range width in ms
        const rangeStartTime = typeof visibleRange.from === 'number'
            ? visibleRange.from * 1000
            : typeof visibleRange.from === 'object' && 'year' in visibleRange.from
                ? new Date(visibleRange.from.year, visibleRange.from.month - 1, visibleRange.from.day).getTime()
                : new Date(visibleRange.from).getTime();

        const rangeEndTime = typeof visibleRange.to === 'number'
            ? visibleRange.to * 1000
            : typeof visibleRange.to === 'object' && 'year' in visibleRange.to
                ? new Date(visibleRange.to.year, visibleRange.to.month - 1, visibleRange.to.day).getTime()
                : new Date(visibleRange.to).getTime();

        const rangeWidth = rangeEndTime - rangeStartTime;

        // Determine increment based on range width
        // 5% of visible range or at least 60 seconds
        return Math.max(rangeWidth * 0.05, 60000);
    }, [chartInstanceRef]);

    // Helper function to get logical coordinates from mouse event
    const getLogicalCoordinates = useCallback((
        param: MouseEventParams
    ): { time: number; price: number } | null => {
        if (!chartInstanceRef.current || !param.point) {
            return null;
        }

        const chart = chartInstanceRef.current;
        const timeScale = chart.timeScale();
        if (!timeScale) return null;

        const priceScale = chart.priceScale('right');

        // Get time from x coordinate using coordinateToTime
        const rawTime = timeScale.coordinateToTime(param.point.x);
        let time: number;
        if (rawTime === null) {
            // Handle future time area
            const visibleRange = timeScale.getVisibleRange();
            if (!visibleRange) return null;

            // Calculate based on logical range instead of pixel width
            const logicalRange = timeScale.getVisibleLogicalRange();
            const visibleLogicalWidth = logicalRange ? (logicalRange.to - logicalRange.from) : 100;
            const timePerPixel = (Number(visibleRange.to) - Number(visibleRange.from)) / visibleLogicalWidth;

            const pixelOffset = param.point.x - timeScale.coordinateToLogical(0);
            const timeOffset = pixelOffset * timePerPixel;

            time = Number(visibleRange.from) + timeOffset;
        } else {
            // Handle past time area
            if (typeof rawTime === 'number') {
                time = rawTime;
            } else if ('year' in rawTime) {
                time = new Date(rawTime.year, rawTime.month - 1, rawTime.day).getTime() / 1000;
            } else {
                return null;
            }
        }

        // Get price from Y coordinate
        let price: number | undefined;
        if (candleSeriesRef.current) {
            price = candleSeriesRef.current.coordinateToPrice(param.point.y);
        } else if (param.seriesData && param.seriesData.size > 0) {
            const firstSeriesData = Array.from(param.seriesData.values())[0];
            if (firstSeriesData) {
                price = 'value' in firstSeriesData ? firstSeriesData.value :
                    'close' in firstSeriesData ? firstSeriesData.close :
                        0;
            }
        } else {
            price = priceScale?.coordinateToPrice(param.point.y) || 0;
        }

        return { time, price: price ?? 0 };
    }, [chartInstanceRef, candleSeriesRef]);

    // Ensure drawing data is sorted by time before being set
    const sortDrawingDataByTime = useCallback((data: any[]) => {
        return data.sort((a, b) => a.time - b.time);
    }, []);

    useEffect(() => {
        if (drawings.length > 0) {
            const sortedDrawings = sortDrawingDataByTime(drawings);
            setDrawings(sortedDrawings);
        }
    }, [drawings, sortDrawingDataByTime]);

    // Helper function to create a new drawing
    const createNewDrawing = useCallback((
        tool: DrawingTool,
        startPrice: number,
        startTime: number
    ) => {
        const baseDrawing = {
            tool,
            visible: true,
            id: Date.now().toString(),
            createdAt: new Date().toISOString()
        };

        // Default time increment for preview
        const timeIncrement = Math.max(getTimeIncrement(), 60000 / 1000);;
        const defaultEndTime = startTime + timeIncrement;

        // Create different types of drawings based on the selected tool
        switch (tool) {
            case 'trendline':
            case 'ray':
            case 'infoline':
            case 'extendedline':
                return {
                    ...baseDrawing,
                    type: 'line',
                    points: [
                        { price: startPrice, time: startTime },
                        { price: startPrice, time: defaultEndTime }
                    ],
                    options: {
                        color: isDarkTheme ? '#FFFFFF' : '#000000',
                        lineWidth: 2,
                        lineStyle: LineStyle.Solid,
                        extendLeft: tool === 'extendedline' || tool === 'infoline',
                        extendRight: tool === 'extendedline' || tool === 'ray' || tool === 'infoline'
                    }
                };
            case 'parallel':
                return {
                    ...baseDrawing,
                    type: 'channel',
                    points: [
                        { price: startPrice, time: startTime },
                        { price: startPrice, time: defaultEndTime },
                        { price: startPrice + 100, time: startTime }
                    ],
                    options: {
                        color: isDarkTheme ? '#FFFFFF' : '#000000',
                        lineWidth: 1,
                        lineStyle: LineStyle.Solid,
                        background: 'rgba(59, 130, 246, 0.1)'
                    }
                };
            case 'fib-retracement':
                return {
                    ...baseDrawing,
                    type: 'fibonacci',
                    points: [
                        { price: startPrice, time: startTime },
                        { price: startPrice + 1000, time: defaultEndTime }
                    ],
                    options: {
                        levels: [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1],
                        colors: {
                            line: isDarkTheme ? '#FFFFFF' : '#000000',
                            level: isDarkTheme ? '#D1D5DB' : '#6B7280'
                        },
                        lineWidth: 1,
                        extendRight: true
                    }
                };
            case 'arrow':
                return {
                    ...baseDrawing,
                    type: 'arrow',
                    points: [
                        { price: startPrice, time: startTime },
                        { price: startPrice + 500, time: defaultEndTime }
                    ],
                    options: {
                        color: isDarkTheme ? '#FFFFFF' : '#000000',
                        width: 2,
                        direction: 'up'
                    }
                };
            default:
                return baseDrawing;
        }
    }, [isDarkTheme, getTimeIncrement]);

    // Helper function to update an active drawing
    const updateActiveDrawing = useCallback((
        drawing: any,
        tool: DrawingTool,
        startPoint: { price: number; time: number },
        currentPoint: { price: number; time: number }
    ) => {
        // Ensure times are valid
        let endTime = currentPoint.time;
        if (isNaN(endTime)) {
            endTime = startPoint.time + getTimeIncrement() / 1000;
        }

        // Update the drawing based on tool type
        switch (tool) {
            case 'trendline':
            case 'ray':
            case 'infoline':
            case 'extendedline':
                return {
                    ...drawing,
                    points: [
                        { price: startPoint.price, time: startPoint.time },
                        { price: currentPoint.price, time: endTime }
                    ]
                };
            case 'parallel':
                const priceDiff = currentPoint.price - startPoint.price;
                return {
                    ...drawing,
                    points: [
                        { price: startPoint.price, time: startPoint.time },
                        { price: currentPoint.price, time: endTime },
                        { price: startPoint.price + priceDiff, time: startPoint.time }
                    ]
                };
            case 'fib-retracement':
                return {
                    ...drawing,
                    points: [
                        { price: startPoint.price, time: startPoint.time },
                        { price: currentPoint.price, time: endTime }
                    ]
                };
            case 'arrow':
                return {
                    ...drawing,
                    points: [
                        { price: startPoint.price, time: startPoint.time },
                        { price: currentPoint.price, time: endTime }
                    ],
                    options: {
                        ...drawing.options,
                        direction: currentPoint.price > startPoint.price ? 'up' : 'down'
                    }
                };
            default:
                return drawing;
        }
    }, [getTimeIncrement]);

    // Handle mouse down for drawing
    const handleChartMouseDown = useCallback((param: MouseEventParams) => {
        if (!selectedTool || !chartInstanceRef.current) return;

        const coordinates = getLogicalCoordinates(param);
        if (!coordinates) return;

        const { time, price } = coordinates;

        // If we're already in the first click phase, this is the second click - complete the drawing
        if (drawingStage === 'first-click' && activeDrawing) {
            // Update with final position and save
            const finalDrawing = updateActiveDrawing(
                activeDrawing,
                selectedTool,
                {
                    price: drawingStartRef.current?.price || 0,
                    time: drawingStartRef.current?.time || 0,
                },
                { price, time }
            );

            // Save the drawing
            setDrawings(prev => [...prev, finalDrawing]);

            // Reset drawing state
            setActiveDrawing(null);
            setIsDrawing(false);
            setDrawingStage('completed');
            drawingStartRef.current = null;

            // After a brief delay, reset to idle state
            setTimeout(() => {
                setDrawingStage('idle');
            }, 100);

            return;
        }

        // First click - start drawing
        const point = { x: param.point?.x || 0, y: param.point?.y || 0, price, time };
        drawingStartRef.current = point;

        // Create a new drawing that will follow the cursor
        const newDrawing = createNewDrawing(selectedTool, price, time);
        setActiveDrawing(newDrawing);

        // Start drawing mode
        setIsDrawing(true);
        setDrawingStage('first-click');
    }, [
        selectedTool,
        getLogicalCoordinates,
        createNewDrawing,
        chartInstanceRef,
        activeDrawing,
        updateActiveDrawing,
        drawingStage
    ]);

    // Handle mouse move for drawing
    const handleChartMouseMove = useCallback(
        (param: MouseEventParams) => {
            if (!isDrawing || !drawingStartRef.current || !activeDrawing || !selectedTool) return;

            const coordinates = getLogicalCoordinates(param);
            if (!coordinates) return;

            const { time, price } = coordinates;

            // Update active drawing to follow cursor
            const updatedDrawing = updateActiveDrawing(
                activeDrawing,
                selectedTool,
                {
                    price: drawingStartRef.current.price,
                    time: drawingStartRef.current.time,
                },
                { price, time }
            );

            debouncedSetActiveDrawing(updatedDrawing);
        },
        [
            isDrawing,
            activeDrawing,
            selectedTool,
            getLogicalCoordinates,
            updateActiveDrawing,
            debouncedSetActiveDrawing
        ]
    );

    // Handle mouse up for drawing
    const handleChartMouseUp = useCallback(() => {
        // Only complete the drawing on mouse up if this is the first click
        // and we want to support drag-to-complete
        if (isDrawing && activeDrawing && drawingStage === 'first-click') {
            // For now, we'll keep the drawing active and wait for the second click
            // We don't reset state here as we want to support the multi-click process
        }
    }, [isDrawing, activeDrawing, drawingStage]);

    // Clear all drawings
    const clearDrawings = useCallback(() => {
        // Remove all drawings
        chartObjectsRef.current.forEach(obj => {
            if (obj && chartInstanceRef.current) {
                try {
                    chartInstanceRef.current.removeSeries(obj);
                } catch (err) {
                    console.error('Error removing chart object:', err);
                }
            }
        });

        // Reset all drawing references and state
        chartObjectsRef.current = [];
        setDrawings([]);
        setActiveDrawing(null);
        setIsDrawing(false);
        setDrawingStage('idle');
        drawingStartRef.current = null;
    }, []);

    // Create series for active drawing
    useEffect(() => {
        if (!chartInstanceRef.current || !activeDrawing || !isDrawing) return;

        // Remove existing temporary drawing object
        const tempDrawingObj = chartObjectsRef.current[chartObjectsRef.current.length - 1];
        if (tempDrawingObj && chartInstanceRef.current) {
            try {
                chartInstanceRef.current.removeSeries(tempDrawingObj);
                chartObjectsRef.current.pop();
            } catch (err) {
                // Ignore errors when removing temporary objects
            }
        }

        // Create new temporary series for the active drawing
        const chart = chartInstanceRef.current;
        let tempSeries: ISeriesApi<'Line'> | null = null;

        switch (activeDrawing.type) {
            case 'line': {
                tempSeries = chart.addLineSeries({
                    color: activeDrawing.options.color,
                    lineWidth: activeDrawing.options.lineWidth,
                    lineStyle: activeDrawing.options.lineStyle,
                    lastValueVisible: false,
                    priceLineVisible: false,
                    // Important: properly apply the extension properties
                    extendLeft: activeDrawing.options.extendLeft,
                    extendRight: activeDrawing.options.extendRight,
                });

                if (tempSeries) {
                    tempSeries.setData(sortDrawingDataByTime([
                        { time: activeDrawing.points[0].time, value: activeDrawing.points[0].price },
                        { time: activeDrawing.points[1].time, value: activeDrawing.points[1].price },
                    ]));
                }

                break;
            }
            case 'channel': {
                tempSeries = chart.addLineSeries({
                    color: activeDrawing.options.color,
                    lineWidth: activeDrawing.options.lineWidth,
                    lineStyle: activeDrawing.options.lineStyle,
                    lastValueVisible: false,
                    priceLineVisible: false,
                });
                if (tempSeries) {
                    tempSeries.setData(sortDrawingDataByTime([
                        { time: activeDrawing.points[0].time, value: activeDrawing.points[0].price },
                        { time: activeDrawing.points[1].time, value: activeDrawing.points[1].price },
                    ]));
                }

                const tempSeries2 = chart.addLineSeries({
                    color: activeDrawing.options.color,
                    lineWidth: activeDrawing.options.lineWidth,
                    lineStyle: activeDrawing.options.lineStyle,
                    lastValueVisible: false,
                    priceLineVisible: false,
                });
                tempSeries2.setData(sortDrawingDataByTime([
                    { time: activeDrawing.points[0].time, value: activeDrawing.points[2].price },
                    { time: activeDrawing.points[1].time, value: activeDrawing.points[2].price },
                ]));

                // Save both series (we'll only remove the first one later, this is simplified)
                chartObjectsRef.current[chartObjectsRef.current.length] = tempSeries2;
                break;
            }
            case 'fibonacci': {
                tempSeries = chart.addLineSeries({
                    color: activeDrawing.options.colors.line,
                    lineWidth: 1,
                    lineStyle: LineStyle.Solid,
                    lastValueVisible: false,
                    priceLineVisible: false,
                });
                if (tempSeries) {
                    tempSeries.setData(sortDrawingDataByTime([
                        { time: activeDrawing.points[0].time, value: activeDrawing.points[0].price },
                        { time: activeDrawing.points[1].time, value: activeDrawing.points[1].price },
                    ]));
                }

                // Add fib levels
                const levels = activeDrawing.options.levels;
                const startPrice = activeDrawing.points[0].price;
                const endPrice = activeDrawing.points[1].price;
                const priceDiff = endPrice - startPrice;

                levels.forEach((level: number) => {
                    const levelSeries = chart.addLineSeries({
                        color: activeDrawing.options.colors.level,
                        lineWidth: 1,
                        lineStyle: LineStyle.Dashed,
                        lastValueVisible: false,
                        priceLineVisible: false,
                    });

                    const levelPrice = startPrice + priceDiff * level;
                    levelSeries.setData(sortDrawingDataByTime([
                        { time: activeDrawing.points[0].time, value: levelPrice },
                        { time: activeDrawing.points[1].time, value: levelPrice },
                    ]));

                    // Save additional series
                    chartObjectsRef.current[chartObjectsRef.current.length] = levelSeries;
                });
                break;
            }
            case 'arrow': {
                tempSeries = chart.addLineSeries({
                    color: 'transparent',
                    lastValueVisible: false,
                    priceLineVisible: false,
                });
                if (tempSeries) {
                    tempSeries.setData(sortDrawingDataByTime([
                        { time: activeDrawing.points[0].time, value: activeDrawing.points[0].price },
                        { time: activeDrawing.points[1].time, value: activeDrawing.points[1].price },
                    ]));
                    tempSeries.setMarkers([
                        {
                            time: activeDrawing.points[1].time,
                            position: 'inBar',
                            color: activeDrawing.options.color,
                            shape: activeDrawing.options.direction === 'up' ? 'arrowUp' : 'arrowDown',
                            size: 3,
                        },
                    ]);
                }
                break;
            }
        }

        // Save the temporary series reference
        if (tempSeries) {
            chartObjectsRef.current[chartObjectsRef.current.length - 1] = tempSeries;
        }

        return () => {
            // Cleanup handled in next render
        };
    }, [activeDrawing, isDrawing, chartInstanceRef, sortDrawingDataByTime]);

    // Add a method to extend the chart's time scale
    const extendTimeScale = useCallback(() => {
        if (!chartInstanceRef.current) return;

        const timeScale = chartInstanceRef.current.timeScale();

        // Configure time scale to allow exploration beyond data bounds
        timeScale.applyOptions({
            fixLeftEdge: false,
            fixRightEdge: false,
            rightOffset: 40, // Space on the right
            barSpacing: 6,  // Controls the width of bars
        });

        // Optional: extend visible range if needed
        const visibleLogicalRange = timeScale.getVisibleLogicalRange();
        if (visibleLogicalRange) {
            timeScale.setVisibleLogicalRange({
                from: visibleLogicalRange.from - 10, // Show more bars to the left
                to: visibleLogicalRange.to + 30,    // Show more bars to the right
            });
        }
    }, [chartInstanceRef]);

    // Call this after initialization and after drawings are rendered
    useEffect(() => {
        extendTimeScale();
    }, [extendTimeScale, drawings]);

    // Render saved drawings
    useEffect(() => {
        if (!chartInstanceRef.current) return;

        // Clear all existing drawings from the chart
        chartObjectsRef.current.forEach((obj, index) => {
            if (obj && chartInstanceRef.current && index < drawings.length) {
                try {
                    chartInstanceRef.current.removeSeries(obj);
                } catch (err) {
                    console.error('Error removing chart object:', err);
                }
            }
        });

        // Reset chart objects array
        chartObjectsRef.current = [];

        // Re-add all drawings
        drawings.forEach((drawing) => {
            if (!drawing.visible) return;

            const chart = chartInstanceRef.current;
            let seriesObjects: ISeriesApi<'Line'>[] = [];

            switch (drawing.type) {
                case 'line': {
                    const line = chart.addLineSeries({
                        color: drawing.options.color,
                        lineWidth: drawing.options.lineWidth,
                        lineStyle: drawing.options.lineStyle,
                        lastValueVisible: false,
                        priceLineVisible: false,
                        // These are the critical properties for extension
                        extendLeft: drawing.options.extendLeft || false,
                        extendRight: drawing.options.extendRight || false,
                    });
                    line.setData(sortDrawingDataByTime([
                        { time: drawing.points[0].time, value: drawing.points[0].price },
                        { time: drawing.points[1].time, value: drawing.points[1].price },
                    ]));
                    seriesObjects.push(line);
                    break;
                }
                case 'channel': {
                    const line1 = chart.addLineSeries({
                        color: drawing.options.color,
                        lineWidth: drawing.options.lineWidth,
                        lineStyle: drawing.options.lineStyle,
                        lastValueVisible: false,
                        priceLineVisible: false,
                    });
                    const line2 = chart.addLineSeries({
                        color: drawing.options.color,
                        lineWidth: drawing.options.lineWidth,
                        lineStyle: drawing.options.lineStyle,
                        lastValueVisible: false,
                        priceLineVisible: false,
                    });
                    line1.setData(sortDrawingDataByTime([
                        { time: drawing.points[0].time, value: drawing.points[0].price },
                        { time: drawing.points[1].time, value: drawing.points[1].price },
                    ]));
                    line2.setData(sortDrawingDataByTime([
                        { time: drawing.points[0].time, value: drawing.points[2].price },
                        { time: drawing.points[1].time, value: drawing.points[2].price },
                    ]));
                    seriesObjects.push(line1, line2);
                    break;
                }
                case 'fibonacci': {
                    const mainLine = chart.addLineSeries({
                        color: drawing.options.colors.line,
                        lineWidth: 1.5,
                        lineStyle: LineStyle.Solid,
                        lastValueVisible: false,
                        priceLineVisible: false,
                    });
                    mainLine.setData(sortDrawingDataByTime([
                        { time: drawing.points[0].time, value: drawing.points[0].price },
                        { time: drawing.points[1].time, value: drawing.points[1].price },
                    ]));
                    seriesObjects.push(mainLine);

                    const levels = drawing.options.levels || [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
                    const startPrice = drawing.points[0].price;
                    const endPrice = drawing.points[1].price;
                    const priceDiff = endPrice - startPrice;

                    levels.forEach((level: number) => {
                        const levelSeries = chart.addLineSeries({
                            color: drawing.options.colors.level,
                            lineWidth: 1,
                            lineStyle: LineStyle.Dashed,
                            lastValueVisible: false,
                            priceLineVisible: false,
                        });

                        const levelPrice = startPrice + priceDiff * level;
                        levelSeries.setData(sortDrawingDataByTime([
                            { time: drawing.points[0].time, value: levelPrice },
                            { time: drawing.points[1].time, value: levelPrice },
                        ]));

                        seriesObjects.push(levelSeries);
                    });
                    break;
                }
                case 'arrow': {
                    const arrowSeries = chart.addLineSeries({
                        color: 'transparent',
                        lastValueVisible: false,
                        priceLineVisible: false,
                    });
                    arrowSeries.setData(sortDrawingDataByTime([
                        { time: drawing.points[0].time, value: drawing.points[0].price },
                        { time: drawing.points[1].time, value: drawing.points[1].price },
                    ]));
                    arrowSeries.setMarkers([
                        {
                            time: drawing.points[1].time,
                            position: 'inBar',
                            color: drawing.options.color,
                            shape: drawing.options.direction === 'up' ? 'arrowUp' : 'arrowDown',
                            size: 3,
                        },
                    ]);
                    seriesObjects.push(arrowSeries);
                    break;
                }
            }

            // Save all series objects
            for (const series of seriesObjects) {
                chartObjectsRef.current.push(series);
            }
        });
    }, [drawings, chartInstanceRef, sortDrawingDataByTime]);

    // Clean up when component unmounts or when selectedTool changes
    useEffect(() => {
        return () => {
            // Clean up active drawing
            if (activeDrawing) {
                setActiveDrawing(null);
                setIsDrawing(false);
                setDrawingStage('idle');
                drawingStartRef.current = null;
            }
        };
    }, [selectedTool]);

    return {
        activeDrawing,
        isDrawing,
        drawings,
        getLogicalCoordinates,
        handleChartMouseDown,
        handleChartMouseMove,
        handleChartMouseUp,
        clearDrawings,
        extendTimeScale,
    };
};
