import React from "react";
import { fmtKst } from "@/lib/adminDate";

export interface PerformanceUsageItemData {
  id?: string;
  customerName: string;
  products: Array<{
    name: string;
    category: string;
    unitPrice: number | null;
  }>;
  amount: number | null;
  stage: string;
  createdAt?: Date | string | null;
}

export interface PerformanceUsageListProps {
  usages: PerformanceUsageItemData[];
}

export const PerformanceUsageList: React.FC<PerformanceUsageListProps> = ({ usages }) => {
  if (!usages || usages.length === 0) {
    return (
      <div style={{ padding: "12px 14px", fontSize: "12px", color: "var(--admin-text-muted)" }}>
        최근 유입 상담 내역이 없습니다.
      </div>
    );
  }

  return (
    <div style={{ border: "1px solid var(--admin-card-border)", borderRadius: "8px", background: "var(--admin-card)", overflow: "hidden" }}>
      <div style={{ padding: "8px 14px", borderBottom: "1px solid var(--admin-card-border)", fontSize: "12px", fontWeight: 700, color: "var(--admin-text-main)" }}>
        최근 유입 상담 내역 ({usages.length}건)
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
          <thead>
            <tr style={{ background: "var(--admin-bg)", borderBottom: "1px solid var(--admin-card-border)" }}>
              <th style={{ padding: "8px 12px", textAlign: "left", color: "var(--admin-text-muted)", fontWeight: 600 }}>고객</th>
              <th style={{ padding: "8px 12px", textAlign: "left", color: "var(--admin-text-muted)", fontWeight: 600 }}>제품(제품군)</th>
              <th style={{ padding: "8px 12px", textAlign: "right", color: "var(--admin-text-muted)", fontWeight: 600 }}>실적 단가</th>
              <th style={{ padding: "8px 12px", textAlign: "center", color: "var(--admin-text-muted)", fontWeight: 600 }}>상태</th>
              <th style={{ padding: "8px 12px", textAlign: "right", color: "var(--admin-text-muted)", fontWeight: 600 }}>접수일</th>
            </tr>
          </thead>
          <tbody>
            {usages.map((u, idx) => {
              const productDesc = u.products && u.products.length > 0
                ? u.products.map((p) => `${p.name}${p.category ? ` (${p.category})` : ""}`).join(", ")
                : "(접수 제품 없음)";
              return (
                <tr key={u.id || idx} style={{ borderBottom: "1px solid var(--admin-card-border)" }}>
                  <td style={{ padding: "8px 12px", color: "var(--admin-text-main)", fontWeight: 600 }}>{u.customerName || "고객"}</td>
                  <td style={{ padding: "8px 12px", color: "var(--admin-text-main)" }}>{productDesc}</td>
                  <td style={{ padding: "8px 12px", textAlign: "right" }}>
                    {u.amount !== null ? (
                      <strong style={{ color: "var(--admin-accent-text)" }}>₩{u.amount.toLocaleString()}</strong>
                    ) : (
                      <span style={{ color: "var(--admin-danger-text, #ef4444)", fontSize: "11px", fontWeight: 600 }}>단가 미설정</span>
                    )}
                  </td>
                  <td style={{ padding: "8px 12px", textAlign: "center" }}>
                    <span style={{ padding: "2px 6px", borderRadius: "4px", fontSize: "11px", background: "var(--admin-bg)", color: "var(--admin-text-main)" }}>
                      {u.stage}
                    </span>
                  </td>
                  <td style={{ padding: "8px 12px", textAlign: "right", color: "var(--admin-text-muted)" }}>
                    {fmtKst(u.createdAt, { dateStyle: "medium", timeStyle: "short" })}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
