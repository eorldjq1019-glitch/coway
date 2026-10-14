import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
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
import { defaultApproveTrack } from "@/lib/rewardPanelLogic";

export interface RewardApproveDialogItem {
  consultationId: string;
  rewardTrackRequested?: string | null;
  rewardTrackReason?: string | null;
  intakeIntent?: string | null;
}

export interface RewardApproveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: RewardApproveDialogItem | null;
  onDone?: () => void;
}

export function RewardApproveDialog({ open, onOpenChange, item, onDone }: RewardApproveDialogProps) {
  const [selectedTrack, setSelectedTrack] = useState<"contract" | "referral">("referral");

  useEffect(() => {
    if (open && item) {
      setSelectedTrack(defaultApproveTrack(item));
    }
  }, [open, item]);

  const approveMut = trpc.reward.approve.useMutation({
    onSuccess: () => {
      toast.success(REWARD_TEXT.approveSuccess);
      onOpenChange(false);
      onDone?.();
    },
    onError: (err) => toast.error(err.message),
  });

  const isBusy = approveMut.isPending;

  const buttonText = item?.intakeIntent === "consult"
    ? REWARD_TEXT.intakeIntentLabel.consult
    : item?.intakeIntent === "apply"
      ? REWARD_TEXT.intakeIntentLabel.apply
      : REWARD_TEXT.intakeIntentLabel.none;

  const reqTrackText = item?.rewardTrackRequested === "contract"
    ? REWARD_TEXT.trackLabel.contract
    : REWARD_TEXT.trackLabel.referral;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent style={{ maxWidth: "460px", background: "var(--admin-card)", border: "1px solid var(--admin-card-border)" }}>
        <AlertDialogHeader>
          <AlertDialogTitle style={{ color: "var(--admin-text-main)", fontSize: "14px" }}>
            {REWARD_TEXT.confirmApproveTitle}
          </AlertDialogTitle>
          <AlertDialogDescription style={{ color: "var(--admin-text-muted)", fontSize: "11px" }}>
            {REWARD_TEXT.confirmApproveDesc}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div style={{ display: "flex", flexDirection: "column", gap: "8px", margin: "10px 0", fontSize: "12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 8px", borderRadius: "6px", background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)" }}>
            <span style={{ color: "var(--admin-text-muted)", fontSize: "11px" }}>{REWARD_TEXT.customerButton}</span>
            <span style={{ fontWeight: 600, color: "var(--admin-text-main)", fontSize: "11px" }}>{buttonText}</span>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 8px", borderRadius: "6px", background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)" }}>
            <span style={{ color: "var(--admin-text-muted)", fontSize: "11px" }}>{REWARD_TEXT.requestedTrack}</span>
            <span style={{ fontWeight: 600, color: item?.rewardTrackRequested === "contract" ? "var(--admin-accent-text)" : "var(--admin-text-main)", fontSize: "11px" }}>
              {reqTrackText}
            </span>
          </div>

          {item?.rewardTrackReason && (
            <div style={{ display: "flex", flexDirection: "column", gap: "2px", padding: "6px 8px", borderRadius: "6px", background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)" }}>
              <span style={{ color: "var(--admin-text-muted)", fontSize: "11px" }}>{REWARD_TEXT.trackReason}</span>
              <span style={{ color: "var(--admin-text-main)", fontSize: "11px" }}>{item.rewardTrackReason}</span>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "4px" }}>
            <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-text-main)" }}>
              {REWARD_TEXT.decidedTrack}
            </span>
            <div style={{ display: "flex", gap: "12px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", cursor: "pointer", color: "var(--admin-text-main)" }}>
                <input
                  type="radio"
                  name="approvedTrack"
                  value="referral"
                  checked={selectedTrack === "referral"}
                  onChange={() => setSelectedTrack("referral")}
                  disabled={isBusy}
                />
                <span>{REWARD_TEXT.trackLabel.referral}</span>
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", cursor: "pointer", color: "var(--admin-text-main)" }}>
                <input
                  type="radio"
                  name="approvedTrack"
                  value="contract"
                  checked={selectedTrack === "contract"}
                  onChange={() => setSelectedTrack("contract")}
                  disabled={isBusy}
                />
                <span>{REWARD_TEXT.trackLabel.contract}</span>
              </label>
            </div>
          </div>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => onOpenChange(false)} disabled={isBusy} style={{ fontSize: "11px" }}>
            {REWARD_TEXT.dialogCancel}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (!item) return;
              approveMut.mutate({
                consultationId: item.consultationId,
                track: selectedTrack,
              });
            }}
            disabled={isBusy || !item}
            style={{ fontSize: "11px", fontWeight: 700 }}
          >
            {REWARD_TEXT.approve}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
