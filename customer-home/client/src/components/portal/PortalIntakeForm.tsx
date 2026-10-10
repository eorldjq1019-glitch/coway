import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Send, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { PortalSensitiveField } from "./PortalSensitiveField";
import { ContractorType } from "@shared/intakeRules";

interface PortalIntakeFormProps {
  consultationId?: string;
  portalToken: string;
}

export function PortalIntakeForm({ consultationId, portalToken }: PortalIntakeFormProps) {
  const { t } = useI18n();
  const utils = trpc.useUtils();

  const { data: schema } = trpc.systemConfigs.portalIntakeSchema.useQuery();
  const { data: packet, isLoading } = trpc.intake.getPacket.useQuery({ portalToken });

  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [contractorType, setContractorType] = useState<ContractorType>("individual");

  const updateMutation = trpc.intake.updatePacket.useMutation({
    onSuccess: (updated) => {
      utils.intake.getPacket.invalidate({ portalToken });
      if (updated.isReady) {
        toast.success(t("intake.allCompletedSuccess"));
      } else {
        toast.success(t("intake.partiallySavedSuccess"));
      }
    },
    onError: (err) => {
      toast.error(err.message || t("intake.updateError"));
    },
  });

  if (isLoading || !packet || !schema) {
    return null;
  }

  const missingFields = schema.fields.filter((f) => packet.missingKeys?.includes(f.key));

  if (packet.isReady) {
    return (
      <div
        style={{
          padding: "16px",
          borderRadius: "12px",
          backgroundColor: "#f0fdf4",
          border: "1px solid #bbf7d0",
          color: "#166534",
          display: "flex",
          alignItems: "center",
          gap: "10px",
          fontSize: "14px",
        }}
      >
        <CheckCircle2 size={20} color="#16a34a" />
        <div>
          <div style={{ fontWeight: 600 }}>{t("intake.readyTitle")}</div>
          <div style={{ fontSize: "12px", color: "#15803d", marginTop: "2px" }}>
            {t("intake.readyNotice")}
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate({
      portalToken,
      values: formValues,
      contractorType,
    });
  };

  return (
    <div
      style={{
        padding: "20px",
        borderRadius: "14px",
        backgroundColor: "#fff",
        border: "1px solid #fed7aa",
        boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#c2410c" }}>
        <AlertCircle size={18} />
        <h3 style={{ fontSize: "15px", fontWeight: 700, margin: 0 }}>
          {t("intake.missingAlertTitle")} ({missingFields.length}건)
        </h3>
      </div>
      <p style={{ fontSize: "13px", color: "#64748b", marginTop: "6px", marginBottom: "16px" }}>
        {t("intake.missingAlertSubtitle")}
      </p>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        {missingFields.map((field) => {
          if (field.type === "sensitive") {
            return (
              <PortalSensitiveField
                key={field.key}
                consultationId={consultationId}
                portalToken={portalToken}
                label={field.label}
                onSaved={() => utils.intake.getPacket.invalidate({ portalToken })}
              />
            );
          }

          return (
            <div key={field.key}>
              <label
                htmlFor={`intake-field-${field.key}`}
                style={{
                  display: "block",
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "#334155",
                  marginBottom: "4px",
                }}
              >
                {field.label} <span style={{ color: "#ef4444" }}>*</span>
              </label>
              {field.help && (
                <div style={{ fontSize: "11px", color: "#94a3b8", marginBottom: "4px" }}>
                  {field.help}
                </div>
              )}
              <input
                id={`intake-field-${field.key}`}
                type={field.type === "date" ? "date" : "text"}
                placeholder={`${field.label} 입력`}
                value={formValues[field.key] ?? packet.values[field.key] ?? ""}
                onChange={(e) =>
                  setFormValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                }
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "14px",
                  boxSizing: "border-box",
                }}
              />
            </div>
          );
        })}

        <Button
          type="submit"
          disabled={updateMutation.isPending}
          style={{
            marginTop: "6px",
            backgroundColor: "#ea580c",
            color: "#fff",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
          }}
        >
          <Send size={15} />
          <span>{updateMutation.isPending ? t("intake.saving") : t("intake.submitMissing")}</span>
        </Button>
      </form>
    </div>
  );
}
