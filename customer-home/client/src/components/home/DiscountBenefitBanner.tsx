import React from "react";
import { Gift, CreditCard, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { trpc } from "@/lib/trpc";

interface DiscountBenefitBannerProps {
  selectedProductCount: number;
  totalMonthlyFee: number;
  configs?: any[];
}

export function DiscountBenefitBanner({
  selectedProductCount,
  totalMonthlyFee,
  configs: propConfigs,
}: DiscountBenefitBannerProps) {
  const { t } = useI18n();
  const publicConfigsQuery = trpc.systemConfigs.public.useQuery(undefined, {
    staleTime: 300_000,
    enabled: !propConfigs,
  });

  const configs = propConfigs || publicConfigsQuery.data || [];
  if (configs.length === 0) return null;

  const bundleCfg = configs.find((c: any) => c.key === "bundle_discount")?.valueJson as any;
  const cardCfg = configs.find((c: any) => c.key === "affiliate_card")?.valueJson as any;

  const isBundleActive = Boolean(bundleCfg?.enabled && selectedProductCount >= (bundleCfg.minCount ?? 2));
  const isCardActive = Boolean(cardCfg?.enabled);

  if (!isBundleActive && !isCardActive) return null;

  const bundleDiscountAmount = isBundleActive ? Math.floor(totalMonthlyFee * ((bundleCfg.discountRate ?? 10) / 100)) : 0;
  const cardDiscountAmount = isCardActive ? Number(cardCfg.discountAmount ?? 15000) : 0;

  return (
    <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "6px", padding: "8px 12px", margin: "6px 0", fontSize: "11px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700, color: "var(--primary)", marginBottom: "4px" }}>
        <Sparkles size={13} /> {t("benefit.title")}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
        {isBundleActive && (
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--foreground)" }}>
            <span><Gift size={12} style={{ display: "inline", verticalAlign: "middle", marginRight: "4px" }} /> {t("benefit.bundleDiscount", { count: selectedProductCount, rate: bundleCfg.discountRate })}</span>
            <b>{t("showroom.cart.packageMonthlySavedAmount", { amount: bundleDiscountAmount.toLocaleString("ko-KR") })}</b>
          </div>
        )}
        {isCardActive && (
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--foreground)" }}>
            <span><CreditCard size={12} style={{ display: "inline", verticalAlign: "middle", marginRight: "4px" }} /> {t("benefit.cardDiscount", { cardName: cardCfg.cardName ?? t("benefit.defaultCardName") })}</span>
            <b>{t("showroom.cart.packageMonthlySavedAmount", { amount: cardDiscountAmount.toLocaleString("ko-KR") })}</b>
          </div>
        )}
      </div>
    </div>
  );
}
