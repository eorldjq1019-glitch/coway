import React, { useState, useEffect } from "react";
import { Check, Percent, CreditCard, Save } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { WonHint } from "@/components/admin/WonHint";

export function AdminDiscountSettings() {
  const configsQuery = trpc.systemConfigs.list.useQuery();
  const saveMutation = trpc.systemConfigs.save.useMutation({
    onSuccess: () => {
      toast.success("할인 및 혜택 설정이 안전하게 저장되었습니다.");
      configsQuery.refetch();
    },
    onError: (err) => {
      toast.error(err.message || "설정 저장에 실패했습니다.");
    },
  });

  const [bundleEnabled, setBundleEnabled] = useState(false);
  const [bundleDiscountRate, setBundleDiscountRate] = useState(10);
  const [bundleMinCount, setBundleMinCount] = useState(2);

  const [affiliateCardEnabled, setAffiliateCardEnabled] = useState(false);
  const [affiliateCardName, setAffiliateCardName] = useState("코웨이 KB국민카드");
  const [affiliateDiscountAmount, setAffiliateDiscountAmount] = useState(15000);
  const [affiliateMinSpend, setAffiliateMinSpend] = useState(300000);

  useEffect(() => {
    if (!configsQuery.data) return;
    const bundleCfg = configsQuery.data.find((c) => c.key === "bundle_discount")?.valueJson as any;
    if (bundleCfg) {
      setBundleEnabled(Boolean(bundleCfg.enabled));
      if (bundleCfg.discountRate) setBundleDiscountRate(Number(bundleCfg.discountRate));
      if (bundleCfg.minCount) setBundleMinCount(Number(bundleCfg.minCount));
    }

    const cardCfg = configsQuery.data.find((c) => c.key === "affiliate_card")?.valueJson as any;
    if (cardCfg) {
      setAffiliateCardEnabled(Boolean(cardCfg.enabled));
      if (cardCfg.cardName) setAffiliateCardName(String(cardCfg.cardName));
      if (cardCfg.discountAmount) setAffiliateDiscountAmount(Number(cardCfg.discountAmount));
      if (cardCfg.minSpend) setAffiliateMinSpend(Number(cardCfg.minSpend));
    }
  }, [configsQuery.data]);

  const handleSave = () => {
    saveMutation.mutate({
      key: "bundle_discount",
      valueJson: { enabled: bundleEnabled, discountRate: bundleDiscountRate, minCount: bundleMinCount },
      isSecret: 0,
    });
    saveMutation.mutate({
      key: "affiliate_card",
      valueJson: { enabled: affiliateCardEnabled, cardName: affiliateCardName, discountAmount: affiliateDiscountAmount, minSpend: affiliateMinSpend },
      isSecret: 0,
    });
  };

  return (
    <div style={{ background: "var(--admin-card)", padding: "24px", borderRadius: "8px", border: "1px solid var(--admin-card-border)", marginBottom: "24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
        <div>
          <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "var(--admin-text-main)" }}>
            🎁 결합할인 & 제휴카드 혜택 관리 (CMS)
          </h3>
          <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: "4px 0 0 0" }}>
            고객 화면에 노출할 결합할인 및 제휴카드 시뮬레이터 활성화 여부와 요율을 설정합니다. (비활성화 시 고객 화면에 노출되지 않음)
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saveMutation.isPending}
          className="admin-chip-accent"
          style={{ display: "flex", alignItems: "center", gap: "6px", border: "none", padding: "8px 16px", borderRadius: "6px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}
        >
          <Save size={15} /> {saveMutation.isPending ? ADMIN_STATE_TEXT.saving : "설정 저장"}
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
        {/* 1. Bundle Discount */}
        <div style={{ padding: "16px", border: "1px solid var(--admin-card-border)", borderRadius: "6px", background: bundleEnabled ? "#faf5f0" : "var(--admin-bg)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <span style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600, fontSize: "14px", color: "var(--admin-text-main)" }}>
              <Percent size={16} color="var(--admin-accent-text)" /> 패키지 결합할인
            </span>
            <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "13px" }}>
              <input
                type="checkbox"
                checked={bundleEnabled}
                onChange={(e) => setBundleEnabled(e.target.checked)}
              />
              <b>{bundleEnabled ? "노출 중 (ON)" : "미노출 (OFF)"}</b>
            </label>
          </div>
          <div style={{ opacity: bundleEnabled ? 1 : 0.5, pointerEvents: bundleEnabled ? "auto" : "none" }}>
            <div style={{ marginBottom: "8px" }}>
              <label style={{ fontSize: "12px", color: "var(--admin-text-main)", display: "block" }}>최소 결합 제품 수</label>
              <input
                type="number"
                min="2"
                max="10"
                value={bundleMinCount}
                onChange={(e) => setBundleMinCount(Number(e.target.value))}
                style={{ width: "100%", padding: "6px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "13px" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "12px", color: "var(--admin-text-main)", display: "block" }}>할인율 (%)</label>
              <input
                type="number"
                min="1"
                max="50"
                value={bundleDiscountRate}
                onChange={(e) => setBundleDiscountRate(Number(e.target.value))}
                style={{ width: "100%", padding: "6px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "13px" }}
              />
            </div>
          </div>
        </div>

        {/* 2. Affiliate Card */}
        <div style={{ padding: "16px", border: "1px solid var(--admin-card-border)", borderRadius: "6px", background: affiliateCardEnabled ? "#faf5f0" : "var(--admin-bg)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <span style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600, fontSize: "14px", color: "var(--admin-text-main)" }}>
              <CreditCard size={16} color="var(--admin-accent-text)" /> 제휴카드 할인 시뮬레이터
            </span>
            <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "13px" }}>
              <input
                type="checkbox"
                checked={affiliateCardEnabled}
                onChange={(e) => setAffiliateCardEnabled(e.target.checked)}
              />
              <b>{affiliateCardEnabled ? "노출 중 (ON)" : "미노출 (OFF)"}</b>
            </label>
          </div>
          <div style={{ opacity: affiliateCardEnabled ? 1 : 0.5, pointerEvents: affiliateCardEnabled ? "auto" : "none" }}>
            <div style={{ marginBottom: "8px" }}>
              <label style={{ fontSize: "12px", color: "var(--admin-text-main)", display: "block" }}>대표 제휴카드명</label>
              <input
                type="text"
                value={affiliateCardName}
                onChange={(e) => setAffiliateCardName(e.target.value)}
                style={{ width: "100%", padding: "6px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "13px" }}
              />
            </div>
            <div>
              <label style={{ fontSize: "12px", color: "var(--admin-text-main)", display: "block" }}>월 최대 할인액 (원)</label>
              <input
                type="number"
                step="1000"
                value={affiliateDiscountAmount}
                onChange={(e) => setAffiliateDiscountAmount(Number(e.target.value))}
                style={{ width: "100%", padding: "6px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "13px" }}
              />
              <WonHint value={affiliateDiscountAmount} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
