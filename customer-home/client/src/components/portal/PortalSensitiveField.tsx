import React, { useState } from "react";
import { Lock, ShieldCheck, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";

interface PortalSensitiveFieldProps {
  consultationId?: string;
  portalToken?: string;
  label?: string;
  onSaved?: (last4: string) => void;
}

export function PortalSensitiveField({
  consultationId,
  portalToken,
  label = "자동이체 납부 계좌번호",
  onSaved,
}: PortalSensitiveFieldProps) {
  const { t } = useI18n();
  const [accountNumber, setAccountNumber] = useState("");
  const [savedLast4, setSavedLast4] = useState<string | null>(null);

  const storeMutation = trpc.intake.storeSensitive.useMutation({
    onSuccess: (data) => {
      setSavedLast4(data.last4);
      setAccountNumber("");
      toast.success(t("sensitive.savedSuccess"));
      onSaved?.(data.last4);
    },
    onError: (err) => {
      toast.error(err.message || t("sensitive.savedError"));
    },
  });

  const handleSave = () => {
    const clean = accountNumber.replace(/[^0-9]/g, "");
    if (clean.length < 9) {
      toast.error(t("sensitive.invalidAccount"));
      return;
    }
    if (!portalToken) {
      toast.error("접근 토큰이 유효하지 않습니다.");
      return;
    }
    storeMutation.mutate({
      portalToken,
      plainText: clean,
    });
  };

  return (
    <div
      style={{
        padding: "16px",
        borderRadius: "12px",
        backgroundColor: "#f8fafc",
        border: "1px solid #e2e8f0",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          marginBottom: "8px",
          fontSize: "14px",
          fontWeight: 600,
          color: "#0f172a",
        }}
      >
        <Lock size={16} color="#0284c7" />
        <span>{label}</span>
        <span
          style={{
            fontSize: "11px",
            color: "#0284c7",
            backgroundColor: "#e0f2fe",
            padding: "2px 6px",
            borderRadius: "4px",
          }}
        >
          {t("sensitive.securityBadge")}
        </span>
      </div>

      {savedLast4 ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "10px 14px",
            backgroundColor: "#f0fdf4",
            border: "1px solid #bbf7d0",
            borderRadius: "8px",
            color: "#166534",
            fontSize: "13px",
          }}
        >
          <CheckCircle2 size={16} />
          <span>
            {t("sensitive.savedNotice")}: ****-****-****-{savedLast4}
          </span>
        </div>
      ) : (
        <div>
          <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
            <input
              type="password"
              inputMode="numeric"
              placeholder={t("sensitive.accountPlaceholder")}
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              style={{
                flex: 1,
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontSize: "14px",
              }}
            />
            <Button
              size="sm"
              onClick={handleSave}
              disabled={storeMutation.isPending}
              style={{ backgroundColor: "#0284c7", color: "#fff" }}
            >
              {storeMutation.isPending ? t("sensitive.saving") : t("sensitive.saveBtn")}
            </Button>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "4px",
              marginTop: "8px",
              fontSize: "11px",
              color: "#64748b",
            }}
          >
            <ShieldCheck size={13} color="#10b981" />
            <span>{t("sensitive.deletionGuarantee")}</span>
          </div>
        </div>
      )}
    </div>
  );
}
