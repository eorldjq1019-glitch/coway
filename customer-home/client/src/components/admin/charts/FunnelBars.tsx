import React from "react";

export interface FunnelItem {
  stage: string;
  count: number;
  conversionRate: number;
}

export interface FunnelBarsProps {
  data: FunnelItem[];
}

const STAGE_LABELS: Record<string, string> = {
  page_view: "홈/랜딩 방문",
  housing_select: "주거형태 선택",
  showroom: "3D 쇼룸 체험",
  product_sheet: "제품 상세 열람",
  cart: "플랜 장바구니",
  consult_open: "상담 모달 열기",
  consult_submit: "상담 신청 완료",
  section_view: "핵심 섹션 열람",
  apply_start: "지원서 작성 시작",
  apply_submit: "파트너스 지원 완료",
};

export function FunnelBars({ data }: FunnelBarsProps) {
  if (!data || data.length === 0) {
    return (
      <div style={{ padding: "20px", textAlign: "center", color: "var(--admin-text-muted)", fontSize: "12px" }}>
        퍼널 데이터가 없습니다.
      </div>
    );
  }

  const maxCount = Math.max(...data.map((d) => d.count), 1);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%" }}>
      {data.map((item, idx) => {
        const pct = Math.round((item.count / maxCount) * 100);
        const label = STAGE_LABELS[item.stage] || item.stage;
        const color =
          idx === 0
            ? "#3b82f6"
            : idx === data.length - 1
            ? "var(--admin-success)"
            : "#06b6d4";

        return (
          <div key={item.stage} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
              <span style={{ color: "var(--admin-card-border)", fontWeight: 600 }}>
                {idx + 1}. {label}
              </span>
              <span style={{ color: "var(--admin-text-muted)" }}>
                <strong style={{ color: "var(--admin-text-main)" }}>{item.count.toLocaleString()}명</strong> ({item.conversionRate}%)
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
              <div
                style={{
                  width: `${Math.max(pct, 2)}%`,
                  height: "100%",
                  background: color,
                  borderRadius: "6px",
                  transition: "width 0.3s ease",
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
export default FunnelBars;
