import React, { useState } from "react";
import { Key, Save, Activity, CheckCircle2, XCircle, AlertTriangle, Shield, Clock } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { fmtKst } from "@/lib/adminDate";
import { toast } from "sonner";

interface TestState {
  isPending: boolean;
  result?: {
    ok: boolean;
    latencyMs: number;
    message: string;
    errorCategory?: string;
  };
}

export function AdminApiKeyPanel() {
  const keysStatusQuery = trpc.llmOps.getApiKeysStatus.useQuery();
  const saveMutation = trpc.systemConfigs.save.useMutation({
    onSuccess: () => {
      toast.success("LLM API 키가 안전하게 저장되었습니다.");
      setInputKeys({ gemini: "", openai: "", anthropic: "" });
      keysStatusQuery.refetch();
    },
    onError: (err) => {
      toast.error(err.message || "키 저장 실패");
    },
  });

  const testMutation = trpc.llmOps.testConnection.useMutation();

  const [inputKeys, setInputKeys] = useState<{ [provider: string]: string }>({
    gemini: "",
    openai: "",
    anthropic: "",
  });

  const [testResults, setTestResults] = useState<{ [provider: string]: TestState }>({});

  const providers = [
    { id: "gemini", name: "Google Gemini AI", configKey: "llm.gemini", placeholder: "AIzaSy..." },
    { id: "openai", name: "OpenAI (GPT-4o)", configKey: "llm.openai", placeholder: "sk-proj-..." },
    { id: "anthropic", name: "Anthropic Claude", configKey: "llm.anthropic", placeholder: "sk-ant-..." },
  ] as const;

  const handleSave = (providerId: string, configKey: string) => {
    const value = inputKeys[providerId];
    if (!value || value.trim() === "") {
      toast.error("저장할 신규 API 키를 입력하세요.");
      return;
    }
    saveMutation.mutate({
      key: configKey,
      valueJson: value.trim(),
      isSecret: 1,
    });
  };

  const handleTestConnection = async (provider: "gemini" | "openai" | "anthropic") => {
    setTestResults((prev) => ({ ...prev, [provider]: { isPending: true } }));
    try {
      const res = await testMutation.mutateAsync({ provider });
      setTestResults((prev) => ({
        ...prev,
        [provider]: { isPending: false, result: res },
      }));
      if (res.ok) {
        toast.success(`[${provider.toUpperCase()}] 연결 성공 (${res.latencyMs}ms)`);
      } else {
        toast.error(`[${provider.toUpperCase()}] 연결 실패: ${res.message}`);
      }
    } catch (err: any) {
      setTestResults((prev) => ({
        ...prev,
        [provider]: {
          isPending: false,
          result: { ok: false, latencyMs: 0, message: err.message || "요청 에러", errorCategory: "기타" },
        },
      }));
    }
  };

  const statusList = keysStatusQuery.data ?? [];

  return (
    <div style={{ background: "var(--admin-card)", padding: "24px", borderRadius: "8px", border: "1px solid var(--admin-card-border)", marginBottom: "24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "var(--admin-text-main)" }}>
              🔑 AI / LLM 서비스 API 키 Write-Only 관리
            </h3>
            <span style={{ background: "var(--admin-bg)", color: "var(--admin-accent-text)", padding: "2px 8px", borderRadius: "12px", fontSize: "11px", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <Shield size={12} /> 개발자 전용
            </span>
          </div>
          <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: "4px 0 0 0" }}>
            Gemini, OpenAI, Anthropic 키는 저장 후 브라우저에 마스킹 상태로만 표시됩니다.
          </p>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        {providers.map((p) => {
          const statusInfo = statusList.find((s) => s.provider === p.id);
          const testState = testResults[p.id];
          return (
            <div key={p.id} style={{ border: "1px solid #f3f4f6", borderRadius: "6px", padding: "16px", background: "var(--admin-bg)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <div>
                  <b style={{ fontSize: "14px", color: "var(--admin-text-main)" }}>{p.name}</b>
                  <span style={{ marginLeft: "8px", fontSize: "11px", fontFamily: "monospace", color: "var(--admin-text-main)", background: "var(--admin-card-border)", padding: "2px 6px", borderRadius: "4px" }}>
                    {statusInfo?.maskedPreview ?? "미설정"}
                  </span>
                </div>
                {statusInfo?.updatedAt && (
                  <span style={{ fontSize: "11px", color: "var(--admin-text-muted)", display: "flex", alignItems: "center", gap: "4px" }}>
                    <Clock size={11} /> {fmtKst(statusInfo.updatedAt, { year: "numeric", month: "2-digit", day: "2-digit" })} 수정됨
                  </span>
                )}
              </div>

              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <input
                  type="password"
                  name="integration-api-key"
                  autoComplete="new-password"
                  placeholder={p.placeholder}
                  value={inputKeys[p.id] || ""}
                  onChange={(e) => setInputKeys({ ...inputKeys, [p.id]: e.target.value })}
                  style={{ flex: 1, padding: "7px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "13px", fontFamily: "monospace" }}
                />
                <button
                  onClick={() => handleSave(p.id, p.configKey)}
                  disabled={saveMutation.isPending}
                  className="admin-chip-accent"
                  style={{ border: "none", padding: "7px 14px", borderRadius: "4px", fontSize: "12px", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}
                >
                  <Save size={13} /> 저장
                </button>
                <button
                  onClick={() => handleTestConnection(p.id)}
                  disabled={testState?.isPending}
                  className="admin-chip-accent"
                  style={{ border: "none", padding: "7px 14px", borderRadius: "4px", fontSize: "12px", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}
                >
                  <Activity size={13} /> {testState?.isPending ? "테스트 중..." : "연결 테스트"}
                </button>
              </div>

              {testState?.result && (
                <div style={{ marginTop: "10px", padding: "8px 12px", borderRadius: "4px", fontSize: "12px", display: "flex", alignItems: "center", gap: "8px", background: testState.result.ok ? "var(--admin-bg)" : "var(--admin-danger-soft)", border: `1px solid ${testState.result.ok ? "#bbf7d0" : "#fecaca"}`, color: testState.result.ok ? "var(--admin-success-text)" : "var(--admin-danger-text)" }}>
                  {testState.result.ok ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                  <span>
                    <b>{testState.result.message}</b>
                    {testState.result.latencyMs > 0 && ` (${testState.result.latencyMs}ms)`}
                    {testState.result.errorCategory && ` - 분류: [${testState.result.errorCategory}]`}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
