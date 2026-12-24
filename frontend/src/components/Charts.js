import React from 'react';
import useContainerSize from '../hooks/useContainerSize';

// Simple Pie Chart Component
export const PieChart = ({ data, width = 200, height = 200, responsive = true }) => {
  const [ref, size] = useContainerSize();
  const finalWidth = responsive && size.width ? Math.min(size.width, width) : width;
  const finalHeight = height; // Keep height constant for readability
  const total = data.reduce((sum, item) => sum + item.value, 0);
  let currentAngle = 0;
  
  const colors = ['var(--expense-red)', '#dc2626', '#b91c1c', '#991b1b', '#7f1d1d', '#fca5a5', '#f87171', '#ef4444'];
  
  return (
    <div ref={responsive ? ref : undefined} style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
      <svg width={finalWidth} height={finalHeight} viewBox={`0 0 ${finalWidth} ${finalHeight}`}> 
        {data.map((item, index) => {
          const angle = (item.value / total) * 360;
          const startAngle = currentAngle;
          const endAngle = currentAngle + angle;
          
          const x1 = finalWidth/2 + (finalWidth/2 - 10) * Math.cos((startAngle - 90) * Math.PI / 180);
          const y1 = finalHeight/2 + (finalHeight/2 - 10) * Math.sin((startAngle - 90) * Math.PI / 180);
          const x2 = finalWidth/2 + (finalWidth/2 - 10) * Math.cos((endAngle - 90) * Math.PI / 180);
          const y2 = finalHeight/2 + (finalHeight/2 - 10) * Math.sin((endAngle - 90) * Math.PI / 180);
          
          const largeArcFlag = angle > 180 ? 1 : 0;
          
          const pathData = [
            `M ${finalWidth/2} ${finalHeight/2}`,
            `L ${x1} ${y1}`,
            `A ${finalWidth/2 - 10} ${finalHeight/2 - 10} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
            'Z'
          ].join(' ');
          
          currentAngle += angle;
          
          return (
            <path
              key={index}
              d={pathData}
              fill={colors[index % colors.length]}
              stroke="white"
              strokeWidth="2"
            />
          );
        })}
      </svg>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', minWidth: '140px' }}>
        {data.map((item, index) => (
          <div key={index} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem' }}>
            <div style={{ 
              width: '12px', 
              height: '12px', 
              backgroundColor: colors[index % colors.length],
              borderRadius: '2px'
            }} />
            <span>{item.name}: {((item.value / total) * 100).toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// Simple Bar Chart Component
export const BarChart = ({ data, width = 400, height = 220, formatCurrency, responsive = true, chartType = 'expense' }) => {
  const [ref, size] = useContainerSize();
  
  // Use full container width when responsive
  const effectiveWidth = responsive && size.width ? size.width : width;
  const maxValue = Math.max(...data.map(item => item.value));
  
  // Better bar spacing calculation - use more of the available width
  const chartPadding = 60;
  const barSpacing = 8;
  const availableWidth = effectiveWidth - chartPadding;
  const totalBarSpacing = barSpacing * (data.length - 1);
  const barWidth = Math.max((availableWidth - totalBarSpacing) / data.length, 40);
  
  // Enhanced height for better visibility
  const chartHeight = height;
  const barAreaHeight = chartHeight - 60;
  
  if (!data || data.length === 0) {
    return (
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        height: chartHeight + 'px',
        color: 'var(--gray-500)',
        fontSize: '0.875rem'
      }}>
        {chartType === 'expense' ? 'No expense data available' : 'No income data available'}
      </div>
    );
  }
  
  return (
    <div ref={responsive ? ref : undefined} style={{ width: '100%' }}>
      <svg width="100%" height={chartHeight + 50} viewBox={`0 0 ${effectiveWidth} ${chartHeight + 50}`} style={{ overflow: 'visible' }}>
        {/* Gradient Definition */}
        <defs>
          <linearGradient id="expenseGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" style={{ stopColor: 'var(--expense-red)', stopOpacity: 0.9 }} />
            <stop offset="50%" style={{ stopColor: 'var(--expense-red)', stopOpacity: 0.7 }} />
            <stop offset="100%" style={{ stopColor: 'var(--expense-red)', stopOpacity: 0.5 }} />
          </linearGradient>
          <linearGradient id="incomeGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" style={{ stopColor: 'var(--income-green)', stopOpacity: 0.9 }} />
            <stop offset="50%" style={{ stopColor: 'var(--income-green)', stopOpacity: 0.7 }} />
            <stop offset="100%" style={{ stopColor: 'var(--income-green)', stopOpacity: 0.5 }} />
          </linearGradient>
        </defs>
        
        {/* Y-axis */}
        <line x1="40" y1="20" x2="40" y2={chartHeight - 20} stroke="#e5e7eb" strokeWidth="1" />
        
        {/* X-axis */}
        <line x1="40" y1={chartHeight - 20} x2={effectiveWidth - 20} y2={chartHeight - 20} stroke="#e5e7eb" strokeWidth="1" />
        
        {/* Bars */}
        {data.map((item, index) => {
          const barHeight = maxValue > 0 ? (item.value / maxValue) * barAreaHeight : 0;
          const x = 50 + index * (barWidth + barSpacing);
          const y = chartHeight - 20 - barHeight;
          
          return (
            <g key={index}>
              {/* Bar */}
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                fill={chartType === 'expense' ? "url(#expenseGradient)" : "url(#incomeGradient)"}
                rx="4"
                ry="4"
              />
              
              {/* Category Label */}
              <text
                x={x + barWidth / 2}
                y={chartHeight + 5}
                textAnchor="middle"
                fontSize="11"
                fill="#6b7280"
                fontWeight="500"
              >
                {item.name.length > 10 ? item.name.substring(0, 10) + '...' : item.name}
              </text>
              
              {/* Value Label */}
              <text
                x={x + barWidth / 2}
                y={y - 8}
                textAnchor="middle"
                fontSize="10"
                fill="#374151"
                fontWeight="600"
              >
                {formatCurrency ? formatCurrency(item.value) : `₹${item.value}`}
              </text>
            </g>
          );
        })}
      </svg>
      
      {/* Type Indicator */}
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        marginTop: '0.75rem',
        fontSize: '0.75rem',
        color: 'var(--gray-600)'
      }}>
        <div style={{
          width: '12px',
          height: '12px',
          borderRadius: '2px',
          background: chartType === 'expense' ? 'var(--expense-red)' : 'var(--income-green)',
          marginRight: '0.5rem'
        }}></div>
        <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span className="material-icons" style={{ fontSize: '14px' }}>
            {chartType === 'expense' ? 'trending_down' : 'trending_up'}
          </span>
          {chartType === 'expense' ? 'Expense Categories' : 'Income Sources'}
        </span>
      </div>
    </div>
  );
};