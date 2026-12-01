import { useEffect, useState } from 'react';
import apiClient from '../api/client';

export default function Dashboard() {
    const [marketData, setMarketData] = useState([]);
    const [portfolio, setPortfolio] = useState(null);

    useEffect(() => {
        apiClient.get('/api/markets')
            .then(response => setMarketData(response.data))
            .catch(error => console.error('Error:', error));

        apiClient.get('/api/portfolio')
            .then(response => setPortfolio(response.data))
            .catch(error => console.error('Error:', error));
    }, []);

    return (
        <div className="">
            <h1 className="text-2xl font-bold mb-6">Trading Dashboard</h1>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-white rounded-lg shadow p-6">
                    <h2 className="text-xl font-semibold mb-4">Your Portfolio</h2>
                    {portfolio && (
                        <div className="space-y-2">
                            <p className="text-gray-700">Balance: <span className="font-medium">${portfolio.balance.toFixed(2)}</span></p>
                            <p className="text-gray-700">Total Value: <span className="font-medium">${portfolio.totalValue.toFixed(2)}</span></p>
                        </div>
                    )}
                </div>

                <div className="bg-white rounded-lg shadow p-6 lg:col-span-2">
                    <h2 className="text-xl font-semibold mb-4">
                        here will be stratges that we will implemented
                        when the stratigy confirmed on the chart here will be some light with description that strartigy happen and the upcoming trend is etc
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {marketData.map(market => (
                            <div key={market.id} className="bg-gray-50 p-4 rounded border-l-4 border-blue-500">
                                <h3 className="font-medium text-gray-800">{market.symbol}</h3>
                                <p className="text-gray-600">Price: ${market.price.toFixed(2)}</p>
                                <p className={market.changePercent >= 0 ? 'text-green-500' : 'text-red-500'}>
                                    24h Change: {market.changePercent}%
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
