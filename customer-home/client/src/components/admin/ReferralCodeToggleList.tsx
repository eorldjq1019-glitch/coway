import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import {
  PARTNER_WITHDRAW_TEXTS,
  formatWithdrawDate,
} from "@/lib/partnerWithdrawTexts";
import { PartnerWithdrawDialog } from "./PartnerWithdrawDialog";

export function ReferralCodeToggleList() {
  const utils = trpc.useUtils();
  const meQuery = trpc.admin.me.useQuery();
  const role = meQuery.data?.role;
  const isSuperAdmin = role === "super_admin";
  const isPresidentPlus = role === "president" || role === "super_admin";
  const codesQuery = trpc.partnerAdmin.referralCodes.useQuery();
  const codes = codesQuery.data ?? [];

  const [withdrawTarget, setWithdrawTarget] = useState<string | null>(null);

  const toggleMut = trpc.partnerAdmin.setReferralCodeEnabled.useMutation({
    onSuccess: () => {
      utils.partnerAdmin.referralCodes.invalidate();
      toast.success(ADMIN_STATE_TEXT.referralToggleDone);
    },
    onError: (err) => {
      toast.error(err?.message || ADMIN_STATE_TEXT.referralToggleFail);
    },
  });

  if (codesQuery.isLoading) {
    return (
      <div style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>
        {PARTNER_WITHDRAW_TEXTS.loadingText}
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        border: "1px solid var(--admin-card-border)",
        borderRadius: "8px",
        padding: "12px",
        background: "var(--admin-bg)",
      }}
    >
      <h4
        style={{
          fontSize: "13px",
          fontWeight: 700,
          margin: 0,
          color: "var(--admin-text-main)",
        }}
      >
        {PARTNER_WITHDRAW_TEXTS.listTitle}
      </h4>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
          gap: "8px",
        }}
      >
        {codes.map((c: any) => {
          const isEnabled = c.enabled !== false;
          const isWithdrawn = Boolean(c.withdrawnAt);
          return (
            <div
              key={c.id || c.code}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "6px 10px",
                background: "var(--admin-card)",
                borderRadius: "6px",
                border: "1px solid var(--admin-card-border)",
                gap: "8px",
              }}
            >
              <div style={{ fontSize: "12px", minWidth: 0 }}>
                <strong style={{ color: "var(--admin-text-main)" }}>
                  {c.code}
                </strong>{" "}
                <span style={{ color: "var(--admin-text-muted)" }}>
                  ({c.partnerName || c.ownerName || c.label})
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                {isPresidentPlus &&
                  (isWithdrawn ? (
                    <span
                      data-testid="partner-withdraw-badge"
                      style={{
                        fontSize: "11px",
                        fontWeight: 600,
                        padding: "2px 6px",
                        borderRadius: "4px",
                        background: "var(--admin-danger-soft)",
                        color: "var(--admin-danger-text)",
                        border: "1px solid var(--admin-card-border)",
                      }}
                    >
                      {PARTNER_WITHDRAW_TEXTS.formatBadge(
                        formatWithdrawDate(c.withdrawnAt)
                      )}
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-testid="partner-withdraw-btn"
                      onClick={() => setWithdrawTarget(c.code)}
                      style={{
                        fontSize: "11px",
                        fontWeight: 600,
                        padding: "2px 8px",
                        borderRadius: "4px",
                        border: "1px solid var(--admin-card-border)",
                        background: "var(--admin-card)",
                        color: "var(--admin-danger-text)",
                        cursor: "pointer",
                      }}
                    >
                      {PARTNER_WITHDRAW_TEXTS.withdrawButton}
                    </button>
                  ))}
                {isSuperAdmin ? (
                  <Switch
                    checked={isEnabled}
                    disabled={toggleMut.isPending || isWithdrawn}
                    onCheckedChange={(checked) =>
                      toggleMut.mutate({ id: c.id || c.code, enabled: checked })
                    }
                  />
                ) : (
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 600,
                      color: isEnabled
                        ? "var(--admin-success-text)"
                        : "var(--admin-text-muted)",
                    }}
                  >
                    {isEnabled
                      ? ADMIN_STATE_TEXT.referralOn
                      : ADMIN_STATE_TEXT.referralOff}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {withdrawTarget && (
        <PartnerWithdrawDialog
          open={Boolean(withdrawTarget)}
          code={withdrawTarget}
          onOpenChange={(open) => {
            if (!open) setWithdrawTarget(null);
          }}
          onSuccess={() => {
            utils.partnerAdmin.referralCodes.invalidate();
          }}
        />
      )}
    </div>
  );
}
