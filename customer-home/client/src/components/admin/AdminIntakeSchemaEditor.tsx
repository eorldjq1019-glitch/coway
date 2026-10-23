import React, { useState, useEffect } from "react";
import { Plus, Trash2, ArrowUp, ArrowDown, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { IntakeSchema, IntakeSchemaField, IntakeFieldType } from "@shared/intakeRules";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { validateIntakeSchemaDraft } from "@/lib/intakeSchemaDraft";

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
      toast.success(ADMIN_STATE_TEXT.schemaSaveSuccess);
    },
    onError: (err) => {
      toast.error(err.message || ADMIN_STATE_TEXT.schemaSaveFail);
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
    updated.forEach((f, i) => { f.hqOrder = i + 1; });
    setSchema({ ...schema, fields: updated });
  };

  const handleSave = () => {
    for (const f of schema.fields) {
      if (f.type === "sensitive" && (f.key.toLowerCase().includes("card") || f.label.includes("카드"))) {
        toast.error("카드정보 보관 규정에 따라 카드번호는 sensitive로 저장할 수 없습니다.");
        return;
      }
    }
    const valRes = validateIntakeSchemaDraft(schema.fields);
    if (!valRes.ok) {
      toast.error(valRes.error || ADMIN_STATE_TEXT.selectOptionsEmptyError);
      return;
    }
    saveMutation.mutate(schema);
  };

  const contractorTypes = [
    { key: "individual", label: ADMIN_STATE_TEXT.contractorIndividual },
    { key: "soleProprietor", label: ADMIN_STATE_TEXT.contractorSoleProprietor },
    { key: "corporate", label: ADMIN_STATE_TEXT.contractorCorporate },
    { key: "nonProfit", label: ADMIN_STATE_TEXT.contractorNonProfit },
  ] as const;

  const fieldTypes = [
    { key: "text", label: ADMIN_STATE_TEXT.typeText },
    { key: "date", label: ADMIN_STATE_TEXT.typeDate },
    { key: "select", label: ADMIN_STATE_TEXT.typeSelect },
    { key: "phone", label: ADMIN_STATE_TEXT.typePhone },
    { key: "address", label: ADMIN_STATE_TEXT.typeAddress },
    { key: "file", label: ADMIN_STATE_TEXT.typeFile },
    { key: "checkbox", label: ADMIN_STATE_TEXT.typeCheckbox },
    { key: "sensitive", label: ADMIN_STATE_TEXT.typeSensitive },
  ] as const;

  const isValidDraft = validateIntakeSchemaDraft(schema.fields).ok;

  return (
    <div style={{ padding: "20px", backgroundColor: "var(--admin-card)", borderRadius: "14px", border: "1px solid #e2e8f0" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <div>
          <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "var(--admin-text-main)" }}>
            본사 접수 스키마 동적 편집기 (현재 버전 v{schema.version})
          </h3>
          <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: "4px 0 0 0" }}>
            내일 전달받는 본사 전산 목록에 맞춰 코드 수정 없이 항목/순서/필수 여부를 즉시 편집합니다.
          </p>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <Button size="sm" variant="outline" onClick={handleAddField} style={{ fontSize: "12px" }}>
            <Plus size={14} style={{ marginRight: "4px" }} /> 항목 추가
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saveMutation.isPending || !isValidDraft} style={{ fontWeight: 700, fontSize: "12px" }}>
            <Save size={14} style={{ marginRight: "4px" }} /> 저장
          </Button>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "460px", overflowY: "auto" }}>
        {schema.fields.map((field, idx) => (
          <div key={field.key} style={{ display: "flex", flexDirection: "column", gap: "6px", padding: "10px", borderRadius: "8px", backgroundColor: "var(--admin-bg)", border: "1px solid #e2e8f0" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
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
                {fieldTypes.map((ft) => (
                  <option key={ft.key} value={ft.key}>{ft.label}</option>
                ))}
              </select>
              <div style={{ display: "flex", gap: "6px", fontSize: "11px", color: "var(--admin-text-muted)" }}>
                {contractorTypes.map((t) => (
                  <label key={t.key} style={{ display: "flex", alignItems: "center", gap: "2px", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={field.required[t.key] ?? false}
                      onChange={(e) => {
                        const next = [...schema.fields];
                        next[idx].required = { ...next[idx].required, [t.key]: e.target.checked };
                        setSchema({ ...schema, fields: next });
                      }}
                    />
                    {t.label}
                  </label>
                ))}
              </div>
              <div style={{ display: "flex", gap: "2px" }}>
                <Button size="sm" variant="ghost" onClick={() => handleMove(idx, -1)} disabled={idx === 0} style={{ padding: "4px" }}><ArrowUp size={13} /></Button>
                <Button size="sm" variant="ghost" onClick={() => handleMove(idx, 1)} disabled={idx === schema.fields.length - 1} style={{ padding: "4px" }}><ArrowDown size={13} /></Button>
                <Button size="sm" variant="ghost" onClick={() => handleRemoveField(idx)} style={{ padding: "4px", color: "var(--admin-danger-text)" }}><Trash2 size={13} /></Button>
              </div>
            </div>
            {field.type === "select" && (
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginLeft: "34px" }}>
                <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{ADMIN_STATE_TEXT.optionsLabel}:</span>
                <input
                  type="text"
                  placeholder={ADMIN_STATE_TEXT.optionsLabel}
                  value={(field.options || []).join(", ")}
                  onChange={(e) => {
                    const next = [...schema.fields];
                    next[idx].options = e.target.value.split(",").map((s) => s.trim());
                    setSchema({ ...schema, fields: next });
                  }}
                  style={{ flex: 1, padding: "2px 6px", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "11px" }}
                />
              </div>
            )}
          </div>
        ))}
      </div>
      {schema.fields.length > 5 && (
        <div style={{ marginTop: "6px", textAlign: "center", fontSize: "11px", color: "var(--admin-text-muted)" }}>
          아래로 더 있습니다 ↓
        </div>
      )}
    </div>
  );
}
