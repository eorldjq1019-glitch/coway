import React from "react";
import { Eye, EyeOff, PhoneCall, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openEstimatePdfWindow } from "@/lib/pdfEstimateUtils";
import { canMakePhoneCall, getContactPreferenceBadge } from "@/lib/contactGuard";
import { useI18n } from "@/lib/i18n/useI18n";
import { fmtKst } from "@/lib/adminDate";
import { formatWon } from "@/lib/formatMoney"; import { LeadIntakeInfo } from "./LeadIntakeInfo";

export function formatPreferredTime(t: unknown): string {
  if (!t) return "상시 가능";
  if (typeof (t as any)?.toDate === "function") {
    return fmtKst((t as any).toDate(), {
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    });
  }
  if (typeof (t as any)?.seconds === "number") {
    return fmtKst(new Date((t as any).seconds * 1000), {
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    });
  }
  if (t instanceof Date) {
    return fmtKst(t, {
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    });
  }
  if (typeof t === "string") {
    const trimmed = t.trim();
    if (!trimmed) return "상시 가능";
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      const parsed = new Date(trimmed);
      if (!isNaN(parsed.getTime())) {
        return fmtKst(parsed, {
          year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
        });
      }
    }
    return trimmed;
  }
  if (typeof t === "object") {
    const o = t as Record<string, unknown>;
    const c = o.slot ?? o.preferredTimeSlot ?? o.time ?? o.label ?? o.text ?? o.value ?? o.formatted;
    if (typeof c === "string" && c.trim()) return c.trim();
    for (const v of Object.values(o)) {
      if (typeof v === "string" && v.trim()) return v.trim();
      if (typeof v === "number") return String(v);
    }
    return "상시 가능";
  }
  return "-";
}

export function convertLeadItemsToEstimateProducts(items: any[] | undefined | null): any[] {
  if (!items || !Array.isArray(items) || items.length === 0) return [];
  return items.map((item, idx) => ({
    id: item.productId || item.id || `prod-${idx}`,
    name: item.name || item.productName || item.productId || "코웨이 맞춤 제품",
    category: item.category || "렌탈",
    price: item.monthlyFee ? `${Number(item.monthlyFee).toLocaleString()}원/월` : "상담 시 확정",
    monthlyFee: Number(item.monthlyFee) || 0,
    rentalPlans: item.term && item.monthlyFee ? { [`${item.term}년`]: Number(item.monthlyFee) } : undefined,
  }));
}

interface AdminLeadSummaryCardProps {
  lead: any;
  unmaskedPhone: string | null;
  maskedPhone: string;
  isPresident: boolean;
  canForceUnlock: boolean;
  isPurgePending: boolean;
  isUnmaskPending: boolean;
  onToggleUnmask: () => void;
  onRequestPurge: () => void;
}

