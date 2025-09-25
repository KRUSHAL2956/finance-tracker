import React, { useState } from 'react';

/**
 * TransactionCharts - Activity and pattern tracking charts
 * Professional charts for monitoring spending habits and transaction patterns
 */

// Daily Spending Pattern - Heat Map Style Chart
export const DailySpendingPattern = ({ data, height = 200, formatCurrency }) => {
  if (!data || data.length === 0) {
    return (
      <div style={{ 
        height: height, 
        display: 'flex', 
        alignItems: 'center',  
        justifyContent: 'center',
        color: 'var(--gray-400)',
        fontSize: '0.875rem'
      }}>
        No spending pattern data available
      </div>
    );
  }

  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const width = 400;
  const cellSize = 45;
  const padding = { left: 50, top: 30, right: 20, bottom: 20 };

  const maxSpending = Math.max(...data.map(d => d.amount || 0));

  return (
    <div style={{ width: '100%', height: height, overflowX: 'auto' }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <defs>
          <linearGradient id="heatMapGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--gray-100)" />
            <stop offset="50%" stopColor="var(--warning-orange)" stopOpacity="0.6" />
            <stop offset="100%" stopColor="var(--expense-red)" />
          </linearGradient>
        </defs>
        
        {/* Day labels */}
        {days.map((day, index) => (
          <text
            key={`day-${index}`}
            x={padding.left - 10}
            y={padding.top + (index * cellSize) + cellSize / 2 + 5}
            textAnchor="end"
            fontSize="12"
            fill="var(--gray-600)"
            fontWeight="500"
          >
            {day}
          </text>
        ))}
        
        {/* Heat map cells */}
        {data.map((item, index) => {
          const dayIndex = new Date(item.date).getDay();
          const weekIndex = Math.floor(index / 7);
          const intensity = maxSpending > 0 ? (item.amount / maxSpending) : 0;
          const x = padding.left + (weekIndex * cellSize);
          const y = padding.top + (dayIndex * cellSize);
          
          return (
            <g key={`cell-${index}`}>
              <rect
                x={x}
                y={y}
                width={cellSize - 2}
                height={cellSize - 2}
                fill="var(--expense-red)"
                fillOpacity={Math.max(0.1, intensity * 0.8)}
                rx="4"
                stroke="var(--gray-200)"
                strokeWidth="0.5"
              />
              
              {/* Amount text for significant spending */}
              {item.amount > maxSpending * 0.3 && (
                <text
                  x={x + cellSize / 2}
                  y={y + cellSize / 2 + 4}
                  textAnchor="middle"
                  fontSize="9"
                  fill="white"
                  fontWeight="600"
                >
                  {item.amount > 999 ? `${Math.round(item.amount / 1000)}k` : Math.round(item.amount)}
                </text>
              )}
            </g>
          );
        })}
        
        {/* Legend */}
        <g transform={`translate(${padding.left}, ${height - 15})`}>
          <text x="0" y="0" fontSize="10" fill="var(--gray-500)">Less</text>
          <rect x="25" y="-8" width="8" height="8" fill="var(--expense-red)" fillOpacity="0.2" rx="1" />
          <rect x="35" y="-8" width="8" height="8" fill="var(--expense-red)" fillOpacity="0.4" rx="1" />
          <rect x="45" y="-8" width="8" height="8" fill="var(--expense-red)" fillOpacity="0.6" rx="1" />
          <rect x="55" y="-8" width="8" height="8" fill="var(--expense-red)" fillOpacity="0.8" rx="1" />
          <text x="70" y="0" fontSize="10" fill="var(--gray-500)">More</text>
        </g>
      </svg>
    </div>
  );
};

// Transaction Flow - Income vs Expense Flow Chart
export const TransactionFlow = ({ data, height = 250, formatCurrency }) => {
  const [selectedPeriod, setSelectedPeriod] = useState('week');
  
  if (!data || data.length === 0) {
    return (
      <div style={{ 
        height: height, 
        display: 'flex', 
        alignItems: 'center', 
        justifiContent: 'center',
        color: 'var(--gray-400)',
        fontSize: '0.875rem'
      }}>
        No transaction flow data available
      </div>
    );
  }

  // Calculate proper width based on data points
  const minWidth = 400;
  const pointWidth = 60;
  const width = Math.max(minWidth, data.length * pointWidth + 80);
  const padding = { left: 60, right: 40, top: 40, bottom: 60 };

  // Process data for flow visualization
  const processedData = data.map((item, index) => {
    const income = item.income || 0;
    const expenses = Math.abs(item.expenses || 0);
    const net = income - expenses;
    
    return {
      ...item,
      income,
      expenses,
      net,
      index
    };
  });

  const maxFlow = Math.max(...processedData.map(d => Math.max(d.income, d.expenses)), 1);
  const centerY = (height - 30) / 2;

  return (
    <div style={{ width: '100%', height: height }}>
      <div style={{ marginBottom: '10px', textAlign: 'center' }}>
        <select
          value={selectedPeriod}
          onChange={(e) => setSelectedPeriod(e.target.value)}
          style={{ 
            fontSize: '12px', 
            padding: '4px 8px',
            border: '1px solid var(--gray-300)',
            borderRadius: '4px',
            background: 'white'
          }}
        >
          <option value="week">Weekly Flow</option>
          <option value="month">Monthly Flow</option>
          <option value="quarter">Quarterly Flow</option>
        </select>
      </div>
      
      <svg 
        width="100%" 
        height={height - 30} 
        viewBox={`0 0 ${width} ${height - 30}`}
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id="incomeFlowGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--income-green)" stopOpacity="0.8" />
            <stop offset="50%" stopColor="var(--income-green)" stopOpacity="0.4" />
            <stop offset="100%" stopColor="transparent" />
          </linearGradient>
          <linearGradient id="expenseFlowGradient" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="var(--expense-red)" stopOpacity="0.8" />
            <stop offset="50%" stopColor="var(--expense-red)" stopOpacity="0.4" />
            <stop offset="100%" stopColor="transparent" />
          </linearGradient>
        </defs>
        
        {/* Center baseline */}
        <line
          x1={padding.left}
          y1={centerY}
          x2={width - padding.right}
          y2={centerY}
          stroke="var(--gray-300)"
          strokeWidth="1"
          strokeDasharray="2,2"
        />
        
        {processedData.map((item, index) => {
          const x = padding.left + (index * (width - padding.left - padding.right)) / Math.max(1, processedData.length - 1);
          const incomeHeight = (item.income / maxFlow) * (centerY - padding.top);
          const expenseHeight = (item.expenses / maxFlow) * (centerY - padding.top);
          
          return (
            <g key={`flow-${index}`}>
              {/* Income bar (above center) */}
              <rect
                x={x - 8}
                y={centerY - incomeHeight}
                width={16}
                height={incomeHeight}
                fill="url(#incomeFlowGradient)"
                rx="2"
              />
              
              {/* Expense bar (below center) */}
              <rect
                x={x - 8}
                y={centerY}
                width={16}
                height={expenseHeight}
                fill="url(#expenseFlowGradient)"
                rx="2"
              />
              
              {/* Period label */}
              <text
                x={x}
                y={height - 25}
                textAnchor="middle"
                fontSize="9"
                fill="var(--gray-500)"
              >
                {item.period}
              </text>
            </g>
          );
        })}
        
        {/* Legend */}
        <g transform={`translate(${padding.left}, 15)`}>
          <circle cx="0" cy="0" r="4" fill="var(--income-green)" />
          <text x="10" y="4" fontSize="11" fill="var(--gray-600)">Income</text>
          <circle cx="60" cy="0" r="4" fill="var(--expense-red)" />
          <text x="70" y="4" fontSize="11" fill="var(--gray-600)">Expenses</text>
        </g>
      </svg>
    </div>
  );
};

// Category Spending Velocity - Shows spending rate changes
export const SpendingVelocity = ({ data, height = 180, formatCurrency }) => {
  if (!data || data.length === 0) {
    return (
      <div style={{ 
        height: height, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        color: 'var(--gray-400)',
        fontSize: '0.875rem'
      }}>
        No velocity data available
      </div>
    );
  }

  const width = 350;
  const padding = { left: 80, right: 30, top: 30, bottom: 50 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  const maxVelocity = Math.max(...data.map(d => Math.abs(d.velocity || 0)));

  return (
    <div style={{ width: '100%', height: height, overflowX: 'auto' }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {/* Categories and velocity bars */}
        {data.map((item, index) => {
          const barHeight = Math.abs(item.velocity || 0) / maxVelocity * plotHeight * 0.8;
          const isIncreasing = (item.velocity || 0) > 0;
          const y = padding.top + (index * plotHeight) / data.length;
          const barY = isIncreasing ? y + 10 - barHeight / 2 : y + 10;
          
          return (
            <g key={`velocity-${index}`}>
              {/* Category name */}
              <text
                x={padding.left - 10}
                y={y + 15}
                textAnchor="end"
                fontSize="11"
                fill="var(--gray-600)"
                fontWeight="500"
              >
                {item.category}
              </text>
              
              {/* Velocity bar */}
              <rect
                x={padding.left}
                y={barY}
                width={barHeight}
                height={8}
                fill={isIncreasing ? 'var(--expense-red)' : 'var(--income-green)'}
                fillOpacity="0.8"
                rx="4"
              />
              
              {/* Velocity percentage */}
              <text
                x={padding.left + barHeight + 8}
                y={y + 15}
                fontSize="10"
                fill="var(--gray-500)"
              >
                {isIncreasing ? '+' : ''}{Math.round(item.velocity || 0)}%
              </text>
            </g>
          );
        })}
        
        {/* Legend */}
        <g transform={`translate(${padding.left}, ${height - 25})`}>
          <rect x="0" y="0" width="12" height="6" fill="var(--expense-red)" fillOpacity="0.8" rx="3" />
          <text x="18" y="8" fontSize="10" fill="var(--gray-500)">Increasing</text>
          <rect x="80" y="0" width="12" height="6" fill="var(--income-green)" fillOpacity="0.8" rx="3" />
          <text x="98" y="8" fontSize="10" fill="var(--gray-500)">Decreasing</text>
        </g>
      </svg>
    </div>
  );
};