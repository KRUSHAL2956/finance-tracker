import React, { useMemo } from 'react';
import { LineChart } from './Charts';

/**
 * FixedAxisChart
 * A horizontally scrollable line chart wrapper around LineChart.
 * - Expands the inner chart width based on number of data points (perPoint width)
 * - Enables horizontal scrolling when content exceeds container width
 * - Keeps API compatible with existing usage in Reports
 */
export default function FixedAxisChart({
	data = [],
	height = 300,
	formatCurrency,
	perPoint = 90, // px allocated per data point
	minWidth = 800, // minimum inner chart width
	style,
	...rest
}) {
	// Compute an inner width that provides space per point, plus padding for axes/labels
	const innerWidth = useMemo(() => {
		const base = Math.max(minWidth, Math.max(1, data.length) * perPoint + 160);
		return Math.round(base);
	}, [data.length, perPoint, minWidth]);

	return (
		<div style={{ overflowX: 'auto', overflowY: 'hidden', width: '100%', WebkitOverflowScrolling: 'touch', ...style }}>
			<div style={{ width: innerWidth }}>
				<LineChart
					data={data}
					width={innerWidth}
					height={height}
					formatCurrency={formatCurrency}
					responsive={false}
					{...rest}
				/>
			</div>
		</div>
	);
}