export function AdminLeadSummaryCard({
  lead,
  unmaskedPhone,
  maskedPhone,
  isPresident,
  canForceUnlock,
  isPurgePending,
  isUnmaskPending,
  onToggleUnmask,
  onRequestPurge,
}: AdminLeadSummaryCardProps) {
  const { t } = useI18n();
  const customerName = lead.customerName ?? lead.name ?? "고객";
  const callGuard = canMakePhoneCall(lead.contactPreference, { isManagerOverride: canForceUnlock });
  const contactBadge = getContactPreferenceBadge(lead.contactPreference);

  const mAt = lead.marketingConsentAt ? new Date(lead.marketingConsentAt) : null;
  const isM = Boolean(mAt && !isNaN(mAt.getTime()));
  const isN = Boolean(lead.nightConsentAt);
  const isRe = isM && mAt && (Date.now() - mAt.getTime() > 2 * 365 * 24 * 60 * 60 * 1000);
  const dtStr = isM && mAt ? `${mAt.getFullYear()}.${String(mAt.getMonth() + 1).padStart(2, "0")}.${String(mAt.getDate()).padStart(2, "0")}` : "";

  const rawItems = lead.quoteSnapshot?.items ?? lead.planJson?.items;
  const selectedProducts = convertLeadItemsToEstimateProducts(rawItems);
  const monthlyFeeNum = Number(lead.quoteSnapshot?.monthlyFee ?? lead.planJson?.monthlyTotal ?? 0);

  const handleOpenEstimate = () => {
    openEstimatePdfWindow({
      selectedProducts,
      term: String(lead.quoteSnapshot?.term ?? lead.planJson?.term ?? "5"),
      totalMonthlyFee: monthlyFeeNum,
      formattedTotalMonthlyFee: selectedProducts.length > 0 && monthlyFeeNum > 0 ? `${monthlyFeeNum.toLocaleString()}원` : "상담 시 확정",
      customerName,
      customerPhone: unmaskedPhone || lead.phone,
    });
  };

  return (
    <section className="admin-drawer-section">
      <div className="admin-info-grid">
        <div><small>고객명</small><strong>{customerName}</strong></div>
        <div data-pii="true">
          <small>연락처</small>
          <strong style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            {unmaskedPhone ? (
              <a href={`tel:${unmaskedPhone}`} style={{ color: "var(--admin-accent-text)", textDecoration: "underline", display: "flex", alignItems: "center", gap: "4px" }}>
                <PhoneCall size={12} /> {unmaskedPhone}
              </a>
            ) : (
              maskedPhone
            )}
            <button
              type="button"
              onClick={onToggleUnmask}
              disabled={isUnmaskPending}
              style={{ border: "none", background: "none", cursor: "pointer", color: "var(--admin-accent-text)" }}
            >
              {unmaskedPhone ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </strong>
        </div>
        <div><small>희망 지역</small><strong>{lead.region || "전국"}</strong></div>
        <div><small>상담 희망 시간</small><strong>{formatPreferredTime(lead.preferredTime)}</strong></div>
        {lead.quoteSnapshot && (
          <div style={{ gridColumn: "span 2", background: "var(--admin-bg)", padding: "4px 8px", borderRadius: "6px", fontSize: "11px" }}>
            <small style={{ color: "var(--admin-text-muted)" }}>접수 당시 견적 ({lead.quoteSnapshot.channel === "special" ? "특판" : "일반"}):</small> <strong>{formatWon(lead.quoteSnapshot.monthlyFee)}</strong>
          </div>
        )}
        {lead.planJson?.installCheck && (
          <div style={{ gridColumn: "span 2", background: "color-mix(in srgb, var(--admin-accent-text) 15%, var(--admin-card))", padding: "4px 8px", borderRadius: "6px", fontSize: "11px", color: "var(--admin-text-main)" }}>
            <small style={{ color: "var(--admin-accent-text)" }}>설치 환경 점검:</small> <strong>{lead.planJson.installCheck.status === "ok" ? "✅ 적합" : "⚠️ 사전 조치 필요"}</strong>
          </div>
        )}
        <LeadIntakeInfo lead={lead} />
        <div style={{ gridColumn: "span 2", display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--admin-bg)", padding: "4px 8px", borderRadius: "6px", fontSize: "11px" }}>
          <div>
            <small style={{ color: "var(--admin-text-muted)", marginRight: "6px" }}>{t("admin.drawer.consentMarketing")}:</small>
            <strong>{isM ? `○ (${dtStr})` : "×"} · {t("admin.drawer.consentNight")} {isN ? "○" : "×"}</strong>
          </div>
          {isRe && (
            <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-danger-text)", background: "var(--admin-danger-soft)", padding: "1px 6px", borderRadius: "4px" }}>
              ⚠️ {t("admin.drawer.reconsentNeeded")}
            </span>
          )}
        </div>
        {lead.referralCode && (
          <div style={{ gridColumn: "span 2", background: "var(--admin-bg)", padding: "4px 8px", borderRadius: "6px", fontSize: "11px" }}>
            <small style={{ color: "var(--admin-text-muted)", marginRight: "6px" }}>추천인 코드:</small>
            <strong data-user-content>{lead.referralCode}</strong>
          </div>
        )}
        <div style={{ gridColumn: "span 2", background: contactBadge.isNoCall ? "color-mix(in srgb, var(--admin-danger) 15%, var(--admin-card))" : "color-mix(in srgb, var(--admin-accent-text) 15%, var(--admin-card))", padding: "4px 8px", borderRadius: "6px", fontSize: "11px", color: "var(--admin-text-main)" }}>
          <small>연락 방식: </small>
          <strong>
            {contactBadge.text}
            {canForceUnlock && <span style={{ fontSize: "10px", fontWeight: "normal", opacity: 0.85 }}> · 팀장 이상은 통화 가능</span>}
          </strong>
        </div>
      </div>
      <div style={{ marginTop: "10px", display: "flex", justifyContent: "flex-end", gap: "8px" }}>
        {isPresident && (
          <Button
            size="sm"
            variant="outline"
            disabled={isPurgePending}
            style={{ height: "24px", fontSize: "11px", borderColor: "var(--admin-danger)", color: "var(--admin-danger-text)", fontWeight: 700 }}
            onClick={onRequestPurge}
          >
            <Trash2 size={12} className="mr-1" /> 개인정보 즉시 파기
          </Button>
        )}
        <Button
          size="sm"
          variant="outline"
          style={{ height: "24px", fontSize: "11px", borderColor: "var(--admin-accent-text)", color: "var(--admin-accent-text)", fontWeight: 700 }}
          onClick={handleOpenEstimate}
        >
          📄 맞춤 견적서
        </Button>
      </div>
    </section>
  );
}
