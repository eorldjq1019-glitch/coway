import React, { useRef, useState } from "react";
import { Save, Activity, CheckCircle2, XCircle, Shield, Clock, Trash2, Plus, X } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { fmtKst } from "@/lib/adminDate";
import { toast } from "sonner";

interface TestState {
  isPending: boolean;
  result?: { ok: boolean; latencyMs: number; message: string; errorCategory?: string };
}

export function AdminApiKeyPanel() {
  const keysStatusQuery = trpc.llmOps.getApiKeysStatus.useQuery();
  type StatusItem = NonNullable<typeof keysStatusQuery.data>[number];
  type ProviderId = StatusItem["provider"];
  type DraftRow = { rowId: number; provider: ProviderId | ""; key: string; error: string };

  const [drafts, setDrafts] = useState<DraftRow[]>([]);
  const [testResults, setTestResults] = useState<Record<string, TestState>>({});
  const nextRowId = useRef(1);
  const savingRowId = useRef<number | null>(null);
  const savingName = useRef("");

  const saveMutation = trpc.systemConfigs.save.useMutation({
    onSuccess: () => {
      toast.success(`${savingName.current} 키를 저장했습니다.`);
      if (savingRowId.current !== null) {
        const doneId = savingRowId.current;
        setDrafts((prev) => prev.filter((d) => d.rowId !== doneId));
        savingRowId.current = null;
      }
      keysStatusQuery.refetch();
    },
    onError: (err) => toast.error(err.message || "키 저장 실패"),
  });

  const deleteMutation = trpc.llmOps.deleteApiKey.useMutation({
    onSuccess: (_res, vars) => {
      const name = statusList.find((s) => s.provider === vars.provider)?.name ?? vars.provider;
      toast.success(`${name} 키를 지웠습니다.`);
      setTestResults((prev) => {
        const next = { ...prev };
        delete next[vars.provider];
        return next;
      });
      keysStatusQuery.refetch();
    },
    onError: (err) => toast.error(err.message || "키 삭제 실패"),
  });

  const testMutation = trpc.llmOps.testConnection.useMutation();
  const statusList = keysStatusQuery.data ?? [];
  const saved = statusList.filter((s) => s.hasValue);
  const visibleDrafts: DraftRow[] =
    drafts.length > 0 ? drafts : keysStatusQuery.isSuccess && saved.length === 0 ? [{ rowId: 0, provider: "", key: "", error: "" }] : [];

  const updateDraft = (rowId: number, patch: Partial<DraftRow>) => {
    setDrafts((prev) => {
      const exists = prev.some((d) => d.rowId === rowId);
      const base: DraftRow[] = exists ? prev : [{ rowId: 0, provider: "", key: "", error: "" }, ...prev];
      return base.map((d) => (d.rowId === rowId ? { ...d, ...patch, error: patch.error ?? "" } : d));
    });
  };

  const handleSave = (row: DraftRow) => {
    if (!row.provider) return updateDraft(row.rowId, { error: "회사를 먼저 고르세요" });
    if (!row.key.trim()) return updateDraft(row.rowId, { error: "키를 붙여넣으세요" });
    savingRowId.current = row.rowId;
    savingName.current = statusList.find((s) => s.provider === row.provider)?.name ?? row.provider;
    saveMutation.mutate({ key: `llm.${row.provider}`, valueJson: row.key.trim(), isSecret: 1 });
  };

  const handleDelete = (item: StatusItem) => {
    if (!window.confirm(`${item.name} 키를 지울까요? 되돌릴 수 없습니다.`)) return;
    deleteMutation.mutate({ provider: item.provider });
  };

  const handleTestConnection = async (provider: ProviderId) => {
    setTestResults((prev) => ({ ...prev, [provider]: { isPending: true } }));
    try {
      const res = await testMutation.mutateAsync({ provider });
      setTestResults((prev) => ({ ...prev, [provider]: { isPending: false, result: res } }));
      if (res.ok) toast.success(`[${provider.toUpperCase()}] 연결 성공 (${res.latencyMs}ms)`);
      else toast.error(`[${provider.toUpperCase()}] 연결 실패: ${res.message}`);
    } catch (err: any) {
      setTestResults((prev) => ({ ...prev, [provider]: { isPending: false, result: { ok: false, latencyMs: 0, message: err.message || "요청 에러", errorCategory: "기타" } } }));
    }
  };

  const handleAddRow = () => {
    if (saved.length + visibleDrafts.length >= 9) return toast.info("모든 회사 키가 이미 있습니다.");
    const id = nextRowId.current++;
    setDrafts([...visibleDrafts, { rowId: id, provider: "", key: "", error: "" }]);
  };

  return (
    <div style={{ background: "var(--admin-card)", padding: "24px", borderRadius: "8px", border: "1px solid var(--admin-card-border)", marginBottom: "24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "var(--admin-text-main)" }}>AI 서비스 키</h3>
            <span style={{ background: "var(--admin-bg)", color: "var(--admin-accent-text)", padding: "2px 8px", borderRadius: "12px", fontSize: "11px", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <Shield size={12} /> 개발자 전용
            </span>
          </div>
          <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: "4px 0 0 0" }}>
            저장한 키는 가려진 상태로만 보입니다. 상품 번역은 Gemini 키를 씁니다.
          </p>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {saved.map((item) => {
          const testState = testResults[item.provider];
          return (
            <div key={item.provider} style={{ border: "1px solid #f3f4f6", borderRadius: "6px", padding: "14px 16px", background: "var(--admin-bg)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <b style={{ fontSize: "14px", color: "var(--admin-text-main)" }}>{item.name}</b>
                  <span style={{ fontSize: "11px", fontFamily: "monospace", color: "var(--admin-text-main)", background: "var(--admin-card-border)", padding: "2px 6px", borderRadius: "4px" }}>{item.maskedPreview}</span>
                  {item.updatedAt && (
                    <span style={{ fontSize: "11px", color: "var(--admin-text-muted)", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                      <Clock size={11} /> {fmtKst(item.updatedAt, { year: "numeric", month: "2-digit", day: "2-digit" })} 수정됨
                    </span>
                  )}
                </div>
                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                  <button type="button" onClick={() => handleTestConnection(item.provider)} disabled={testState?.isPending} className="admin-chip-accent" style={{ border: "none", padding: "6px 12px", borderRadius: "4px", fontSize: "12px", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}>
                    <Activity size={13} /> {testState?.isPending ? "확인 중..." : "연결 확인"}
                  </button>
                  <button type="button" onClick={() => handleDelete(item)} disabled={deleteMutation.isPending} style={{ border: "1px solid #fecaca", background: "transparent", color: "var(--admin-danger, #dc2626)", padding: "6px 10px", borderRadius: "4px", fontSize: "12px", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}>
                    <Trash2 size={13} /> 삭제
                  </button>
                </div>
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

        {visibleDrafts.map((row) => {
          const pickedElsewhere = new Set(visibleDrafts.filter((d) => d.rowId !== row.rowId && d.provider).map((d) => d.provider));
          const options = statusList.filter((s) => !s.hasValue && !pickedElsewhere.has(s.provider));
          const selectedMeta = statusList.find((s) => s.provider === row.provider);
          const inDrafts = drafts.some((d) => d.rowId === row.rowId);
          return (
            <div key={row.rowId} style={{ border: "1px solid #f3f4f6", borderRadius: "6px", padding: "14px 16px", background: "var(--admin-bg)" }}>
              <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                <select value={row.provider} onChange={(e) => updateDraft(row.rowId, { provider: e.target.value as ProviderId | "" })} style={{ padding: "7px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "13px", background: "var(--admin-card)", color: "var(--admin-text-main)" }}>
                  <option value="">회사 선택</option>
                  {options.map((o) => <option key={o.provider} value={o.provider}>{o.name}</option>)}
                </select>
                <input
                  type="password"
                  name="integration-api-key"
                  autoComplete="new-password"
                  placeholder={selectedMeta?.placeholder ?? "키 붙여넣기"}
                  value={row.key}
                  onChange={(e) => updateDraft(row.rowId, { key: e.target.value })}
                  style={{ flex: 1, minWidth: "160px", padding: "7px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "13px", fontFamily: "monospace" }}
                />
                <button type="button" onClick={() => handleSave(row)} disabled={saveMutation.isPending} className="admin-chip-accent" style={{ border: "none", padding: "7px 14px", borderRadius: "4px", fontSize: "12px", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}>
                  <Save size={13} /> 저장
                </button>
                {inDrafts && (
                  <button type="button" aria-label="이 줄 지우기" onClick={() => setDrafts((prev) => prev.filter((d) => d.rowId !== row.rowId))} style={{ border: "1px solid #d1d5db", background: "transparent", padding: "7px", borderRadius: "4px", cursor: "pointer", display: "flex", alignItems: "center", color: "var(--admin-text-muted)" }}>
                    <X size={14} />
                  </button>
                )}
              </div>
              {row.error && <div style={{ color: "var(--admin-danger, #dc2626)", fontSize: "12px", marginTop: "6px" }}>{row.error}</div>}
            </div>
          );
        })}

        <div>
          <button type="button" onClick={handleAddRow} className="admin-chip-accent" style={{ border: "none", padding: "7px 14px", borderRadius: "4px", fontSize: "12px", fontWeight: 600, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "4px" }}>
            <Plus size={14} /> 추가
          </button>
        </div>
      </div>
    </div>
  );
}
