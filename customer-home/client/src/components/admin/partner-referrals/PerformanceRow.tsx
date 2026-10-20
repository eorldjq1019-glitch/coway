import React from "react";
import { ChevronDown, ChevronUp, Copy } from "lucide-react";
import { fmtKst } from "@/lib/adminDate";
import { PartnerRewardHistory } from "../PartnerRewardHistory";

export type PerformanceItem = {
  code: string;
  label: string;
  ownerName?: string | null;
  enabled: boolean;
  usageCount: number;
  totalMonthly: number;
  recentUsages: Array<{
    id: string;
    customerName: string;
    monthlyTotal: number;
    createdAt?: Date | string | null;
  }>;
  createdAt?: Date | string | null;
};

type PerformanceRowProps = {
  item: PerformanceItem;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onCopyCode: (code: string) => void;
  onCopyLink: (code: string) => void;
};

export const PerformanceRow: React.FC<PerformanceRowProps> = ({
  item,
  isExpanded,
  onToggleExpand,
  onCopyCode,
  onCopyLink,
}) => {
  return (
    <article className="performance-row">
      <div className="performance-row-main">
        <div className="performance-code-info">
          <span className={`referral-state ${item.enabled ? "on" : "off"}`}>
            {item.enabled ? "사용 중" : "중지"}
          </span>
          <div>
            <div className="flex items-center gap-2">
              <strong className="text-base" style={{ color: "var(--admin-text-main)" }}>{item.code}</strong>
              <button
                type="button"
                className="text-xs text-sky-600 hover:text-sky-700 inline-flex items-center gap-1 font-semibold"
                onClick={() => onCopyCode(item.code)}
                title="코드 복사"
              >
                <Copy size={12} /> 복사
              </button>
              <button
                type="button"
                className="text-xs text-slate-500 hover:text-slate-700 font-semibold"
                onClick={() => onCopyLink(item.code)}
                title="링크 복사"
              >
                링크 복사
              </button>
            </div>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              {item.label}
              {item.ownerName ? ` · ${item.ownerName}` : ""}
            </p>
          </div>
        </div>

        <div className="performance-stats">
          <div className="performance-stat-item">
            <small>상담 유입 실적</small>
            <strong>{item.usageCount.toLocaleString()}건</strong>
          </div>
          <div className="performance-stat-item">
            <small>합산 월 렌탈료</small>
            <strong className="highlight">{item.totalMonthly.toLocaleString()}원</strong>
          </div>
          <button
            type="button"
            className="p-1 text-slate-400 hover:text-slate-600 rounded"
            onClick={onToggleExpand}
            aria-label={isExpanded ? "상세 접기" : "상세 펼치기"}
          >
            {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="performance-usages-preview">
          <PartnerRewardHistory partnerId={item.code} />
          {item.recentUsages.length > 0 && (
            <>
              <p>최근 유입 상담 내역 ({item.recentUsages.length}건)</p>
              {item.recentUsages.map((usage) => (
                <div className="performance-usage-item" key={usage.id}>
                  <span>{usage.customerName || "고객"}</span>
                  <strong>월 {Number(usage.monthlyTotal || 0).toLocaleString()}원</strong>
                  <time>
                    {fmtKst(usage.createdAt, {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </time>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </article>
  );
};
