import React, { useState } from 'react';
import {
  LineChart,
  ArrowRight,
  GitBranch,
  Move3d,
  Box,
  Trash2,
  Eye,
  EyeOff,
  ChevronRight,
  TrendingUp,

  Info,
  ReplyAll,
  ArrowUpDown,
  FoldVertical,
  BarChart4,
  SigmaSquare,
  TimerReset,
  LayoutGrid,
  ChevronLeft,
  RailSymbol,
} from 'lucide-react';
import { DrawingTool } from '../types/chart.types';

interface DrawingToolsProps {
  selectedTool: DrawingTool;
  setSelectedTool: (tool: DrawingTool) => void;
  isDrawingVisible: boolean;
  setIsDrawingVisible: (visible: boolean) => void;
  clearDrawings: () => void;
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
}

const DrawingTools: React.FC<DrawingToolsProps> = ({
  selectedTool,
  setSelectedTool,
  isDrawingVisible,
  setIsDrawingVisible,
  clearDrawings,
  isCollapsed,
  setIsCollapsed,
}) => {
  // Track which tool group is expanded
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);

  const toolGroups = [
    {
      id: 'lines',
      name: 'Lines',
      icon: <LineChart className="w-5 h-5" />,
      tools: [
        { key: 'trendline', label: 'Trendline', icon: <TrendingUp className="w-4 h-4" /> },
        { key: 'ray', label: 'Ray', icon: <RailSymbol className="w-4 h-4" /> },
        { key: 'infoline', label: 'Info Line', icon: <Info className="w-4 h-4" /> },
        { key: 'extendedline', label: 'Extended Line', icon: <ReplyAll className="w-4 h-4" /> }
      ]
    },
    {
      id: 'channels',
      name: 'Channels',
      icon: <GitBranch className="w-5 h-5" />,
      tools: [
        { key: 'parallel', label: 'Parallel Channel', icon: <ArrowUpDown className="w-4 h-4" /> }
      ]
    },
    {
      id: 'fibonacci',
      name: 'Fibonacci',
      icon: <Move3d className="w-5 h-5" />,
      tools: [
        { key: 'fib-retracement', label: 'Fib Retracement', icon: <FoldVertical className="w-4 h-4" /> },
        { key: 'fib-extension', label: 'Fib Extension', icon: <BarChart4 className="w-4 h-4" /> },
        { key: 'fib-channel', label: 'Fib Channel', icon: <SigmaSquare className="w-4 h-4" /> },
        { key: 'fib-time', label: 'Fib Time', icon: <TimerReset className="w-4 h-4" /> },
        { key: 'fib-zone', label: 'Fib Zone', icon: <LayoutGrid className="w-4 h-4" /> }
      ]
    },
    {
      id: 'arrows',
      name: 'Arrow',
      icon: <ArrowRight className="w-5 h-5" />,
      tools: [
        { key: 'arrow', label: 'Arrow', icon: <ArrowRight className="w-4 h-4" /> }
      ]
    },
    {
      id: 'shapes',
      name: 'Shapes',
      icon: <Box className="w-5 h-5" />,
      tools: [
        { key: 'shapes', label: 'Shapes', icon: <Box className="w-4 h-4" /> }
      ]
    }
  ];

  const handleGroupClick = (groupId: string) => {
    if (expandedGroup === groupId) {
      setExpandedGroup(null);
    } else {
      setExpandedGroup(groupId);
    }
  };

  const handleToolClick = (tool: DrawingTool) => {
    setSelectedTool(selectedTool === tool ? null : tool);
    setExpandedGroup(null); // Close the panel after selection
  };

  return (
    <div
      className={`
        absolute left-0 top-0 
        h-full bg-white dark:bg-gray-800 
        border-r border-gray-200 dark:border-gray-700 
        transition-all duration-300
        shadow-lg
        ${isCollapsed ? 'w-16 z-20' : 'w-60 z-30'}
      `}
      style={{
        transform: `translateX(${isCollapsed ? '0' : '0'})`,
        pointerEvents: 'auto' // Ensure the component is clickable
      }}
    >
      {/* Toggle collapse button */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className={`
          absolute -right-3 top-1/2 
          transform -translate-y-1/2 
          z-30 bg-white dark:bg-gray-800 
          border border-gray-300 dark:border-gray-700 
          rounded-full p-1 shadow hover:bg-gray-100 dark:hover:bg-gray-700 
          transition-colors
          ${isCollapsed ? 'right-0' : 'left-full'}
        `}
      >
        {isCollapsed ? (
          <ChevronRight className="w-4 h-4 text-gray-600 dark:text-gray-300" />
        ) : (
          <ChevronLeft className="w-4 h-4 text-gray-600 dark:text-gray-300" />
        )}
      </button>

      <div className="flex flex-col h-full">
        {/* Tools header */}
        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <h3 className={`font-medium text-gray-800 dark:text-white ${isCollapsed ? 'sr-only' : ''}`}>
            Drawing Tools
          </h3>
        </div>

        {/* Tools groups */}
        <div className="flex-1 overflow-y-auto py-2">
          {toolGroups.map(group => (
            <div key={group.id} className="mb-1">
              <button
                onClick={() => handleGroupClick(group.id)}
                className={`flex items-center w-full px-4 py-2.5 text-left transition-colors 
                  ${expandedGroup === group.id
                    ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                    : 'hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300'
                  } 
                  ${isCollapsed ? 'justify-center' : 'justify-between'}`}
              >
                <div className="flex items-center space-x-3">
                  <div className={`${group.tools.some(t => t.key === selectedTool) ? 'text-blue-600 dark:text-blue-400' : ''}`}>
                    {group.icon}
                  </div>
                  {!isCollapsed && <span>{group.name}</span>}
                </div>

                {!isCollapsed && expandedGroup !== group.id && group.tools.length > 1 && (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>

              {/* Tool list when expanded */}
              {!isCollapsed && expandedGroup === group.id && (
                <div className="mt-1 py-1 bg-gray-50 dark:bg-gray-800/50">
                  {group.tools.map(tool => (
                    <button
                      key={tool.key}
                      onClick={() => handleToolClick(tool.key as DrawingTool)}
                      className={`flex items-center w-full px-8 py-2 text-sm transition-colors 
                        ${selectedTool === tool.key
                          ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                          : 'hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300'
                        }`}
                    >
                      <div className="w-6">{tool.icon}</div>
                      <span>{tool.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Show icons only when collapsed */}
              {isCollapsed && group.tools.length === 1 && (
                <button
                  onClick={() => handleToolClick(group.tools[0].key as DrawingTool)}
                  className={`flex justify-center items-center w-full p-2 my-1 
                    ${selectedTool === group.tools[0].key
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                    }`}
                >
                  {group.tools[0].icon}
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Control buttons */}
        <div className={`border-t border-gray-200 dark:border-gray-700 p-3 
          ${isCollapsed ? 'flex flex-col items-center' : 'flex justify-between'}`}>
          <button
            onClick={() => setIsDrawingVisible(!isDrawingVisible)}
            title={isDrawingVisible ? 'Hide Drawings' : 'Show Drawings'}
            className="p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors"
          >
            {isDrawingVisible ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            {!isCollapsed && <span className="ml-2">{isDrawingVisible ? 'Hide' : 'Show'}</span>}
          </button>

          <button
            onClick={clearDrawings}
            title="Clear All"
            className="p-2 rounded-md hover:bg-red-100 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400 transition-colors"
          >
            <Trash2 className="w-5 h-5" />
            {!isCollapsed && <span className="ml-2">Clear All</span>}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DrawingTools;
