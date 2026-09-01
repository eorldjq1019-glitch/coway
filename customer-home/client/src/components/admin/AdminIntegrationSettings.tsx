import React, { useState, useEffect } from "react";
import { Lock, Save } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export function AdminIntegrationSettings() {
  const configsQuery = trpc.systemConfigs.list.useQuery();
  const saveMutation = trpc.systemConfigs.save.useMutation({
    onSuccess: () => {
      toast.success("외부 API 연동 키가 안전하게 저장되었습니다.");
      setSolapiApiKey("");
      setSolapiApiSecret("");
      configsQuery.refetch();
    },
    onError: (err) => {
      toast.error(err.message || "권한이 없거나 저장에 실패했습니다.");
    },
  });

  const [solapiApiKey, setSolapiApiKey] = useState("");
  const [solapiApiSecret, setSolapiApiSecret] = useState("");
  const [senderPhone, setSenderPhone] = useState("1588-5200");
  const [kakaoPfId, setKakaoPfId] = useState("");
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
    }
  }, [configsQuery.data]);

  const handleSave = () => {
    saveMutation.mutate({
      key: "solapi_sms",
      valueJson: { apiKey: solapiApiKey, apiSecret: solapiApiSecret, senderPhone, kakaoPfId },
      isSecret: 1,
    });
  };

  return (
    <div style={{ background: "#fff", padding: "24px", borderRadius: "8px", border: "1px solid #e5e7eb", marginBottom: "24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "#1f2937" }}>
              🔒 카카오 알림톡 &amp; SMS API 연동 관리
            </h3>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", background: "#fef2f2", color: "#991b1b", padding: "2px 8px", borderRadius: "12px", fontSize: "11px", fontWeight: 700 }}>
              <Lock size={12} /> Write-Only 보안 적용
            </span>
          </div>
          <p style={{ fontSize: "12px", color: "#6b7280", margin: "4px 0 0 0" }}>
            상담 신청 알림톡 및 지점 관리자 실시간 SMS 발송에 사용되는 마스터 인증키를 관리합니다. (키는 저장 시 평문 노출 없이 안전하게 보호됩니다)
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saveMutation.isPending}
          style={{ display: "flex", alignItems: "center", gap: "6px", background: "#1e293b", color: "#fff", border: "none", padding: "8px 16px", borderRadius: "6px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}
        >
          <Save size={15} /> {saveMutation.isPending ? "저장 중..." : "API 키 안전 저장"}
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
            <label style={{ fontSize: "12px", fontWeight: 600, color: "#374151" }}>Solapi / CoolSMS API Key</label>
            {maskedApiKey && (
              <span style={{ fontSize: "11px", fontFamily: "monospace", background: "#f3f4f6", color: "#4b5563", padding: "1px 6px", borderRadius: "4px" }}>
                현재: {maskedApiKey}
              </span>
            )}
          </div>
          <input
            type="password"
            placeholder="변경 시에만 입력하세요"
            value={solapiApiKey}
            onChange={(e) => setSolapiApiKey(e.target.value)}
            style={{ width: "100%", padding: "7px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "13px", fontFamily: "monospace" }}
          />
        </div>
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
            <label style={{ fontSize: "12px", fontWeight: 600, color: "#374151" }}>API Secret Key</label>
            {maskedApiSecret && (
              <span style={{ fontSize: "11px", fontFamily: "monospace", background: "#f3f4f6", color: "#4b5563", padding: "1px 6px", borderRadius: "4px" }}>
                현재: {maskedApiSecret}
              </span>
            )}
          </div>
          <input
            type="password"
            placeholder="변경 시에만 입력하세요"
            value={solapiApiSecret}
            onChange={(e) => setSolapiApiSecret(e.target.value)}
            style={{ width: "100%", padding: "7px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "13px", fontFamily: "monospace" }}
          />
        </div>
        <div>
          <label style={{ fontSize: "12px", fontWeight: 600, color: "#374151", display: "block", marginBottom: "4px" }}>통신사 승인 공식 발신번호</label>
          <input
            type="text"
            placeholder="1588-5200"
            value={senderPhone}
            onChange={(e) => setSenderPhone(e.target.value)}
            style={{ width: "100%", padding: "7px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "13px" }}
          />
        </div>
        <div>
          <label style={{ fontSize: "12px", fontWeight: 600, color: "#374151", display: "block", marginBottom: "4px" }}>카카오톡 비즈니스 채널 Plus Friend ID</label>
          <input
            type="text"
            placeholder="@coway_official"
            value={kakaoPfId}
            onChange={(e) => setKakaoPfId(e.target.value)}
            style={{ width: "100%", padding: "7px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "13px" }}
          />
        </div>
      </div>
    </div>
  );
}
