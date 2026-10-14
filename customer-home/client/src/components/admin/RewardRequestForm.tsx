import React, { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "./ConfirmActionDialog";
import { REWARD_TEXT } from "@/lib/rewardTexts";
import { isContractNoInputValid, isTrackReasonValid } from "@/lib/rewardPanelLogic";
import { ymdKst } from "@shared/kst";

export interface RewardRequestFormProps {
  consultationId: string;
  onDone?: () => void;
}

export function RewardRequestForm({ consultationId, onDone }: RewardRequestFormProps) {
  const [contractNo, setContractNo] = useState("");
  const [contractDate, setContractDate] = useState(() => ymdKst());
  const [requestContract, setRequestContract] = useState(false);
  const [trackReason, setTrackReason] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const requestMut = trpc.reward.request.useMutation({
    onSuccess: () => {
      toast.success(REWARD_TEXT.requestSuccess);
      setContractNo("");
      setRequestContract(false);
      setTrackReason("");
      onDone?.();
    },
    onError: (err) => toast.error(err.message),
  });

  const isBusy = requestMut.isPending;
  const requestedTrack: "contract" | "referral" = requestContract ? "contract" : "referral";
  const isReasonOk = isTrackReasonValid(requestedTrack, trackReason);
  const isContractNoOk = isContractNoInputValid(contractNo);
  const canSubmit = isContractNoOk && isReasonOk && !isBusy;

  return (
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
        <Button size="sm" onClick={() => setConfirmOpen(true)} disabled={!canSubmit} style={{ height: "30px", fontSize: "11px", fontWeight: 700 }}>
          {REWARD_TEXT.request}
        </Button>
      </div>

      {contractNo.length > 0 && !isContractNoOk && (
        <span style={{ fontSize: "11px", color: "var(--admin-danger-text)" }}>{REWARD_TEXT.noticeContractNoRule}</span>
      )}

      <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", cursor: "pointer", color: "var(--admin-text-main)" }}>
        <input
          type="checkbox"
          checked={requestContract}
          onChange={(e) => setRequestContract(e.target.checked)}
          disabled={isBusy}
        />
        <span>{REWARD_TEXT.requestContractCheckbox}</span>
      </label>

      {requestContract && (
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <input
            type="text"
            maxLength={200}
            placeholder={REWARD_TEXT.trackReasonPlaceholder}
            value={trackReason}
            onChange={(e) => setTrackReason(e.target.value)}
            disabled={isBusy}
            style={{ width: "100%", padding: "5px 8px", borderRadius: "6px", border: "1px solid var(--admin-card-border)", background: "var(--admin-bg)", color: "var(--admin-text-main)", fontSize: "12px" }}
          />
          {trackReason.length > 0 && !isReasonOk && (
            <span style={{ fontSize: "11px", color: "var(--admin-danger-text)" }}>{REWARD_TEXT.trackReasonRule}</span>
          )}
        </div>
      )}

      <ConfirmActionDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={REWARD_TEXT.confirmRequestTitle}
        description={REWARD_TEXT.confirmRequestDesc}
        confirmLabel={REWARD_TEXT.request}
        cancelLabel={REWARD_TEXT.dialogCancel}
        pending={isBusy}
        onConfirm={() => {
          setConfirmOpen(false);
          requestMut.mutate({
            consultationId,
            contractNo,
            contractDate,
            requestedTrack,
            trackReason: requestContract ? trackReason.trim() : undefined,
          });
        }}
      />
    </div>
  );
}
