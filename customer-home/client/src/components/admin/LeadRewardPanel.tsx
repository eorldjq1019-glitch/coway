import React, { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "./ConfirmActionDialog";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { REWARD_TEXT } from "@/lib/rewardTexts";
import { panelMode, isContractNoInputValid, isReasonValid } from "@/lib/rewardPanelLogic";
import { ymdKst } from "@shared/kst";

export interface LeadRewardPanelProps {
  consultationId: string;
}

export function LeadRewardPanel({ consultationId }: LeadRewardPanelProps) {
  const utils = trpc.useUtils();
  const leadQuery = trpc.reward.getForLead.useQuery({ consultationId });
  const meQuery = trpc.admin.me.useQuery();

  const [contractNo, setContractNo] = useState("");
  const [contractDate, setContractDate] = useState(() => ymdKst());
  const [reason, setReason] = useState("");
  const [requestConfirmOpen, setRequestConfirmOpen] = useState(false);
  const [approveConfirmOpen, setApproveConfirmOpen] = useState(false);
  const [voidDialogOpen, setVoidDialogOpen] = useState<"reject" | "cancel" | null>(null);

  const invalidate = () => {
    utils.reward.getForLead.invalidate({ consultationId });
    utils.reward.listPending.invalidate();
  };

  const requestMut = trpc.reward.request.useMutation({
    onSuccess: () => { toast.success(REWARD_TEXT.requestSuccess); invalidate(); setContractNo(""); },
    onError: (err) => toast.error(err.message),
  });
  const approveMut = trpc.reward.approve.useMutation({
    onSuccess: () => { toast.success(REWARD_TEXT.approveSuccess); invalidate(); },
    onError: (err) => toast.error(err.message),
  });
  const rejectMut = trpc.reward.reject.useMutation({
    onSuccess: () => { toast.success(REWARD_TEXT.rejectSuccess); invalidate(); setReason(""); setVoidDialogOpen(null); },
    onError: (err) => toast.error(err.message),
  });
  const cancelMut = trpc.reward.cancel.useMutation({
    onSuccess: () => { toast.success(REWARD_TEXT.cancelSuccess); invalidate(); setReason(""); setVoidDialogOpen(null); },
    onError: (err) => toast.error(err.message),
  });

  const isBusy = requestMut.isPending || approveMut.isPending || rejectMut.isPending || cancelMut.isPending;
  const info = leadQuery.data;
  const role = meQuery.data?.role;
  const myOpenId = meQuery.data?.openId ?? (meQuery.data as any)?.id;
  const mode = panelMode(info, role, myOpenId);

  if (mode === "hidden" || !info) return null;

  const trackLabel = info.track ? REWARD_TEXT.trackLabel[info.track] : null;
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
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "4px" }}>
          <div style={{ display: "flex", gap: "6px" }}>
            <input
              type="text"
              maxLength={60}
              placeholder={REWARD_TEXT.contractNo}
              value={contractNo}
              onChange={(e) => setContractNo(e.target.value)}
              disabled={isBusy}
              style={{ flex: 1, padding: "5px 8px", borderRadius: "6px", border: "1px solid var(--admin-card-border)", background: "var(--admin-bg)", color: "var(--admin-text-main)", fontSize: "12px" }}
            />
            <input
              type="date"
              max={ymdKst()}
              value={contractDate}
              onChange={(e) => setContractDate(e.target.value)}
              disabled={isBusy}
              style={{ padding: "5px 8px", borderRadius: "6px", border: "1px solid var(--admin-card-border)", background: "var(--admin-bg)", color: "var(--admin-text-main)", fontSize: "12px" }}
            />
            <Button size="sm" onClick={() => setRequestConfirmOpen(true)} disabled={isBusy || !isContractNoInputValid(contractNo)} style={{ height: "30px", fontSize: "11px", fontWeight: 700 }}>
              {REWARD_TEXT.request}
            </Button>
          </div>
          {contractNo.length > 0 && !isContractNoInputValid(contractNo) && (
            <span style={{ fontSize: "11px", color: "var(--admin-danger-text)" }}>{REWARD_TEXT.noticeContractNoRule}</span>
          )}
        </div>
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

      <ConfirmActionDialog
        open={requestConfirmOpen} onOpenChange={setRequestConfirmOpen}
        title={REWARD_TEXT.confirmRequestTitle} description={REWARD_TEXT.confirmRequestDesc}
        confirmLabel={REWARD_TEXT.request} cancelLabel={REWARD_TEXT.dialogCancel} pending={isBusy}
        onConfirm={() => { setRequestConfirmOpen(false); requestMut.mutate({ consultationId, contractNo, contractDate }); }}
      />

      <ConfirmActionDialog
        open={approveConfirmOpen} onOpenChange={setApproveConfirmOpen}
        title={REWARD_TEXT.confirmApproveTitle} description={REWARD_TEXT.confirmApproveDesc}
        confirmLabel={REWARD_TEXT.approve} cancelLabel={REWARD_TEXT.dialogCancel} pending={isBusy}
        onConfirm={() => { setApproveConfirmOpen(false); approveMut.mutate({ consultationId }); }}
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
