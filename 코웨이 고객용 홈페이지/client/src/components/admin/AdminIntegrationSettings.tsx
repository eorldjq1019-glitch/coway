import React, { useState, useEffect } from "react";
import { Lock, ShieldCheck, Key, MessageSquare, Save, AlertTriangle } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export function AdminIntegrationSettings() {
  const configsQuery = trpc.systemConfigs.list.useQuery();
  const saveMutation = trpc.systemConfigs.save.useMutation({
    onSuccess: () => {
      toast.success("외부 API 연동 키가 안전하게 저장되었습니다.");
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
  const [isMasked, setIsMasked] = useState(false);

  useEffect(() => {
    if (!configsQuery.data) return;
    const smsCfg = configsQuery.data.find((c) => c.key === "solapi_sms")?.valueJson as any;
    if (smsCfg) {
      if (smsCfg.masked) {
        setIsMasked(true);
      } else {
        setIsMasked(false);
        if (smsCfg.apiKey) setSolapiApiKey(String(smsCfg.apiKey));
        if (smsCfg.apiSecret) setSolapiApiSecret(String(smsCfg.apiSecret));
        if (smsCfg.senderPhone) setSenderPhone(String(smsCfg.senderPhone));
        if (smsCfg.kakaoPfId) setKakaoPfId(String(smsCfg.kakaoPfId));
      }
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
              🔒 카카오 알림톡 & SMS API 연동 관리
            </h3>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", background: "#fef2f2", color: "#991b1b", padding: "2px 8px", borderRadius: "12px", fontSize: "11px", fontWeight: 700 }}>
              <Lock size={12} /> 최고관리자(HQ) 전용
            </span>
          </div>
          <p style={{ fontSize: "12px", color: "#6b7280", margin: "4px 0 0 0" }}>
            상담 신청 알림톡 및 지점 관리자 실시간 SMS 발송에 사용되는 마스터 인증키를 관리합니다.
          </p>
        </div>
        {!isMasked && (
          <button
            onClick={handleSave}
            disabled={saveMutation.isPending}
            style={{ display: "flex", alignItems: "center", gap: "6px", background: "#1e293b", color: "#fff", border: "none", padding: "8px 16px", borderRadius: "6px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}
          >
            <Save size={15} /> {saveMutation.isPending ? "저장 중..." : "API 키 안전 저장"}
          </button>
        )}
      </div>

      {isMasked ? (
        <div style={{ padding: "20px", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "6px", textAlign: "center" }}>
          <AlertTriangle size={24} color="#dc2626" style={{ margin: "0 auto 8px auto" }} />
          <b style={{ display: "block", color: "#991b1b", fontSize: "14px" }}>보안 통제: 접근 권한 제한</b>
          <p style={{ color: "#7f1d1d", fontSize: "12px", margin: "4px 0 0 0" }}>
            외부 API 키 및 통신사 연동 정보는 보안 규격에 따라 <b>최고 관리자(HQ 마스터 계정)</b>에게만 노출되며 일반 지점 관리자는 수정할 수 없습니다.
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
          <div>
            <label style={{ fontSize: "12px", fontWeight: 600, color: "#374151", display: "block", marginBottom: "4px" }}>Solapi / CoolSMS API Key</label>
            <input
              type="password"
              placeholder="NCSSXXXXXXXX"
              value={solapiApiKey}
              onChange={(e) => setSolapiApiKey(e.target.value)}
              style={{ width: "100%", padding: "7px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "13px", fontFamily: "monospace" }}
            />
          </div>
          <div>
            <label style={{ fontSize: "12px", fontWeight: 600, color: "#374151", display: "block", marginBottom: "4px" }}>API Secret Key</label>
            <input
              type="password"
              placeholder="••••••••••••••••••••••••"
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
      )}
    </div>
  );
}
