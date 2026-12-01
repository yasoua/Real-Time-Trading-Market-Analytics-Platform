import React, { useState, useEffect } from 'react';

const formatSymbol = (symbol) => {
    if (symbol.startsWith('BINANCE:')) {
        return symbol.replace('BINANCE:', '') + '-USD';
    }
    if (symbol.startsWith('OANDA:')) {
        return symbol.replace('OANDA:', '').replace('_', '/');
    }
    return symbol;
};

const getDecimalPlaces = (symbol) => {
    return symbol.includes('/') ? 4 : 2;
};

const TickerBar = () => {
    const [tickerData, setTickerData] = useState({});

    useEffect(() => {
        const ws = new WebSocket(`ws://localhost:8080`);

        ws.onmessage = (event) => {
            //console.log('Received message:', event.data); // Debugging line
            const message = JSON.parse(event.data);

            if (message.type === 'trade') {
                setTickerData(prevData => {
                    const newData = { ...prevData };

                    message.data.forEach(trade => {
                        const symbol = formatSymbol(trade.s);
                        const price = trade.p;

                        if (!newData[symbol]) {
                            newData[symbol] = {
                                price,
                                prevPrice: price,
                                change: 0,
                                changeAmount: 0
                            };
                        } else {
                            const prevPrice = newData[symbol].price;
                            const changeAmount = price - prevPrice;
                            const changePercent = prevPrice !== 0 ? (changeAmount / prevPrice) * 100 : 0;

                            newData[symbol] = {
                                price,
                                prevPrice,
                                change: changePercent,
                                changeAmount
                            };
                        }
                    });

                    return newData;
                });
            }
        };

        return () => ws.close();
    }, []);

    const getColorClass = (change) => {
        if (change > 0) return 'text-green-600';
        if (change < 0) return 'text-red-600';
        return 'text-gray-500';
    };

    return (
        <div className="flex overflow-x-auto bg-gray-100 py-3 border-t border-b border-gray-300 font-sans text-sm">
            {Object.entries(tickerData).map(([symbol, data]) => {
                const colorClass = getColorClass(data.change);
                const changeSign = data.change > 0 ? '+' : '';
                const decimals = getDecimalPlaces(symbol);

                return (
                    <div key={symbol} className="flex items-center px-4 border-r border-gray-300 last:border-r-0">
                        <span className="font-bold text-gray-800 mr-2">{symbol}</span>
                        <span className={`${colorClass} mr-2 font-medium`}>
                            {data.price.toLocaleString(undefined, {
                                minimumFractionDigits: decimals,
                                maximumFractionDigits: decimals
                            })}
                        </span>
                        <span className={`${colorClass} text-xs`}>
                            {`~${changeSign}${data.change.toFixed(2)}% (${changeSign}${data.changeAmount.toFixed(decimals)})`}
                        </span>
                    </div>
                );
            })}
        </div>
    );
};

export default TickerBar;
