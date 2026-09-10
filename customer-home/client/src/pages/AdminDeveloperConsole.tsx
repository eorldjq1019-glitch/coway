import { useState, useEffect } from "react";
import { Power, AlertOctagon, Lock, Unlock, RefreshCw, Save } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import AdminShell from "./AdminShell";
import { AdminApiKeyPanel } from "@/components/admin/AdminApiKeyPanel";
import { AdminLlmUsagePanel } from "@/components/admin/AdminLlmUsagePanel";
import "./AdminDeveloperConsole.css";

function AdminSmsIntegrationPanel() {
  const configsQuery = trpc.systemConfigs.list.useQuery();
  const saveMutation = trpc.systemConfigs.save.useMutation({
    onSuccess: () => {
      toast.success("외부 API 연동 키가 안전하게 저장되었습니다.");
      setApiKey("");
      setApiSecret("");
      configsQuery.refetch();
    },
    onError: (err) => toast.error(err.message || "저장 실패"),
  });

  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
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
      valueJson: { apiKey, apiSecret, senderPhone, kakaoPfId },
      isSecret: 1,
    });
  };

  return (
    <div style={{ background: "var(--admin-card, #ffffff)", padding: "20px", borderRadius: "10px", border: "1px solid var(--admin-card-border)", marginBottom: "20px", color: "var(--admin-text-main, #1c2a22)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <h3 style={{ fontSize: "15px", fontWeight: 700, margin: 0, color: "var(--admin-text-main, #1c2a22)" }}>🔒 카카오 알림톡 &amp; SMS API 연동 관리</h3>
          <span style={{ background: "var(--admin-danger-soft)", color: "var(--admin-danger-text)", padding: "2px 8px", borderRadius: "12px", fontSize: "10px", fontWeight: 700 }}>Write-Only</span>
        </div>
        <button onClick={handleSave} disabled={saveMutation.isPending} style={{ display: "flex", alignItems: "center", gap: "5px", background: "var(--admin-text-main)", color: "#fff", border: "none", padding: "6px 14px", borderRadius: "6px", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}>
          <Save size={13} /> {saveMutation.isPending ? "저장 중..." : "API 키 저장"}
        </button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
        <div>
          <label style={{ display: "block", fontSize: "11px", fontWeight: 600, marginBottom: "4px", color: "var(--admin-text-muted)" }}>
            Solapi / CoolSMS API Key {maskedApiKey && <span style={{ fontFamily: "monospace", fontSize: "10px", background: "var(--admin-bg)", padding: "1px 4px", borderRadius: "3px" }}>({maskedApiKey})</span>}
          </label>
          <input type="password" placeholder="변경 시에만 입력" value={apiKey} onChange={(e) => setApiKey(e.target.value)} style={{ width: "100%", padding: "6px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "12px", fontFamily: "monospace", background: "var(--admin-card)", color: "var(--admin-text-main, #1c2a22)" }} />
        </div>
        <div>
          <label style={{ display: "block", fontSize: "11px", fontWeight: 600, marginBottom: "4px", color: "var(--admin-text-muted)" }}>
            API Secret Key {maskedApiSecret && <span style={{ fontFamily: "monospace", fontSize: "10px", background: "var(--admin-bg)", padding: "1px 4px", borderRadius: "3px" }}>({maskedApiSecret})</span>}
          </label>
          <input type="password" placeholder="변경 시에만 입력" value={apiSecret} onChange={(e) => setApiSecret(e.target.value)} style={{ width: "100%", padding: "6px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "12px", fontFamily: "monospace", background: "var(--admin-card)", color: "var(--admin-text-main, #1c2a22)" }} />
        </div>
      </div>
    </div>
  );
}

export default function AdminDeveloperConsole() {
  const utils = trpc.useUtils();
  const listQuery = trpc.featureFlags.listAll.useQuery();
  const toggleMutation = trpc.featureFlags.toggle.useMutation({
    onSuccess: (data) => {
      utils.featureFlags.invalidate();
      toast.success(`[${data.flag.name}] 상태가 ${data.flag.isEnabled ? "활성화(ON)" : "잠금(OFF)"}되었습니다.`);
    },
    onError: (err) => toast.error(err.message || "기능 상태 변경 실패"),
  });

  const flags = listQuery.data || [];
  const emergencyFlag = flags.find((f) => f.key === "emergency_killswitch");
  const isEmergencyActive = emergencyFlag?.isEnabled ?? false;

  const handleToggle = (key: string, currentVal: boolean) => {
    toggleMutation.mutate({ key, isEnabled: !currentVal });
  };

  return (
    <AdminShell title="개발자 기능 제어 센터" eyebrow="DEVELOPER KILL-SWITCH CONSOLE">
      <div className="dev-console-shell">
        <section className={`dev-emergency-banner ${isEmergencyActive ? "active" : ""}`}>
          <div className="emergency-icon-wrap"><AlertOctagon size={28} /></div>
          <div className="emergency-info">
            <h3>🚨 전사 비상 셧다운 킬스위치 (Emergency Master Switch)</h3>
            <p>{isEmergencyActive ? "현재 전사 비상 점검 모드가 발동 중입니다." : "긴급 보안 위협 시 관리자 메뉴 노출 및 데이터 내보내기를 일괄 차단합니다. (고객 인입은 미차단)"}</p>
          </div>
          <button className={`emergency-toggle-btn ${isEmergencyActive ? "is-kill" : ""}`} disabled={toggleMutation.isPending} onClick={() => handleToggle("emergency_killswitch", isEmergencyActive)}>
            <Power size={16} /> {isEmergencyActive ? "비상 모드 해제" : "전사 긴급 셧다운"}
          </button>
        </section>

        <AdminApiKeyPanel />
        <AdminSmsIntegrationPanel />
        <AdminLlmUsagePanel />

        <div className="dev-grid-header">
          <div>
            <h2>핵심 기능 모듈 제어 ({flags.length}개)</h2>
            <p>스위치를 토글하면 최대 5분 내 반영됩니다. (서버 캐시 30초, 화면 폴링 5분)</p>
          </div>
          <button className="dev-refresh-btn" onClick={() => listQuery.refetch()}>
            <RefreshCw size={14} className={listQuery.isFetching ? "spin" : ""} /> 새로고침
          </button>
        </div>

        <div className="dev-features-grid">
          {flags.filter((f) => f.key !== "emergency_killswitch").map((flag) => {
            const isEffectiveOn = isEmergencyActive ? false : flag.isEnabled;
            return (
              <div key={flag.key} className={`dev-feature-card ${isEffectiveOn ? "is-on" : "is-off"}`}>
                <div className="card-top-row">
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span className="card-category-badge">{flag.category}</span>
                    {flag.key === "filter_autodelivery" && (
                      <span
                        className="card-status-badge unimplemented"
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          color: "#d97706",
                          background: "rgba(217, 119, 6, 0.12)",
                          border: "1px solid rgba(217, 119, 6, 0.35)",
                          padding: "2px 6px",
                          borderRadius: "4px",
                        }}
                      >
                        미구현
                      </span>
                    )}
                  </div>
                  <span className={`card-status-badge ${isEffectiveOn ? "live" : "locked"}`}>
                    {isEffectiveOn ? <Unlock size={11} /> : <Lock size={11} />} {isEffectiveOn ? "LIVE" : "LOCKED"}
                  </span>
                </div>
                <div className="card-content">
                  <h4>{flag.name}</h4><p>{flag.description}</p>
                </div>
                <div className="card-bottom-row">
                  <span className="scope-tag">{flag.targetScope}</span>
                  <button className={`dev-switch-btn ${flag.isEnabled ? "on" : "off"}`} disabled={toggleMutation.isPending || isEmergencyActive} onClick={() => handleToggle(flag.key, flag.isEnabled)}>
                    <span className="switch-knob" /><span className="switch-text">{flag.isEnabled ? "ON" : "OFF"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AdminShell>
  );
}
