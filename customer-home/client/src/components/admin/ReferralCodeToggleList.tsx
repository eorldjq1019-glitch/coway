import React from "react";
import { trpc } from "@/lib/trpc";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";

export function ReferralCodeToggleList() {
  const utils = trpc.useUtils();
  const meQuery = trpc.admin.me.useQuery();
  const isSuperAdmin = meQuery.data?.role === "super_admin";
  const codesQuery = trpc.partnerAdmin.referralCodes.useQuery();
  const codes = codesQuery.data ?? [];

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
    return <div style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>추천코드 불러오는 중...</div>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px", border: "1px solid var(--admin-card-border)", borderRadius: "8px", padding: "12px", background: "var(--admin-bg)" }}>
      <h4 style={{ fontSize: "13px", fontWeight: 700, margin: 0, color: "var(--admin-text-main)" }}>추천코드 상태 관리</h4>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "8px" }}>
        {codes.map((c: any) => {
          const isEnabled = c.enabled !== false;
          return (
            <div key={c.id || c.code} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 10px", background: "var(--admin-card)", borderRadius: "6px", border: "1px solid var(--admin-card-border)" }}>
              <div style={{ fontSize: "12px" }}>
                <strong style={{ color: "var(--admin-text-main)" }}>{c.code}</strong> <span style={{ color: "var(--admin-text-muted)" }}>({c.partnerName})</span>
              </div>
              {isSuperAdmin ? (
                <Switch
                  checked={isEnabled}
                  disabled={toggleMut.isPending}
                  onCheckedChange={(checked) => toggleMut.mutate({ id: c.id, enabled: checked })}
                />
              ) : (
                <span style={{ fontSize: "11px", fontWeight: 600, color: isEnabled ? "var(--admin-success-text)" : "var(--admin-text-muted)" }}>
                  {isEnabled ? ADMIN_STATE_TEXT.referralOn : ADMIN_STATE_TEXT.referralOff}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
