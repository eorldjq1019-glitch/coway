import { useState, useEffect } from "react";
import { Gift, Lock, Sparkles, Save, FileText } from "lucide-react";
import { AdminDiscountSettings } from "./AdminDiscountSettings";
import { AdminIntegrationSettings } from "./AdminIntegrationSettings";
import { AdminIntakeSchemaEditor } from "./AdminIntakeSchemaEditor";
import { DEFAULT_QUIZ_RULES } from "@/lib/homeQuiz";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type SubTab = "discount" | "integration" | "quiz" | "intake";

function AdminQuizRulesSettings() {
  const configsQuery = trpc.systemConfigs.list.useQuery();
  const saveMutation = trpc.systemConfigs.save.useMutation({
    onSuccess: () => {
      toast.success("진단 추천 규칙이 안전하게 저장되었습니다.");
      configsQuery.refetch();
    },
    onError: (err) => toast.error(err.message || "저장 실패"),
  });

  const [rules, setRules] = useState(DEFAULT_QUIZ_RULES);

  useEffect(() => {
    if (!configsQuery.data) return;
    const cfg = configsQuery.data.find((c) => c.key === "quizRules")?.valueJson;
    if (Array.isArray(cfg) && cfg.length > 0) {
      setRules(cfg);
    }
  }, [configsQuery.data]);

  const handleSave = () => {
    saveMutation.mutate({
      key: "quizRules",
      valueJson: rules,
      isSecret: 0,
    });
  };

  return (
    <div className="p-4 border rounded-xl bg-card space-y-4 text-xs">
      <div className="flex items-center justify-between border-b pb-2">
        <div>
          <h3 className="font-bold text-sm text-foreground">30초 진단 추천 규칙 표 (systemConfigs.quizRules)</h3>
          <p className="text-muted-foreground">고객의 답변에 매칭되는 추천 제품과 안내 문구를 CMS에서 관리합니다.</p>
        </div>
        <Button size="sm" onClick={handleSave} className="h-8 text-xs gap-1 font-bold">
          <Save size={13} /> 규칙 표 저장
        </Button>
      </div>

      <div className="space-y-2">
        {rules.map((r, idx) => (
          <div key={r.id || idx} className="p-3 border rounded-lg bg-muted/20 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <span className="font-bold text-primary font-mono">{r.id}</span>
              <span className="text-muted-foreground ml-2">[{r.category}]</span>
              <p className="font-medium text-foreground">{r.reason}</p>
            </div>
            <div className="text-right shrink-0">
              <span className="text-muted-foreground block text-[11px]">추천 상품 ID</span>
              <span className="font-mono font-bold text-foreground">{r.productId}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminCustomerSettingsTab() {
  const [subTab, setSubTab] = useState<SubTab>("discount");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid #e5e7eb", paddingBottom: "8px" }}>
        <button
          type="button"
          onClick={() => setSubTab("discount")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            padding: "8px 14px",
            borderRadius: "6px",
            border: "none",
            background: subTab === "discount" ? "#fdf8f5" : "transparent",
            color: subTab === "discount" ? "#8a644c" : "#6b7280",
            fontWeight: subTab === "discount" ? 700 : 500,
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          <Gift size={15} /> 결합할인 & 제휴카드 (CMS)
        </button>
        <button
          type="button"
          onClick={() => setSubTab("quiz")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            padding: "8px 14px",
            borderRadius: "6px",
            border: "none",
            background: subTab === "quiz" ? "#fdf8f5" : "transparent",
            color: subTab === "quiz" ? "#8a644c" : "#6b7280",
            fontWeight: subTab === "quiz" ? 700 : 500,
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          <Sparkles size={15} /> 진단 추천 규칙 (CMS)
        </button>
        <button
          type="button"
          onClick={() => setSubTab("integration")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            padding: "8px 14px",
            borderRadius: "6px",
            border: "none",
            background: subTab === "integration" ? "#fdf8f5" : "transparent",
            color: subTab === "integration" ? "#8a644c" : "#6b7280",
            fontWeight: subTab === "integration" ? 700 : 500,
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          <Lock size={15} /> 알림톡 & SMS API 연동 (최고관리자)
        </button>
        <button
          type="button"
          onClick={() => setSubTab("intake")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            padding: "8px 14px",
            borderRadius: "6px",
            border: "none",
            background: subTab === "intake" ? "#fdf8f5" : "transparent",
            color: subTab === "intake" ? "#8a644c" : "#6b7280",
            fontWeight: subTab === "intake" ? 700 : 500,
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          <FileText size={15} /> 본사 접수 스키마 (CMS)
        </button>
      </div>

      {subTab === "discount" && <AdminDiscountSettings />}
      {subTab === "quiz" && <AdminQuizRulesSettings />}
      {subTab === "integration" && <AdminIntegrationSettings />}
      {subTab === "intake" && <AdminIntakeSchemaEditor />}
    </div>
  );
}
