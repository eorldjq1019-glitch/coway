import React, { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { REWARD_TEXT } from "@/lib/rewardTexts";
import { isReasonValid, formatKstDateTime } from "@/lib/rewardPanelLogic";
import { canPickReferralPartner } from "@/lib/adminUiPerms";
import { normalizeRole } from "@shared/roles";
import { RewardApproveDialog, RewardApproveDialogItem } from "./RewardApproveDialog";

export function RewardApprovalQueue() {
  const utils = trpc.useUtils();
  const meQuery = trpc.admin.me.useQuery();
  const pendingQuery = trpc.reward.listPending.useQuery();

  const [targetApproveItem, setTargetApproveItem] = useState<RewardApproveDialogItem | null>(null);
  const [targetRejectId, setTargetRejectId] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  const role = meQuery.data?.role;
  const myOpenId = meQuery.data?.openId ?? (meQuery.data as any)?.id;
  const isPresident = normalizeRole(role) === "president" || normalizeRole(role) === "super_admin";

  const invalidate = () => {
    utils.reward.listPending.invalidate();
    utils.reward.getForLead.invalidate();
  };

  const rejectMut = trpc.reward.reject.useMutation({
    onSuccess: () => { toast.success(REWARD_TEXT.rejectSuccess); invalidate(); setTargetRejectId(null); setReason(""); },
    onError: (err) => toast.error(err.message),
  });

  const isBusy = rejectMut.isPending;

  if (!canPickReferralPartner(role)) return null;

  const items = pendingQuery.data ?? [];

  return (
    <div style={{ background: "var(--admin-card)", border: "1px solid var(--admin-card-border)", borderRadius: "8px", padding: "16px", color: "var(--admin-text-main)", fontSize: "12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
        <h3 style={{ fontSize: "13px", fontWeight: 700, margin: 0 }}>
          {REWARD_TEXT.pendingApprovalTitle} ({items.length})
        </h3>
      </div>

      {items.length === 0 ? (
        <div style={{ color: "var(--admin-text-muted)", fontSize: "12px", padding: "12px 0" }}>
          {REWARD_TEXT.emptyPending}
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--admin-card-border)", color: "var(--admin-text-muted)", fontSize: "11px" }}>
                <th style={{ padding: "8px 10px", textAlign: "left" }}>{REWARD_TEXT.customerName}</th>
                <th style={{ padding: "8px 10px", textAlign: "left" }}>{REWARD_TEXT.track}</th>
                <th style={{ padding: "8px 10px", textAlign: "left" }}>{REWARD_TEXT.requestedTrack}</th>
                <th style={{ padding: "8px 10px", textAlign: "left" }}>{REWARD_TEXT.partnerCode}</th>
                <th style={{ padding: "8px 10px", textAlign: "left" }}>{REWARD_TEXT.contractNo}</th>
                <th style={{ padding: "8px 10px", textAlign: "left" }}>{REWARD_TEXT.contractDate}</th>
                <th style={{ padding: "8px 10px", textAlign: "left" }}>{REWARD_TEXT.requestedAt}</th>
                <th style={{ padding: "8px 10px", textAlign: "right" }}>{REWARD_TEXT.actions}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => {
                const isSelf = Boolean(myOpenId && it.rewardRequestedBy && myOpenId === it.rewardRequestedBy);
                const canApprove = !isSelf || isPresident;
                const trackKey = it.rewardTrack as keyof typeof REWARD_TEXT.trackLabel | undefined;
                const track = trackKey && trackKey in REWARD_TEXT.trackLabel ? REWARD_TEXT.trackLabel[trackKey] : "-";
                const isContractReq = it.rewardTrackRequested === "contract";
                return (
                  <tr key={it.consultationId} style={{ borderBottom: "1px solid var(--admin-card-border)" }}>
                    <td style={{ padding: "8px 10px", fontWeight: 600 }}>{it.customerName}</td>
                    <td style={{ padding: "8px 10px" }}>{track}</td>
                    <td style={{ padding: "8px 10px" }}>
                      {isContractReq ? (
                        <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 6px", borderRadius: "8px", background: "color-mix(in srgb, var(--admin-accent-text) 15%, var(--admin-card))", color: "var(--admin-accent-text)", border: "1px solid var(--admin-card-border)" }}>
                          {REWARD_TEXT.requestedTrackBadge}
                        </span>
                      ) : (
                        <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{REWARD_TEXT.trackLabel.referral}</span>
                      )}
                    </td>
                    <td style={{ padding: "8px 10px", fontFamily: "monospace" }}>{it.referralCode ?? "-"}</td>
                    <td style={{ padding: "8px 10px" }}>{it.contractNoLast4 ? `••••${it.contractNoLast4}` : "-"}</td>
                    <td style={{ padding: "8px 10px" }}>{it.rewardContractDate ?? "-"}</td>
                    <td style={{ padding: "8px 10px", fontSize: "11px", color: "var(--admin-text-muted)" }}>{formatKstDateTime(it.rewardRequestedAt)}</td>
                    <td style={{ padding: "8px 10px", textAlign: "right" }}>
                      <div style={{ display: "inline-flex", gap: "6px" }}>
                        <Button size="sm" onClick={() => setTargetApproveItem(it)} disabled={!canApprove} style={{ height: "26px", fontSize: "11px", fontWeight: 700 }}>
                          {REWARD_TEXT.approve}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => { setTargetRejectId(it.consultationId); setReason(""); }} disabled={isBusy} style={{ height: "26px", fontSize: "11px", borderColor: "var(--admin-danger)", color: "var(--admin-danger-text)" }}>
                          {REWARD_TEXT.reject}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <RewardApproveDialog
        open={Boolean(targetApproveItem)}
        onOpenChange={(open) => { if (!open) setTargetApproveItem(null); }}
        item={targetApproveItem}
        onDone={() => { invalidate(); setTargetApproveItem(null); }}
      />

      <AlertDialog open={Boolean(targetRejectId)} onOpenChange={(open) => { if (!open) { setTargetRejectId(null); setReason(""); } }}>
        <AlertDialogContent style={{ maxWidth: "440px" }}>
          <AlertDialogHeader>
            <AlertDialogTitle style={{ color: "var(--admin-text-main)" }}>{REWARD_TEXT.confirmRejectTitle}</AlertDialogTitle>
            <AlertDialogDescription style={{ color: "var(--admin-text-muted)" }}>{REWARD_TEXT.confirmVoidDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <div style={{ marginTop: "10px", marginBottom: "10px" }}>
            <input
              type="text"
              placeholder={REWARD_TEXT.reason}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              style={{ width: "100%", padding: "6px 8px", borderRadius: "6px", border: "1px solid var(--admin-card-border)", background: "var(--admin-bg)", color: "var(--admin-text-main)", fontSize: "12px" }}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setTargetRejectId(null); setReason(""); }} disabled={isBusy}>
              {REWARD_TEXT.dialogCancel}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!targetRejectId) return;
                rejectMut.mutate({ consultationId: targetRejectId, reason: reason.trim() });
              }}
              disabled={isBusy || !isReasonValid(reason)}
              style={{ backgroundColor: "var(--admin-danger)", color: "var(--admin-on-accent, #ffffff)" }}
            >
              {REWARD_TEXT.dialogConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
