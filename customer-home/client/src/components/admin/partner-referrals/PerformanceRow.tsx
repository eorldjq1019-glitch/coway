import React from "react";
import { ChevronDown, ChevronUp, Copy } from "lucide-react";
import { fmtKst } from "@/lib/adminDate";
import { PartnerRewardHistory } from "../PartnerRewardHistory";
import { PerformanceUsageList, type PerformanceUsageItemData } from "./PerformanceUsageList";

export type PerformanceUsage = PerformanceUsageItemData;

export type PerformanceItem = {
  code: string;
  label: string;
  ownerName?: string | null;
  enabled: boolean;
  usageCount: number;
  monthKey?: string;
  expectedThisMonth: number;
  confirmedThisMonth: number;
  installedCount: number;
  lastUsageAt?: Date | string | null;
  missingPriceCount: number;
  usages: PerformanceUsage[];
  recentUsages?: PerformanceUsage[];
  createdAt?: Date | string | null;
  totalMonthly?: number;
};

export interface PerformanceRowProps {
  item: PerformanceItem;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onCopyCode: (code: string) => void;
  onCopyLink: (code: string) => void;
  isPresidentOrAbove?: boolean;
  onSelectChangeCode?: (item: PerformanceItem) => void;
}

export const PerformanceRow: React.FC<PerformanceRowProps> = ({
  item,
  isExpanded,
  onToggleExpand,
  onCopyCode,
  onCopyLink,
  isPresidentOrAbove = false,
  onSelectChangeCode,
}) => {
  const cellStyle: React.CSSProperties = {
    padding: "12px 16px",
    borderBottom: "1px solid var(--admin-card-border)",
    verticalAlign: "middle",
  };

  return (
    <>
      <tr className="performance-row-tr">
        <td style={cellStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <strong style={{ fontSize: "14px", color: "var(--admin-text-main)", fontWeight: 700 }}>
              {item.code}
            </strong>
            <button
              type="button"
              style={{ fontSize: "11px", color: "var(--admin-accent-text)", background: "none", border: "none", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "2px", fontWeight: 600 }}
              onClick={() => onCopyCode(item.code)}
              title="코드 복사"
            >
              <Copy size={11} /> 복사
            </button>
            <button
              type="button"
              style={{ fontSize: "11px", color: "var(--admin-text-muted)", background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}
              onClick={() => onCopyLink(item.code)}
              title="링크 복사"
            >
              링크
            </button>
          </div>
        </td>

        <td style={cellStyle}>
          <div style={{ color: "var(--admin-text-main)", fontWeight: 600 }}>{item.label}</div>
          {item.ownerName && (
            <div style={{ fontSize: "11px", color: "var(--admin-text-muted)", marginTop: "2px" }}>
              {item.ownerName}
            </div>
          )}
        </td>

        <td style={cellStyle}>
          <span style={{ fontWeight: 700, color: "var(--admin-text-main)" }}>
            {item.usageCount.toLocaleString()}건
          </span>
          <span style={{ fontSize: "11px", color: "var(--admin-text-muted)", marginLeft: "4px" }}>
            (설치 {item.installedCount?.toLocaleString() ?? 0})
          </span>
        </td>

        <td style={cellStyle}>
          <div style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>
            예상 <strong style={{ color: "var(--admin-text-main)", fontWeight: 700 }}>₩{(item.expectedThisMonth ?? 0).toLocaleString()}</strong>
          </div>
          <div style={{ fontSize: "12px", color: "var(--admin-accent-text)", marginTop: "2px" }}>
            확정 <strong style={{ fontWeight: 700 }}>₩{(item.confirmedThisMonth ?? 0).toLocaleString()}</strong>
          </div>
          {(item.missingPriceCount ?? 0) > 0 && (
            <div style={{ fontSize: "11px", color: "var(--admin-danger-text, #ef4444)", fontWeight: 600, marginTop: "2px" }}>
              단가 미설정 {item.missingPriceCount}건
            </div>
          )}
        </td>

        <td style={cellStyle}>
          <span className={`referral-state ${item.enabled ? "on" : "off"}`}>
            {item.enabled ? "사용 중" : "중지"}
          </span>
        </td>

        <td style={{ ...cellStyle, fontSize: "12px", color: "var(--admin-text-muted)" }}>
          {item.lastUsageAt ? fmtKst(item.lastUsageAt, { dateStyle: "short" }) : "—"}
        </td>

        <td style={{ ...cellStyle, textAlign: "right" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            {isPresidentOrAbove && onSelectChangeCode && (
              <button
                type="button"
                style={{ fontSize: "12px", color: "var(--admin-accent-text)", fontWeight: 600, background: "none", border: "none", cursor: "pointer", padding: "4px 6px" }}
                onClick={() => onSelectChangeCode(item)}
              >
                코드 변경
              </button>
            )}
            <button
              type="button"
              style={{ padding: "4px", background: "none", border: "none", cursor: "pointer", color: "var(--admin-text-muted)" }}
              onClick={onToggleExpand}
              aria-label={isExpanded ? "상세 접기" : "상세 펼치기"}
            >
              {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          </div>
        </td>
      </tr>

      {isExpanded && (
        <tr className="performance-expanded-tr">
          <td colSpan={7} style={{ background: "var(--admin-bg)", padding: "16px 20px", borderBottom: "1px solid var(--admin-card-border)" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <PartnerRewardHistory partnerId={item.code} />
              <PerformanceUsageList usages={item.usages} />
            </div>
          </td>
        </tr>
      )}
    </>
  );
};
