import React, { forwardRef } from 'react';
import { CandleData } from '../types/chart.types';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface PriceStatsProps {
  candleData: CandleData;
}

const PriceStats = forwardRef<HTMLDivElement, PriceStatsProps>(({ candleData }, ref) => {
  const priceUp = candleData.close > candleData.open;
  const change = candleData.close - candleData.open;
  const changePercent = (change / candleData.open) * 100;

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  return (
    <div ref={ref} className="p-4 border-t border-gray-200 dark:border-gray-700 grid grid-cols-2 sm:grid-cols-5 gap-4 text-sm transition-colors duration-300">
      <div className="flex flex-col">
        <span className="text-gray-500 dark:text-gray-400">Open</span>
        <span className="font-medium text-gray-900 dark:text-white">{formatPrice(candleData.open)}</span>
      </div>

      <div className="flex flex-col">
        <span className="text-gray-500 dark:text-gray-400">High</span>
        <span className="font-medium text-green-600 dark:text-green-400">{formatPrice(candleData.high)}</span>
      </div>

      <div className="flex flex-col">
        <span className="text-gray-500 dark:text-gray-400">Low</span>
        <span className="font-medium text-red-600 dark:text-red-400">{formatPrice(candleData.low)}</span>
      </div>

      <div className="flex flex-col">
        <span className="text-gray-500 dark:text-gray-400">Close</span>
        <span className="font-medium text-gray-900 dark:text-white">{formatPrice(candleData.close)}</span>
      </div>

      <div className="flex flex-col">
        <span className="text-gray-500 dark:text-gray-400">Change</span>
        <div className={`flex items-center font-medium ${priceUp ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
          {priceUp ? (
            <TrendingUp size={16} className="mr-1" />
          ) : (
            <TrendingDown size={16} className="mr-1" />
          )}
          {formatPrice(Math.abs(change))} ({changePercent.toFixed(2)}%)
        </div>
      </div>
    </div>
  );
});

export default PriceStats;
