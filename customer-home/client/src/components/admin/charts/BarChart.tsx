import React from "react";

export interface BarChartData {
  label: string;
  value: number;
  subValue?: number;
}

export interface BarChartProps {
  data: BarChartData[];
  height?: number;
  barColor?: string;
}

export function BarChart({ data, height = 180, barColor = "#0284c7" }: BarChartProps) {
  if (!data || data.length === 0) {
    return (
      <div style={{ height, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--admin-text-muted)", fontSize: "12px" }}>
        데이터가 없습니다.
      </div>
    );
  }

  const maxValue = Math.max(...data.map((d) => d.value), 1);
  const chartWidth = 100;
  const barWidth = Math.max(2, (chartWidth / data.length) * 0.7);
  const gap = (chartWidth - barWidth * data.length) / (data.length + 1);

  return (
    <div style={{ width: "100%", height }}>
      <svg viewBox={`0 0 ${chartWidth} ${height}`} style={{ width: "100%", height: "100%", overflow: "visible" }}>
        {data.map((item, idx) => {
          const barHeight = (item.value / maxValue) * (height - 30);
          const x = gap + idx * (barWidth + gap);
          const y = height - 20 - barHeight;

          return (
            <g key={idx}>
              <title>{`${item.label}: ${item.value.toLocaleString()}`}</title>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                fill={barColor}
                rx={1}
              />
              <text
                x={x + barWidth / 2}
                y={height - 6}
                fontSize={3}
                fill="var(--admin-text-muted)"
                textAnchor="middle"
              >
                {item.label.slice(5)}
              </text>
              {item.value > 0 && (
                <text
                  x={x + barWidth / 2}
                  y={y - 2}
                  fontSize={2.5}
                  fill="#cbd5e1"
                  textAnchor="middle"
                >
                  {item.value}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
export default BarChart;
