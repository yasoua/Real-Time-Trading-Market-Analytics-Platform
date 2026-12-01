import React from 'react';
import { CheckCircle, XCircle } from 'lucide-react';

interface ConnectionStatusProps {
  isConnected: boolean;
  error: string | null;
}

const ConnectionStatus: React.FC<ConnectionStatusProps> = ({ isConnected, error }) => {
  return (
    <div className="mb-4">
      {isConnected ? (
        <div className="flex items-center text-green-600 dark:text-green-400">
          <CheckCircle size={16} className="mr-2" />
          <span className="text-sm font-medium">Connected to WebSocket</span>
        </div>
      ) : (
        <div className="flex items-center text-red-600 dark:text-red-400">
          <XCircle size={16} className="mr-2" />
          <span className="text-sm font-medium">
            {error || "Connecting to WebSocket..."}
          </span>
        </div>
      )}
    </div>
  );
};

export default ConnectionStatus;
