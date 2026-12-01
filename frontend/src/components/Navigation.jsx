import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    HomeIcon,
    ChartBarIcon,
    ClipboardDocumentListIcon,
    ArrowLeftOnRectangleIcon,
    Bars3Icon
} from '@heroicons/react/24/outline';

export default function Navigation() {
    const [collapsed, setCollapsed] = useState(false);
    const location = useLocation();

    const toggleCollapse = () => setCollapsed(!collapsed);

    const navItems = [
        { name: 'Dashboard', icon: <HomeIcon className="h-6 w-6" />, to: '/' },
        { name: 'Markets', icon: <ChartBarIcon className="h-6 w-6" />, to: '/markets' },
        { name: 'Orders', icon: <ClipboardDocumentListIcon className="h-6 w-6" />, to: '/orders' },
        { name: 'Login', icon: <ArrowLeftOnRectangleIcon className="h-6 w-6" />, to: '/login' },
    ];

    return (
        <div
            className={`bg-gray-800 text-white p-4 transition-all duration-300
                  ${collapsed ? 'w-20' : 'w-64'} relative group`}
        >
            <button
                className={` top-4 ${collapsed ? '' : 'absolute'} right-4 text-white focus:outline-none`}
                onClick={toggleCollapse}
                title="Toggle Navigation"
            >
                <Bars3Icon className="h-6 w-6" />
            </button>

            <div className={`text-xl font-bold mb-8 transition-opacity ${collapsed ? 'opacity-0' : 'opacity-100'}`}>
                TradePro
            </div>

            <ul className="space-y-4 mt-10">
                {navItems.map((item, idx) => (
                    <li key={idx}>
                        <Link
                            to={item.to}
                            className={`flex items-center gap-4 hover:text-blue-400 transition-colors p-2 rounded
                         ${location.pathname === item.to ? 'bg-gray-700' : ''}`}
                        >
                            {item.icon}
                            <span className={`transition-all duration-200 ${collapsed ? 'opacity-0 w-0' : 'opacity-100 w-auto'}`}>
                                {item.name}
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
}
