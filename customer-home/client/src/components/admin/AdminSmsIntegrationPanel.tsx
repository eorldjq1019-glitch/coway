import React, { useState, useEffect } from "react";
import { Save } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";

export function AdminSmsIntegrationPanel() {
  const { t } = useI18n();
  const configsQuery = trpc.systemConfigs.list.useQuery();
  const saveMutation = trpc.systemConfigs.save.useMutation({
    onSuccess: () => {
      toast.success(
        t("admin.sms.saveSuccess", {
          defaultValue:
            "저장했습니다. 문자 발송은 개발자 콘솔의 '상담원 문자 발송' 토글이 켜져야 동작합니다. 광고 문자는 080 수신거부 번호가 있어야 보낼 수 있습니다.",
        })
      );
      setApiKey("");
      setApiSecret("");
      configsQuery.refetch();
    },
    onError: (err) => toast.error(err.message || t("admin.sms.saveFailed", { defaultValue: "저장 실패" })),
  });

  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [senderPhone, setSenderPhone] = useState("");
  const [kakaoPfId, setKakaoPfId] = useState("");
  const [optOutNumber, setOptOutNumber] = useState("");
  const [maskedApiKey, setMaskedApiKey] = useState<string | null>(null);
  const [maskedApiSecret, setMaskedApiSecret] = useState<string | null>(null);

  useEffect(() => {
    if (!configsQuery.data) return;
    const smsCfg = configsQuery.data.find((c) => c.key === "solapi_sms")?.valueJson as any;
    if (smsCfg) {
      if (smsCfg.apiKeyMasked) setMaskedApiKey(String(smsCfg.apiKeyMasked));
      if (smsCfg.apiSecretMasked) setMaskedApiSecret(String(smsCfg.apiSecretMasked));
      if (smsCfg.senderPhone) setSenderPhone(String(smsCfg.senderPhone));
      if (smsCfg.kakaoPfId) setKakaoPfId(String(smsCfg.kakaoPfId));
      if (smsCfg.optOutNumber) setOptOutNumber(String(smsCfg.optOutNumber));
    }
  }, [configsQuery.data]);

  const handleSave = () => {
    if (configsQuery.isLoading) return;
    if (!senderPhone.trim()) {
      toast.error(t("admin.sms.senderPhoneRequired", { defaultValue: "발신번호를 입력해주세요." }));
      return;
    }
    saveMutation.mutate({
      key: "solapi_sms",
      valueJson: {
        apiKey,
        apiSecret,
        senderPhone: senderPhone.trim(),
        kakaoPfId: kakaoPfId.trim(),
        optOutNumber: optOutNumber.trim(),
      },
      isSecret: 1,
    });
  };

  return (
    <div
      style={{
        background: "var(--admin-card, #ffffff)",
        padding: "20px",
        borderRadius: "10px",
        border: "1px solid var(--admin-card-border)",
        marginBottom: "20px",
        color: "var(--admin-text-main, #1c2a22)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <h3 style={{ fontSize: "15px", fontWeight: 700, margin: 0, color: "var(--admin-text-main, #1c2a22)" }}>
            {t("admin.sms.title", { defaultValue: "🔒 카카오 알림톡 & SMS API 연동 관리" })}
          </h3>
          <span style={{ background: "var(--admin-danger-soft)", color: "var(--admin-danger-text)", padding: "2px 8px", borderRadius: "12px", fontSize: "10px", fontWeight: 700 }}>
            {t("admin.sms.writeOnlyBadge", { defaultValue: "Write-Only" })}
          </span>
          <span className="card-status-badge locked">
            {t("admin.sms.notLinkedBadge", { defaultValue: "토글로 켜기" })}
          </span>
        </div>
        <button
          onClick={handleSave}
          disabled={saveMutation.isPending || configsQuery.isLoading}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "5px",
            background: "var(--admin-accent)",
            color: "var(--admin-on-accent)",
            border: "none",
            padding: "6px 14px",
            borderRadius: "6px",
            fontSize: "12px",
            fontWeight: 600,
            cursor: saveMutation.isPending || configsQuery.isLoading ? "not-allowed" : "pointer",
            opacity: configsQuery.isLoading ? 0.6 : 1,
          }}
        >
          <Save size={13} />{" "}
          {saveMutation.isPending
            ? t("admin.sms.savingBtn", { defaultValue: ADMIN_STATE_TEXT.saving })
            : t("admin.sms.saveBtn", { defaultValue: "API 키 저장" })}
        </button>
      </div>
      <p style={{ fontSize: "12px", color: "var(--admin-text-muted, #5b6b60)", margin: "0 0 14px 0", lineHeight: 1.4 }}>
        {t("admin.sms.noticeNotLinked", {
          defaultValue:
            "문자 발송은 개발자 콘솔의 '상담원 문자 발송' 토글이 켜져야 동작합니다. 광고 문자는 080 수신거부 번호가 있어야 보낼 수 있습니다.",
        })}
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
        <div>
          <label style={{ display: "block", fontSize: "11px", fontWeight: 600, marginBottom: "4px", color: "var(--admin-text-muted)" }}>
            {t("admin.sms.apiKeyLabel", { defaultValue: "Solapi / CoolSMS API Key" })}{" "}
            {maskedApiKey && (
              <span style={{ fontFamily: "monospace", fontSize: "10px", background: "var(--admin-bg)", padding: "1px 4px", borderRadius: "3px" }}>
                ({maskedApiKey})
              </span>
            )}
          </label>
          <input
            type="password"
            name="sms-api-key"
            autoComplete="new-password"
            placeholder={t("admin.sms.secretPlaceholder", { defaultValue: "변경 시에만 입력" })}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            style={{ width: "100%", padding: "6px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "12px", fontFamily: "monospace", background: "var(--admin-card)", color: "var(--admin-text-main, #1c2a22)" }}
          />
        </div>
        <div>
          <label style={{ display: "block", fontSize: "11px", fontWeight: 600, marginBottom: "4px", color: "var(--admin-text-muted)" }}>
            {t("admin.sms.apiSecretLabel", { defaultValue: "API Secret Key" })}{" "}
            {maskedApiSecret && (
              <span style={{ fontFamily: "monospace", fontSize: "10px", background: "var(--admin-bg)", padding: "1px 4px", borderRadius: "3px" }}>
                ({maskedApiSecret})
              </span>
            )}
          </label>
          <input
            type="password"
            name="sms-api-secret"
            autoComplete="new-password"
            placeholder={t("admin.sms.secretPlaceholder", { defaultValue: "변경 시에만 입력" })}
            value={apiSecret}
            onChange={(e) => setApiSecret(e.target.value)}
            style={{ width: "100%", padding: "6px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "12px", fontFamily: "monospace", background: "var(--admin-card)", color: "var(--admin-text-main, #1c2a22)" }}
          />
        </div>
        <div>
          <label style={{ display: "block", fontSize: "11px", fontWeight: 600, marginBottom: "4px", color: "var(--admin-text-muted)" }}>
            {t("admin.sms.senderPhoneLabel", { defaultValue: "발신번호" })}
          </label>
          <input
            type="text"
            placeholder={t("admin.sms.senderPhonePlaceholder", { defaultValue: "발신번호 입력 (예: 02-1234-5678)" })}
            value={senderPhone}
            onChange={(e) => setSenderPhone(e.target.value)}
            style={{ width: "100%", padding: "6px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "12px", fontFamily: "monospace", background: "var(--admin-card)", color: "var(--admin-text-main, #1c2a22)" }}
          />
          <span style={{ display: "block", fontSize: "10px", color: "var(--admin-text-muted)", marginTop: "4px" }}>
            {t("admin.sms.senderPhoneHelp", { defaultValue: "발신번호는 사전 등록이 필요합니다" })}
          </span>
        </div>
        <div>
          <label style={{ display: "block", fontSize: "11px", fontWeight: 600, marginBottom: "4px", color: "var(--admin-text-muted)" }}>
            {t("admin.sms.kakaoPfIdLabel", { defaultValue: "카카오 채널ID" })}
          </label>
          <input
            type="text"
            placeholder={t("admin.sms.kakaoPfIdPlaceholder", { defaultValue: "카카오 채널 검색용 ID (예: @coway)" })}
            value={kakaoPfId}
            onChange={(e) => setKakaoPfId(e.target.value)}
            style={{ width: "100%", padding: "6px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "12px", fontFamily: "monospace", background: "var(--admin-card)", color: "var(--admin-text-main, #1c2a22)" }}
          />
        </div>
        <div>
          <label style={{ display: "block", fontSize: "11px", fontWeight: 600, marginBottom: "4px", color: "var(--admin-text-muted)" }}>
            {t("admin.sms.optOutNumberLabel", { defaultValue: ADMIN_STATE_TEXT.smsOptOutLabel })}
          </label>
          <input
            type="text"
            placeholder={t("admin.sms.optOutNumberPlaceholder", { defaultValue: ADMIN_STATE_TEXT.smsOptOutPlaceholder })}
            value={optOutNumber}
            onChange={(e) => setOptOutNumber(e.target.value)}
            style={{ width: "100%", padding: "6px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "12px", fontFamily: "monospace", background: "var(--admin-card)", color: "var(--admin-text-main, #1c2a22)" }}
          />
        </div>
      </div>
    </div>
  );
}
