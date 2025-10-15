import React, { useRef, useEffect, useState } from 'react';

// Interactive Line Chart with Horizontal Scrolling
export const ScrollableChart = ({ 
  data, 
  height = 300, 
  formatCurrency,
  pointWidth = 80,
  minWidth = 400 
}) => {
  const containerRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  // Calculate chart dimensions
  const chartWidth = Math.max(minWidth, data.length * pointWidth + 120);
  const padding = { left: 80, right: 40, top: 40, bottom: 80 };
  const plotWidth = chartWidth - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  // Find max value for scaling
  const maxValue = Math.max(...data.map(item => Math.max(item.income || 0, item.expenses || 0)));
  const minValue = 0;

  // Helper functions
  const getX = (index) => padding.left + (index * (plotWidth / Math.max(1, data.length - 1)));
  const getY = (value) => padding.top + plotHeight - ((value - minValue) / (maxValue - minValue)) * plotHeight;

  // Generate straight line paths (no curves)
  const generateLinePath = (points) => {
    if (points.length === 0) return '';
    let path = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      path += ` L ${points[i].x} ${points[i].y}`;
    }
    return path;
  };

  const incomePoints = data.map((item, index) => ({
    x: getX(index),
    y: getY(item.income || 0)
  }));

  const expensePoints = data.map((item, index) => ({
    x: getX(index),
    y: getY(item.expenses || 0)
  }));

  const incomePath = generateLinePath(incomePoints);
  const expensePath = generateLinePath(expensePoints);

  // Mouse drag scrolling handlers
  const handleMouseDown = (e) => {
    if (!containerRef.current) return;
    setIsDragging(true);
    setStartX(e.pageX - containerRef.current.offsetLeft);
    setScrollLeft(containerRef.current.scrollLeft);
    e.preventDefault();
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMouseMove = (e) => {
    if (!isDragging || !containerRef.current) return;
    e.preventDefault();
    const x = e.pageX - containerRef.current.offsetLeft;
    const walk = (x - startX) * 2.5; // Increased scroll speed
    containerRef.current.scrollLeft = scrollLeft - walk;
  };

  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mouseup', handleMouseUp);
      document.addEventListener('mousemove', handleMouseMove);
    }
    return () => {
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('mousemove', handleMouseMove);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDragging]);

  const defaultFormatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const currencyFormatter = formatCurrency || defaultFormatCurrency;

  return (
    <div 
      ref={containerRef}
      style={{ 
        overflowX: 'scroll', 
        overflowY: 'hidden', 
        width: '100%',
        height: height + 20,
        cursor: isDragging ? 'grabbing' : 'grab',
        WebkitOverflowScrolling: 'touch',
        border: '1px solid var(--border-color)',
        borderRadius: '8px',
        background: 'var(--bg-primary)',
        scrollbarWidth: 'thin',
        scrollbarColor: 'var(--gray-400) var(--gray-100)'
      }}
      onMouseDown={handleMouseDown}
      onMouseLeave={() => setIsDragging(false)}
    >
      <div style={{ width: chartWidth, minWidth: chartWidth }}>
        <svg 
          width={chartWidth} 
          height={height} 
          viewBox={`0 0 ${chartWidth} ${height}`}
          style={{ display: 'block', userSelect: 'none' }}
        >
        <defs>
          <linearGradient id="incomeGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--income-green)" stopOpacity="0.2" />
            <stop offset="100%" stopColor="var(--income-green)" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id="expenseGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--expense-red)" stopOpacity="0.2" />
            <stop offset="100%" stopColor="var(--expense-red)" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, index) => (
          <g key={`grid-${index}`}>
            <line
              x1={padding.left}
              y1={padding.top + ratio * plotHeight}
              x2={padding.left + plotWidth}
              y2={padding.top + ratio * plotHeight}
              stroke="#f1f5f9"
              strokeWidth="1"
              strokeDasharray="2,2"
            />
            <text
              x={padding.left - 10}
              y={padding.top + ratio * plotHeight + 4}
              textAnchor="end"
              fontSize="11"
              fill="#64748b"
              fontWeight="500"
            >
              {currencyFormatter(maxValue - (ratio * maxValue))}
            </text>
          </g>
        ))}

        {/* Vertical grid lines */}
        {data.map((item, index) => (
          <line
            key={`vgrid-${index}`}
            x1={getX(index)}
            y1={padding.top}
            x2={getX(index)}
            y2={padding.top + plotHeight}
            stroke="#f8fafc"
            strokeWidth="1"
          />
        ))}

        {/* Area fills */}
        <path
          d={`${incomePath} L ${getX(data.length - 1)} ${padding.top + plotHeight} L ${padding.left} ${padding.top + plotHeight} Z`}
          fill="url(#incomeGradient)"
        />
        <path
          d={`${expensePath} L ${getX(data.length - 1)} ${padding.top + plotHeight} L ${padding.left} ${padding.top + plotHeight} Z`}
          fill="url(#expenseGradient)"
        />

        {/* Straight line paths */}
        <path
          d={incomePath}
          fill="none"
          stroke="var(--income-green)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d={expensePath}
          fill="none"
          stroke="var(--expense-red)"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Data points */}
        {data.map((item, index) => {
          const incomeY = getY(item.income || 0);
          const expensesY = getY(item.expenses || 0);
          const x = getX(index);
          
          return (
            <g key={`points-${index}`}>
              <circle
                cx={x}
                cy={incomeY}
                r="4"
                fill="var(--income-green)"
                stroke="white"
                strokeWidth="2"
              />
              <circle
                cx={x}
                cy={expensesY}
                r="4"
                fill="var(--expense-red)"
                stroke="white"
                strokeWidth="2"
              />
              <text
                x={x}
                y={padding.top + plotHeight + 20}
                textAnchor="middle"
                fontSize="10"
                fill="#64748b"
                fontWeight="500"
              >
                {item.period || ''}
              </text>
            </g>
          );
        })}

        {/* Legend */}
        <g transform={`translate(${padding.left}, 20)`}>
          <circle cx="0" cy="0" r="4" fill="var(--income-green)" />
          <text x="10" y="4" fontSize="12" fill="#64748b" fontWeight="500">Income</text>
          <circle cx="80" cy="0" r="4" fill="var(--expense-red)" />
          <text x="90" y="4" fontSize="12" fill="#64748b" fontWeight="500">Expenses</text>
        </g>
        </svg>
      </div>
    </div>
  );
};

export default ScrollableChart;