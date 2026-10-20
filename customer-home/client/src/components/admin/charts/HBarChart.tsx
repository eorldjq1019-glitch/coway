import React, { useMemo } from "react";

export interface HBarBranchItem {
  branchId: string;
  branchName: string;
  leads: number;
  contracts: number;
}

export interface HBarChartProps {
  data: HBarBranchItem[];
  leadsColor?: string;
  contractsColor?: string;
  maxItems?: number;
}

export function HBarChart({
  data,
  leadsColor = "#0284c7",
  contractsColor = "var(--admin-success, #10b981)",
  maxItems = 10,
}: HBarChartProps) {
  const items = useMemo(() => (data || []).slice(0, maxItems), [data, maxItems]);
  const totalLeads = useMemo(() => (data || []).reduce((s, d) => s + d.leads, 0), [data]);
  const totalContracts = useMemo(() => (data || []).reduce((s, d) => s + d.contracts, 0), [data]);

  if (!items || items.length === 0) {
    return (
      <div
        style={{
          padding: "24px 0",
          textAlign: "center",
          color: "var(--admin-text-muted)",
          fontSize: "12px",
        }}
      >
        데이터가 없습니다.
      </div>
    );
  }

  const maxVal = Math.max(
    ...items.map((it) => Math.max(it.leads, it.contracts)),
    1
  );

  const rowHeight = 36;
  const labelWidth = 140;
  const chartWidth = 600;
  const barAreaWidth = chartWidth - labelWidth - 90;
  const totalHeight = items.length * rowHeight + 10;

  const ariaText = `지점별 현황: 총 ${items.length}개 지점, 상담 합계 ${totalLeads.toLocaleString()}건, 계약 합계 ${totalContracts.toLocaleString()}건`;

  return (
    <div style={{ width: "100%", overflowX: "auto" }}>
      <svg
        viewBox={`0 0 ${chartWidth} ${totalHeight}`}
        style={{ width: "100%", height: "auto", display: "block" }}
        role="img"
        aria-label={ariaText}
      >
        {items.map((item, idx) => {
          const y = idx * rowHeight + 10;
          const leadWidth = (item.leads / maxVal) * barAreaWidth;
          const contWidth = (item.contracts / maxVal) * barAreaWidth;

          return (
            <g key={item.branchId || idx}>
              <title>{`${item.branchName} — 상담: ${item.leads}건 / 계약: ${item.contracts}건`}</title>

              <text
                x={labelWidth - 10}
                y={y + 16}
                fontSize={12}
                fill="var(--admin-text-main)"
                textAnchor="end"
                fontWeight={500}
              >
                {item.branchName.length > 9 ? `${item.branchName.slice(0, 9)}…` : item.branchName}
              </text>

              <rect
                x={labelWidth}
                y={y + 2}
                width={Math.max(2, leadWidth)}
                height={10}
                fill={leadsColor}
                rx={2}
              />

              <rect
                x={labelWidth}
                y={y + 14}
                width={Math.max(2, contWidth)}
                height={10}
                fill={contractsColor}
                rx={2}
              />

              <text
                x={labelWidth + Math.max(2, leadWidth) + 6}
                y={y + 10}
                fontSize={10}
                fill="var(--admin-text-muted)"
              >
                {item.leads}
              </text>

              <text
                x={labelWidth + Math.max(2, contWidth) + 6}
                y={y + 22}
                fontSize={10}
                fill="var(--admin-text-muted)"
              >
                {item.contracts}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
export default HBarChart;
