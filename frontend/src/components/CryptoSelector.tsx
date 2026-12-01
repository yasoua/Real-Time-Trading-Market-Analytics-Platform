// import React from 'react';

// interface CryptoSelectorProps {
//     selectedSymbol: string;
//     onSymbolChange: (symbol: string) => void;
// }

// const CryptoSelector: React.FC<CryptoSelectorProps> = ({ selectedSymbol, onSymbolChange }) => {
//     const cryptoList = [
//         { symbol: 'BINANCE:BTCUSDT', name: 'Bitcoin' },
//         { symbol: 'BINANCE:ETHUSDT', name: 'Ethereum' },
//         { symbol: 'BINANCE:ADAUSDT', name: 'Cardano' },
//         { symbol: 'BINANCE:DOGEUSDT', name: 'Dogecoin' },
//         { symbol: 'BINANCE:BNBUSDT', name: 'Binance Coin' },
//         { symbol: 'BINANCE:SOLUSDT', name: 'Solana' },
//         { symbol: 'BINANCE:DOTUSDT', name: 'Polkadot' },
//         { symbol: 'BINANCE:XRPUSDT', name: 'Ripple' }
//     ];

//     return (
//         <div className="relative inline-block">
//             <select
//                 value={selectedSymbol}
//                 onChange={(e) => onSymbolChange(e.target.value)}
//                 className="appearance-none bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-md py-2 pl-3 pr-8 text-base cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
//             >
//                 {cryptoList.map(crypto => (
//                     <option key={crypto.symbol} value={crypto.symbol}>
//                         {crypto.name} ({crypto.symbol.replace('BINANCE:', '')})
//                     </option>
//                 ))}
//             </select>
//             <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-700 dark:text-gray-300">
//                 <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
//                     <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
//                 </svg>
//             </div>
//         </div>
//     );
// };

// export default CryptoSelector;
