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
  subBarColor?: string;
}

export function BarChart({
  data,
  height = 180,
  barColor = "#0284c7",
  subBarColor = "var(--admin-success, #10b981)",
}: BarChartProps) {
  if (!data || data.length === 0) {
    return (
      <div
        style={{
          height,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--admin-text-muted)",
          fontSize: "12px",
        }}
      >
        데이터가 없습니다.
      </div>
    );
  }

  const hasSub = data.some((d) => typeof d.subValue === "number");
  const maxValue = Math.max(
    ...data.map((d) => Math.max(d.value, typeof d.subValue === "number" ? d.subValue : 0)),
    1
  );

  const count = Math.max(data.length, 1);
  const chartWidth = Math.max(100, count * 12);
  const slotWidth = chartWidth / count;
  const totalBarWidth = slotWidth * 0.7;
  const singleBarWidth = hasSub ? totalBarWidth / 2 : totalBarWidth;

  const totalValue = data.reduce((acc, d) => acc + d.value, 0);
  const totalSub = hasSub ? data.reduce((acc, d) => acc + (d.subValue ?? 0), 0) : null;
  const ariaLabel = totalSub !== null
    ? `막대 그래프: 총 기본 ${totalValue.toLocaleString()}건, 보조 ${totalSub.toLocaleString()}건`
    : `막대 그래프: 총 ${totalValue.toLocaleString()}건`;

  return (
    <div style={{ width: "100%", height, overflowX: "auto" }}>
      <svg
        viewBox={`0 0 ${chartWidth} ${height}`}
        style={{ width: "100%", height: "100%", display: "block" }}
        role="img"
        aria-label={ariaLabel}
      >
        {data.map((item, idx) => {
          const mainHeight = (item.value / maxValue) * (height - 35);
          const startX = idx * slotWidth + (slotWidth - totalBarWidth) / 2;
          const mainY = height - 22 - mainHeight;
          const labelText = item.label.length > 5 ? item.label.slice(5) : item.label;

          return (
            <g key={idx}>
              <title>
                {item.subValue !== undefined
                  ? `${item.label}: ${item.value.toLocaleString()} / 보조: ${item.subValue.toLocaleString()}`
                  : `${item.label}: ${item.value.toLocaleString()}`}
              </title>

              <rect
                x={startX}
                y={mainY}
                width={singleBarWidth}
                height={Math.max(0, mainHeight)}
                fill={barColor}
                rx={1}
              />

              {hasSub && (
                <rect
                  x={startX + singleBarWidth}
                  y={height - 22 - ((item.subValue ?? 0) / maxValue) * (height - 35)}
                  width={singleBarWidth}
                  height={Math.max(0, (((item.subValue ?? 0) / maxValue) * (height - 35)))}
                  fill={subBarColor}
                  rx={1}
                />
              )}

              {(count <= 15 || idx % Math.ceil(count / 15) === 0) && (
                <text
                  x={startX + totalBarWidth / 2}
                  y={height - 6}
                  fontSize={Math.max(6, Math.min(8, slotWidth * 0.7))}
                  fill="var(--admin-text-muted)"
                  textAnchor="middle"
                >
                  {labelText}
                </text>
              )}

              {item.value > 0 && (
                <text
                  x={hasSub ? startX + singleBarWidth / 2 : startX + totalBarWidth / 2}
                  y={mainY - 2}
                  fontSize={Math.min(3, slotWidth * 0.35)}
                  fill="var(--admin-text-muted)"
                  textAnchor="middle"
                >
                  {item.value}
                </text>
              )}

              {hasSub && (item.subValue ?? 0) > 0 && (
                <text
                  x={startX + singleBarWidth * 1.5}
                  y={height - 24 - (((item.subValue ?? 0) / maxValue) * (height - 35))}
                  fontSize={Math.min(3, slotWidth * 0.35)}
                  fill="var(--admin-text-muted)"
                  textAnchor="middle"
                >
                  {item.subValue}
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
