import React from "react";

export interface FunnelItem {
  stage?: string;
  step?: string;
  count: number | null;
  conversionRate?: number;
}

export interface FunnelBarsProps {
  data: FunnelItem[];
}

const STAGE_LABELS: Record<string, string> = {
  visit: "사이트 방문",
  product_view: "제품 상세 열람",
  consult_open: "상담 신청 열기",
  lead: "상담 접수 완료",
  won: "계약 체결",
  page_view: "홈/랜딩 방문",
  housing_select: "주거형태 선택",
  product_sheet: "제품 상세 열람",
  cart: "플랜 장바구니",
  consult_submit: "상담 신청 완료",
  section_view: "핵심 섹션 열람",
  apply_start: "지원서 작성 시작",
  apply_submit: "장팀장렌탈 지원 완료",
};

export function FunnelBars({ data }: FunnelBarsProps) {
  if (!data || data.length === 0) {
    return (
      <div style={{ padding: "20px", textAlign: "center", color: "var(--admin-text-muted)", fontSize: "12px" }}>
        전환 단계 데이터가 없습니다.
      </div>
    );
  }

  const hasNullCount = data.some((d) => d.count === null);
  const validCounts = data.map((d) => d.count).filter((c): c is number => typeof c === "number");
  const maxCount = Math.max(...validCounts, 1);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%" }}>
      {hasNullCount && (
        <div style={{ fontSize: "11px", color: "var(--admin-text-muted)", paddingBottom: "4px", borderBottom: "1px dashed var(--admin-card-border)" }}>
          방문 통계는 본사 전체 보기에서만 보여요
        </div>
      )}
      {data.map((item, idx) => {
        const key = item.step || item.stage || String(idx);
        const label = STAGE_LABELS[key] || key;
        const isNullCount = item.count === null;
        const countVal = item.count ?? 0;
        const pct = isNullCount ? 0 : Math.round((countVal / maxCount) * 100);
        const barWidth = isNullCount || countVal <= 0 ? 0 : Math.max(pct, 2);
        const color =
          idx === 0
            ? "#3b82f6"
            : idx === data.length - 1
            ? "var(--admin-success)"
            : "#06b6d4";

        return (
          <div key={key} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
              <span style={{ color: "var(--admin-text-main)", fontWeight: 600 }}>
                {idx + 1}. {label}
              </span>
              <span style={{ color: "var(--admin-text-muted)" }}>
                {isNullCount ? (
                  <span style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>—</span>
                ) : (
                  <>
                    <strong style={{ color: "var(--admin-text-main)" }}>
                      {countVal.toLocaleString()}건
                    </strong>
                    {item.conversionRate != null ? ` (${item.conversionRate}%)` : ""}
                  </>
                )}
              </span>
            </div>
            <div
              style={{
                width: "100%",
                height: "12px",
                background: "rgba(255, 255, 255, 0.08)",
                borderRadius: "6px",
                overflow: "hidden",
              }}
            >
              {!isNullCount && barWidth > 0 && (
                <div
                  style={{
                    width: `${barWidth}%`,
                    height: "100%",
                    background: color,
                    borderRadius: "6px",
                    transition: "width 0.3s ease",
                  }}
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
export default FunnelBars;
