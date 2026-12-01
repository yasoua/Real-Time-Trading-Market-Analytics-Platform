import { ColorType, CrosshairMode, LineStyle } from "lightweight-charts";

const isDarkTheme = true; // Replace 'true' with a dynamic value or logic as needed

export const chartTheme = {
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
          // width: 1,
          color: isDarkTheme ? '#4B5563' : '#9CA3AF',
          style: LineStyle.Solid,
        },
        horzLine: {
          // width: 1,
          color: isDarkTheme ? '#4B5563' : '#9CA3AF',
          style: LineStyle.Solid,
        },
      },
      timeScale: {
        borderColor: isDarkTheme ? '#4B5563' : '#D1D5DB',
        timeVisible: true,
        secondsVisible: false,
      },
      rightPriceScale: {
        borderColor: isDarkTheme ? '#4B5563' : '#D1D5DB',
      },
      handleScroll: {
        vertTouchDrag: true,
      },
    };
