import React, { useMemo } from "react";

export interface GroupedBarPoint {
  label: string;
  leads: number;
  contracts: number;
}

export interface GroupedBarChartProps {
  data: GroupedBarPoint[];
  height?: number;
  leadsColor?: string;
  contractsColor?: string;
}

interface Bucket {
  label: string;
  leads: number;
  contracts: number;
}

export function GroupedBarChart({
  data,
  height = 200,
  leadsColor = "#0284c7",
  contractsColor = "var(--admin-success, #10b981)",
}: GroupedBarChartProps) {
  const buckets = useMemo<Bucket[]>(() => {
    if (!data || data.length === 0) return [];
    if (data.length <= 30) {
      return data.map((d) => ({
        label: d.label.length >= 10 ? d.label.slice(5) : d.label,
        leads: d.leads,
        contracts: d.contracts,
      }));
    }
    const grouped: Bucket[] = [];
    const chunkSize = 7;
    for (let i = 0; i < data.length; i += chunkSize) {
      const chunk = data.slice(i, i + chunkSize);
      const start = chunk[0]?.label.slice(5) ?? "";
      const end = chunk[chunk.length - 1]?.label.slice(5) ?? "";
      const leads = chunk.reduce((s, c) => s + c.leads, 0);
      const contracts = chunk.reduce((s, c) => s + c.contracts, 0);
      grouped.push({
        label: start === end ? start : `${start}~${end}`,
        leads,
        contracts,
      });
    }
    return grouped;
  }, [data]);

  const totalLeads = useMemo(() => data.reduce((s, d) => s + d.leads, 0), [data]);
  const totalContracts = useMemo(() => data.reduce((s, d) => s + d.contracts, 0), [data]);

  if (!buckets || buckets.length === 0 || (totalLeads === 0 && totalContracts === 0)) {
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
        이 기간 데이터가 없습니다.
      </div>
    );
  }

  const maxVal = Math.max(
    ...buckets.map((b) => Math.max(b.leads, b.contracts)),
    1
  );

  const chartWidth = 1000;
  const count = buckets.length;
  const slotWidth = chartWidth / count;
  const pairWidth = Math.max(12, slotWidth * 0.65);
  const barWidth = pairWidth / 2;
  const chartHeight = height;
  const plotHeight = chartHeight - 45;

  const ariaText = `일별 추이: 총 상담 ${totalLeads.toLocaleString()}건, 총 계약 ${totalContracts.toLocaleString()}건`;

  return (
    <div style={{ width: "100%", height, position: "relative" }}>
      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        style={{ width: "100%", height: "100%", display: "block", overflow: "hidden" }}
        role="img"
        aria-label={ariaText}
      >
        <line
          x1={0}
          y1={plotHeight}
          x2={chartWidth}
          y2={plotHeight}
          stroke="var(--admin-card-border, #e2e8f0)"
          strokeWidth={1}
        />

        {buckets.map((item, idx) => {
          const slotX = idx * slotWidth;
          const pairX = slotX + (slotWidth - pairWidth) / 2;
          const leadH = (item.leads / maxVal) * (plotHeight - 20);
          const contH = (item.contracts / maxVal) * (plotHeight - 20);

          const leadY = plotHeight - leadH;
          const contY = plotHeight - contH;
          const isCompact = count > 15;
          const showLabel = !isCompact || idx % Math.ceil(count / 10) === 0;

          return (
            <g key={idx}>
              <title>{`${item.label} — 상담: ${item.leads}건 / 계약: ${item.contracts}건`}</title>

              <rect
                x={pairX}
                y={leadY}
                width={barWidth - 1}
                height={Math.max(0, leadH)}
                fill={leadsColor}
                rx={2}
              />

              <rect
                x={pairX + barWidth}
                y={contY}
                width={barWidth - 1}
                height={Math.max(0, contH)}
                fill={contractsColor}
                rx={2}
              />

              {item.leads > 0 && (
                <text
                  x={pairX + (barWidth - 1) / 2}
                  y={leadY - 4}
                  fontSize={Math.min(14, barWidth * 0.9)}
                  fill="var(--admin-text-muted)"
                  textAnchor="middle"
                >
                  {item.leads}
                </text>
              )}

              {item.contracts > 0 && (
                <text
                  x={pairX + barWidth + (barWidth - 1) / 2}
                  y={contY - 4}
                  fontSize={Math.min(14, barWidth * 0.9)}
                  fill="var(--admin-text-muted)"
                  textAnchor="middle"
                >
                  {item.contracts}
                </text>
              )}

              {showLabel && (
                <text
                  x={slotX + slotWidth / 2}
                  y={plotHeight + 20}
                  fontSize={Math.min(13, slotWidth * 0.35)}
                  fill="var(--admin-text-muted)"
                  textAnchor="middle"
                >
                  {item.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
export default GroupedBarChart;
