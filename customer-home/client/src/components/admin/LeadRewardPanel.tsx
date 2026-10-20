import React, { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { REWARD_TEXT } from "@/lib/rewardTexts";
import { panelMode, isReasonValid } from "@/lib/rewardPanelLogic";
import { RewardRequestForm } from "./RewardRequestForm";
import { RewardApproveDialog } from "./RewardApproveDialog";

export interface LeadRewardPanelProps {
  consultationId: string;
}

export function LeadRewardPanel({ consultationId }: LeadRewardPanelProps) {
  const utils = trpc.useUtils();
  const leadQuery = trpc.reward.getForLead.useQuery({ consultationId });
  const meQuery = trpc.admin.me.useQuery();

  const [reason, setReason] = useState("");
  const [approveConfirmOpen, setApproveConfirmOpen] = useState(false);
  const [voidDialogOpen, setVoidDialogOpen] = useState<"reject" | "cancel" | null>(null);

  const invalidate = () => {
    utils.reward.getForLead.invalidate({ consultationId });
    utils.reward.listPending.invalidate();
  };

  const rejectMut = trpc.reward.reject.useMutation({
    onSuccess: () => { toast.success(REWARD_TEXT.rejectSuccess); invalidate(); setReason(""); setVoidDialogOpen(null); },
    onError: (err) => toast.error(err.message),
  });
  const cancelMut = trpc.reward.cancel.useMutation({
    onSuccess: () => { toast.success(REWARD_TEXT.cancelSuccess); invalidate(); setReason(""); setVoidDialogOpen(null); },
    onError: (err) => toast.error(err.message),
  });

  const isBusy = rejectMut.isPending || cancelMut.isPending;
  const info = leadQuery.data;
  const role = meQuery.data?.role;
  const myOpenId = meQuery.data?.openId ?? (meQuery.data as any)?.id;
  const mode = panelMode(info, role, myOpenId);

  if (mode === "hidden" || !info) return null;

  const trackKey = info.track as keyof typeof REWARD_TEXT.trackLabel | undefined;
  const trackLabel = trackKey && trackKey in REWARD_TEXT.trackLabel ? REWARD_TEXT.trackLabel[trackKey] : null;
  const statusKey = info.rewardStatus as keyof typeof REWARD_TEXT.statusLabel | undefined;
  const statusLabel = statusKey ? REWARD_TEXT.statusLabel[statusKey] : null;

  return (
    <div style={{ background: "var(--admin-card)", border: "1px solid var(--admin-card-border)", borderRadius: "8px", padding: "12px 14px", fontSize: "12px", color: "var(--admin-text-main)", display: "flex", flexDirection: "column", gap: "8px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span style={{ fontWeight: 700, fontSize: "13px" }}>{REWARD_TEXT.title}</span>
          {trackLabel && <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>({trackLabel})</span>}
        </div>
        {statusLabel && (
          <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 8px", borderRadius: "10px", background: "color-mix(in srgb, var(--admin-accent-text) 15%, var(--admin-card))", color: "var(--admin-accent-text)", border: "1px solid var(--admin-card-border)" }}>
            {statusLabel}
          </span>
        )}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", fontSize: "11px", color: "var(--admin-text-muted)" }}>
        {info.contractNoLast4 && <span>••••{info.contractNoLast4}</span>}
        {info.rewardContractDate && <span>{REWARD_TEXT.contractDate}: {info.rewardContractDate}</span>}
        {info.rewardPayableMonth && <span>{REWARD_TEXT.payableMonth}: {info.rewardPayableMonth}</span>}
      </div>

      {info.rewardVoidReason && (
        <div style={{ fontSize: "11px", color: "var(--admin-danger-text)" }}>
          {REWARD_TEXT.voidReason}: {info.rewardVoidReason}
        </div>
      )}

      {mode === "requestForm" && (
        <RewardRequestForm consultationId={consultationId} onDone={invalidate} />
      )}

      {mode === "approveActions" && (
        <div style={{ display: "flex", gap: "6px", marginTop: "4px" }}>
          <Button size="sm" onClick={() => setApproveConfirmOpen(true)} disabled={isBusy} style={{ height: "28px", fontSize: "11px", fontWeight: 700 }}>
            {REWARD_TEXT.approve}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setVoidDialogOpen("reject")} disabled={isBusy} style={{ height: "28px", fontSize: "11px", borderColor: "var(--admin-danger)", color: "var(--admin-danger-text)" }}>
            {REWARD_TEXT.reject}
          </Button>
        </div>
      )}

      {mode === "cancelAction" && (
        <div style={{ display: "flex", gap: "6px", marginTop: "4px" }}>
          <Button size="sm" variant="outline" onClick={() => setVoidDialogOpen("cancel")} disabled={isBusy} style={{ height: "28px", fontSize: "11px", borderColor: "var(--admin-danger)", color: "var(--admin-danger-text)" }}>
            {REWARD_TEXT.cancel}
          </Button>
        </div>
      )}

      {mode === "info" && !info.rewardStatus && !info.eligibleStage && (
        <div style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{REWARD_TEXT.noticeEligibleStage}</div>
      )}

      <RewardApproveDialog
        open={approveConfirmOpen}
        onOpenChange={setApproveConfirmOpen}
        item={{
          consultationId,
          rewardTrackRequested: info.rewardTrackRequested,
          rewardTrackReason: info.rewardTrackReason,
          intakeIntent: info.intakeIntent,
          quoteRevision: info.quoteRevision,
          quoteItems: info.quoteItems,
        }}
        onDone={invalidate}
      />

      <AlertDialog open={Boolean(voidDialogOpen)} onOpenChange={(o) => { if (!o) { setVoidDialogOpen(null); setReason(""); } }}>
        <AlertDialogContent style={{ maxWidth: "440px" }}>
          <AlertDialogHeader>
            <AlertDialogTitle style={{ color: "var(--admin-text-main)" }}>
              {voidDialogOpen === "reject" ? REWARD_TEXT.confirmRejectTitle : REWARD_TEXT.confirmCancelTitle}
            </AlertDialogTitle>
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
            <AlertDialogCancel onClick={() => { setVoidDialogOpen(null); setReason(""); }} disabled={isBusy}>
              {REWARD_TEXT.dialogCancel}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const r = reason.trim();
                if (voidDialogOpen === "reject") rejectMut.mutate({ consultationId, reason: r });
                else if (voidDialogOpen === "cancel") cancelMut.mutate({ consultationId, reason: r });
              }}
              disabled={isBusy || !isReasonValid(reason)}
              style={{ backgroundColor: "var(--admin-danger)", color: "var(--admin-on-accent)" }}
            >
              {REWARD_TEXT.dialogConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
