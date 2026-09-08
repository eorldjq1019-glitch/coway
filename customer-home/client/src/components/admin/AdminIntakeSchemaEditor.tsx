import React, { useState, useEffect } from "react";
import { Plus, Trash2, ArrowUp, ArrowDown, Save, ShieldCheck, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { IntakeSchema, IntakeSchemaField, IntakeFieldType } from "@shared/intakeRules";

export function AdminIntakeSchemaEditor() {
  const utils = trpc.useUtils();
  const { data: remoteSchema, isLoading } = trpc.systemConfigs.intakeSchema.useQuery();
  const [schema, setSchema] = useState<IntakeSchema | null>(null);

  useEffect(() => {
    if (remoteSchema) {
      setSchema(JSON.parse(JSON.stringify(remoteSchema)));
    }
  }, [remoteSchema]);

  const saveMutation = trpc.systemConfigs.saveIntakeSchema.useMutation({
    onSuccess: (updated) => {
      setSchema(updated);
      utils.systemConfigs.intakeSchema.invalidate();
      toast.success(`접수 스키마가 v${updated.version}으로 저장되었습니다.`);
    },
    onError: (err) => {
      toast.error(err.message || "스키마 저장 실패");
    },
  });

  if (isLoading || !schema) return <div style={{ padding: "20px", color: "var(--admin-text-muted)" }}>스키마 불러오는 중...</div>;

  const handleAddField = () => {
    const nextOrder = schema.fields.length > 0 ? Math.max(...schema.fields.map((f) => f.hqOrder)) + 1 : 1;
    const newField: IntakeSchemaField = {
      key: `custom_${Date.now().toString().slice(-4)}`,
      label: "새 입력 항목",
      type: "text",
      required: { individual: false, soleProprietor: false, corporate: false, nonProfit: false },
      hqOrder: nextOrder,
    };
    setSchema({ ...schema, fields: [...schema.fields, newField] });
  };

  const handleRemoveField = (idx: number) => {
    const updated = schema.fields.filter((_, i) => i !== idx);
    setSchema({ ...schema, fields: updated });
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= schema.fields.length) return;
    const updated = [...schema.fields];
    const temp = updated[idx];
    updated[idx] = updated[targetIdx];
    updated[targetIdx] = temp;
    // hqOrder 재부여
    updated.forEach((f, i) => { f.hqOrder = i + 1; });
    setSchema({ ...schema, fields: updated });
  };

  const handleSave = () => {
    // 카드정보 sensitive 방지 검사
    for (const f of schema.fields) {
      if (f.type === "sensitive" && (f.key.toLowerCase().includes("card") || f.label.includes("카드"))) {
        toast.error("카드정보 보관 규정에 따라 카드번호는 sensitive로 저장할 수 없습니다.");
        return;
      }
    }
    saveMutation.mutate(schema);
  };

  return (
    <div style={{ padding: "20px", backgroundColor: "var(--admin-card)", borderRadius: "14px", border: "1px solid #e2e8f0" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <div>
          <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "var(--admin-text-main)" }}>
            본사 접수 스키마 동적 편집기 (v{schema.version})
          </h3>
          <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: "4px 0 0 0" }}>
            내일 전달받는 본사 전산 목록에 맞춰 코드 수정 없이 항목/순서/필수 여부를 즉시 편집합니다.
          </p>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <Button size="sm" variant="outline" onClick={handleAddField} style={{ fontSize: "12px" }}>
            <Plus size={14} style={{ marginRight: "4px" }} /> 항목 추가
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saveMutation.isPending} style={{ backgroundColor: "var(--admin-accent-text)", color: "#fff", fontWeight: 700, fontSize: "12px" }}>
            <Save size={14} style={{ marginRight: "4px" }} /> 저장 (v{schema.version + 1})
          </Button>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "460px", overflowY: "auto" }}>
        {schema.fields.map((field, idx) => (
          <div key={field.key} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px", borderRadius: "8px", backgroundColor: "var(--admin-bg)", border: "1px solid #e2e8f0" }}>
            <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--admin-accent-text)", width: "24px" }}>#{field.hqOrder}</span>
            <input
              type="text"
              value={field.label}
              onChange={(e) => {
                const next = [...schema.fields];
                next[idx].label = e.target.value;
                setSchema({ ...schema, fields: next });
              }}
              style={{ flex: 1, padding: "4px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }}
            />
            <select
              value={field.type}
              onChange={(e) => {
                const next = [...schema.fields];
                next[idx].type = e.target.value as IntakeFieldType;
                setSchema({ ...schema, fields: next });
              }}
              style={{ padding: "4px 6px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }}
            >
              <option value="text">텍스트</option>
              <option value="date">날짜</option>
              <option value="phone">전화번호</option>
              <option value="address">주소</option>
              <option value="file">파일</option>
              <option value="sensitive">민감계좌(봉투)</option>
            </select>
            <div style={{ display: "flex", gap: "6px", fontSize: "11px", color: "var(--admin-text-muted)" }}>
              {(["individual", "corporate"] as const).map((t) => (
                <label key={t} style={{ display: "flex", alignItems: "center", gap: "2px", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={field.required[t] ?? false}
                    onChange={(e) => {
                      const next = [...schema.fields];
                      next[idx].required[t] = e.target.checked;
                      setSchema({ ...schema, fields: next });
                    }}
                  />
                  {t === "individual" ? "개인" : "법인"}
                </label>
              ))}
            </div>
            <div style={{ display: "flex", gap: "2px" }}>
              <Button size="sm" variant="ghost" onClick={() => handleMove(idx, -1)} disabled={idx === 0} style={{ padding: "4px" }}><ArrowUp size={13} /></Button>
              <Button size="sm" variant="ghost" onClick={() => handleMove(idx, 1)} disabled={idx === schema.fields.length - 1} style={{ padding: "4px" }}><ArrowDown size={13} /></Button>
              <Button size="sm" variant="ghost" onClick={() => handleRemoveField(idx)} style={{ padding: "4px", color: "var(--admin-danger)" }}><Trash2 size={13} /></Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
